use super::*;
use windows_sys::Win32::{
    Graphics::Gdi::ClientToScreen,
    UI::WindowsAndMessaging::{
        GetMenuDefaultItem, GetMenuState, SetWindowLongW, WS_MAXIMIZE, WS_MINIMIZE, WS_POPUP,
        WS_SYSMENU,
    },
};

// Never shown; these tests must not interact with the user's running app.
struct Parent(HWND);
impl Parent {
    fn new() -> Self {
        unsafe {
            let hwnd = CreateWindowExW(
                0,
                w!("STATIC"),
                ptr::null(),
                WS_POPUP | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX,
                -400,
                -400,
                1024,
                768,
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null(),
            );
            assert!(!hwnd.is_null());
            Self(hwnd)
        }
    }
}
impl Drop for Parent {
    fn drop(&mut self) {
        unsafe {
            DestroyWindow(self.0);
        }
    }
}

#[test]
fn native_target_starts_above_webview_and_removes_cleanly() {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GW_CHILD, GetWindow, SendMessageW};

    unsafe {
        let parent = Parent::new();
        // Windows can limit the requested window size to the desktop work area.
        let mut client = RECT::default();
        assert_ne!(GetClientRect(parent.0, &mut client), 0);
        let webview = CreateWindowExW(
            0,
            w!("STATIC"),
            ptr::null(),
            WS_CHILD | WS_VISIBLE,
            0,
            0,
            client.right,
            client.bottom,
            parent.0,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        );
        assert!(!webview.is_null());
        let button_width = 46;
        let bounds = Bounds {
            x: client.right - 2 * button_width,
            y: 0,
            width: button_width,
            height: 32,
        };
        position_target(parent.0, Some(bounds), Box::new(|_| {})).unwrap();
        let child = GetPropW(parent.0, CHILD_PROPERTY) as HWND;
        assert!(!child.is_null());
        assert_eq!(
            GetWindow(parent.0, GW_CHILD),
            child,
            "Snap target must be above the WebView immediately"
        );
        let mut origin = POINT { x: bounds.x, y: 0 };
        assert_ne!(ClientToScreen(parent.0, &mut origin), 0);
        let hit_at = |y: i32| {
            let coordinates = ((origin.y + y) as u16 as u32) << 16 | origin.x as u16 as u32;
            SendMessageW(child, WM_NCHITTEST, 0, coordinates as LPARAM)
        };
        let border = GetSystemMetricsForDpi(SM_CYFRAME, GetDpiForWindow(parent.0));
        assert_eq!(hit_at(0), HTTRANSPARENT as LRESULT);
        assert_eq!(hit_at(border - 1), HTTRANSPARENT as LRESULT);
        assert_eq!(hit_at(border), HTMAXBUTTON as LRESULT);
        let style = GetWindowLongW(parent.0, GWL_STYLE);
        SetWindowLongW(parent.0, GWL_STYLE, style | WS_MAXIMIZE as i32);
        assert_eq!(hit_at(0), HTMAXBUTTON as LRESULT);
        SetWindowLongW(parent.0, GWL_STYLE, style);
        position_target(parent.0, None, Box::new(|_| {})).unwrap();
        assert!(GetPropW(parent.0, CHILD_PROPERTY).is_null());
        assert_eq!(IsWindow(child), 0);
        assert_eq!(GetWindow(parent.0, GW_CHILD), webview);
        position_target(parent.0, Some(bounds), Box::new(|_| {})).unwrap();
        assert!(!GetPropW(parent.0, CHILD_PROPERTY).is_null());
    }
}

#[test]
fn system_menu_tracks_window_state() {
    unsafe {
        let parent = Parent::new();
        let style = GetWindowLongW(parent.0, GWL_STYLE);
        let menu = system_menu(parent.0).unwrap();
        let enabled = |command| GetMenuState(menu, command, MF_BYCOMMAND) & MF_GRAYED == 0;
        assert!(enabled(SC_SIZE) && enabled(SC_MOVE) && enabled(SC_MAXIMIZE));
        assert!(!enabled(SC_RESTORE));
        assert_eq!(GetMenuDefaultItem(menu, 0, 0), SC_CLOSE);

        SetWindowLongW(parent.0, GWL_STYLE, style | WS_MAXIMIZE as i32);
        system_menu(parent.0).unwrap();
        assert!(!enabled(SC_SIZE) && !enabled(SC_MOVE) && !enabled(SC_MAXIMIZE));
        assert!(enabled(SC_RESTORE) && enabled(SC_MINIMIZE));

        SetWindowLongW(parent.0, GWL_STYLE, style | WS_MINIMIZE as i32);
        system_menu(parent.0).unwrap();
        assert!(enabled(SC_RESTORE));
        assert!(!enabled(SC_MINIMIZE));
    }
}

#[test]
fn only_a_press_followed_by_release_inside_clicks() {
    let mut state = Interaction::default();
    assert!(!state.release(true));
    state.pressed = true;
    assert!(!state.release(false));
    assert!(!state.release(true));
    state.pressed = true;
    assert!(state.release(true));
    assert!(!state.release(true));
}

#[test]
fn bounds_must_be_visible_and_inside_the_client_area() {
    let client = RECT {
        left: 0,
        top: 0,
        right: 1400,
        bottom: 900,
    };
    let valid = Bounds {
        x: 1308,
        y: 0,
        width: 46,
        height: 32,
    };
    assert!(valid.fits(client));
    assert!(!Bounds { width: 0, ..valid }.fits(client));
    assert!(!Bounds { x: -1, ..valid }.fits(client));
    assert!(
        !Bounds {
            x: i32::MAX,
            ..valid
        }
        .fits(client)
    );
    assert!(
        !Bounds {
            height: 901,
            ..valid
        }
        .fits(client)
    );
}
