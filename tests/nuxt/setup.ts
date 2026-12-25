import type { AppSettingsDto, AppUpdateStateDto } from "~/generated/bindings";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { vi } from "vitest";

// The PostHog Nuxt plugin skips initialisation when the client is already loaded.
vi.mock("posthog-js", () => ({ default: { __loaded: true, captureException: vi.fn() } }));

mockWindows("main");
mockIPC((command) => {
  switch (command) {
    case "plugin:app|version":
      return "0.0.0";
    case "settings_get":
      return {
        analytics_enabled: false,
        default_display_currency_code: "GBP",
        display_locale: "en-GB",
        theme: "system"
      } satisfies AppSettingsDto;
    case "app_updates_state_get":
      return {
        current_version: "0.0.0",
        status: { kind: "idle" },
        checked_at: null,
        updated_at: "2026-01-01T00:00:00Z",
        revision: 0,
        supports_updates: false
      } satisfies AppUpdateStateDto;
    default:
      throw new Error(`Unexpected Tauri command: ${command}`);
  }
}, { shouldMockEvents: true });
