extern crate self as worth_lib;

pub mod api;
pub mod contracts;
mod db;
mod imports;
mod state;
mod updates;
#[cfg(windows)]
mod window_snap;

pub use worth_macros::export_schema;

use state::AppState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    let specta_builder = api::specta_builder();
    let mut builder = tauri::Builder::default()
        .plugin(prevent_default())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(target_os = "windows")]
    {
        builder = builder.plugin(window_snap::init());
    }

    #[cfg(desktop)]
    {
        // A WebDriver shutdown bypasses the macOS single-instance socket cleanup.
        #[cfg(not(all(target_os = "macos", feature = "e2e")))]
        {
            builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }));
        }

        builder = builder.plugin(
            tauri_plugin_window_state::Builder::default()
                // The frame is app configuration, not restorable user window state.
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::all()
                        .difference(tauri_plugin_window_state::StateFlags::DECORATIONS),
                )
                .build(),
        );

        #[cfg(all(not(debug_assertions), not(feature = "dev-build")))]
        {
            builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
        }
    }

    #[cfg(feature = "e2e")]
    let context = {
        #[cfg(not(debug_assertions))]
        compile_error!("The embedded WebDriver is only available in debug builds.");

        // Isolate SQLite, WebView storage, window state, and the single-instance lock
        // before Tauri creates any of them. Relaunches reuse the same scenario ID.
        let mut context = context;
        assert_eq!(context.config().identifier, "app.useworth.e2e");
        let run = std::env::var("WORTH_E2E_RUN").expect("Run the app through the desktop tests");
        assert!(run.len() == 32 && run.bytes().all(|byte| byte.is_ascii_hexdigit()));
        context.config_mut().identifier = format!("app.useworth.e2e-{run}");
        // WebKit on macOS otherwise uses the default website data store.
        #[cfg(target_os = "macos")]
        context
            .config_mut()
            .app
            .windows
            .iter_mut()
            .for_each(|window| window.incognito = true);

        let port = std::env::var(tauri_plugin_wdio_webdriver::PORT_ENV_VAR)
            .ok()
            .and_then(|value| value.parse::<std::num::NonZeroU16>().ok())
            .expect("The desktop tests must supply a WebDriver port");
        builder = builder.plugin(tauri_plugin_wdio_webdriver::init_with_port(port.get()));
        context
    };

    builder
        .setup(|app| {
            #[cfg(debug_assertions)]
            if app.config().identifier == "app.useworth" {
                return Err(anyhow::anyhow!(
                    "Development builds must use a separate app identifier. Run bun run tauri:dev."
                )
                .into());
            }

            let handle = app.handle().clone();
            let updates = updates::AppUpdateManager::new(app.package_info().version.to_string());
            tauri::async_runtime::block_on(async move {
                let pool = db::init_pool(&handle).await?;
                sqlx::migrate!("./db/migrations")
                    .run(&pool)
                    .await
                    .map_err(|e| tauri::Error::Anyhow(anyhow::anyhow!(e)))?;
                handle.manage(AppState {
                    pool,
                    updates: updates.clone(),
                });
                updates.check_on_startup(handle.clone());
                Ok::<(), tauri::Error>(())
            })?;
            Ok(())
        })
        .invoke_handler(specta_builder.invoke_handler())
        .run(context)
        .expect("error while running tauri application");
}

#[cfg(debug_assertions)]
fn prevent_default() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_prevent_default::Flags;

    #[cfg_attr(not(target_os = "windows"), allow(unused_mut))]
    let mut builder = tauri_plugin_prevent_default::Builder::new();
    #[cfg(target_os = "windows")]
    {
        use tauri_plugin_prevent_default::PlatformOptions;

        builder = builder.platform(
            PlatformOptions::new()
                .default_script_dialogs(false)
                .host_objects(false)
                .password_autosave(false)
                .pinch_zoom(false)
                .swipe_navigation(false)
                .zoom_control(false),
        )
    }
    builder
        .with_flags(
            Flags::all().difference(
                Flags::CONTEXT_MENU | Flags::DEV_TOOLS | Flags::RELOAD | Flags::FOCUS_MOVE,
            ),
        )
        .build()
}

#[cfg(not(debug_assertions))]
fn prevent_default() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_prevent_default::Flags;

    #[cfg_attr(not(target_os = "windows"), allow(unused_mut))]
    let mut builder = tauri_plugin_prevent_default::Builder::new();
    #[cfg(target_os = "windows")]
    {
        use tauri_plugin_prevent_default::PlatformOptions;

        builder = builder.platform(
            PlatformOptions::new()
                .default_context_menus(false)
                .default_script_dialogs(false)
                .dev_tools(false)
                .host_objects(false)
                .password_autosave(false)
                .pinch_zoom(false)
                .swipe_navigation(false)
                .zoom_control(false),
        )
    }
    builder
        .with_flags(Flags::all().difference(Flags::RELOAD | Flags::FOCUS_MOVE))
        .build()
}
