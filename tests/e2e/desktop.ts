import type { Browser } from "webdriverio";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { cleanupWdioSession, createTauriCapabilities, startWdioSession } from "@wdio/tauri-service";
import getPort from "get-port";
import { onTestFinished } from "vitest";

const binary = resolve("src-tauri/target/e2e/debug", process.platform === "win32" ? "worth.exe" : "worth");

// Each scenario owns one profile. Reopening it launches a new native process.
export async function createDesktop() {
  const run = randomBytes(16).toString("hex");
  const id = `app.useworth.e2e-${run}`;
  const env: Record<string, string> = { WORTH_E2E_RUN: run };
  let data: string;
  const profiles: string[] = [];
  if (process.platform === "win32") {
    data = join(process.env.LOCALAPPDATA!, id);
    profiles.push(data, join(process.env.APPDATA!, id));
    env.WEBVIEW2_USER_DATA_FOLDER = join(data, "webview");
  } else if (process.platform === "darwin") {
    data = join(homedir(), "Library", "Application Support", id);
    profiles.push(data);
  } else {
    const root = join(tmpdir(), id);
    profiles.push(root);
    env.XDG_DATA_HOME = join(root, "data");
    env.XDG_CACHE_HOME = join(root, "cache");
    env.XDG_CONFIG_HOME = join(root, "config");
    data = join(env.XDG_DATA_HOME, id);
  }

  for (const profile of profiles) {
    // Only remove directories we created. WebView2 may briefly retain file handles.
    await mkdir(profile);
    onTestFinished(async () => rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 }));
  }

  return async function openWorth(scenario: (browser: Browser) => Promise<void>) {
    const capabilities = createTauriCapabilities(binary, { driverProvider: "embedded", startTimeout: 20_000 });
    const browser = await startWdioSession(capabilities, { env, embeddedPort: await getPort() });
    // A Vitest timeout can run cleanup hooks while a driver command is still pending.
    // Stop the process before the profile hooks run, even if deleteSession hangs.
    let shutdown: Promise<void> | undefined;
    const stop = async () => {
      shutdown ??= cleanupWdioSession(browser);
      await shutdown;
    };
    onTestFinished(stop);

    try {
      await browser.waitUntil(() => existsSync(join(data, "db", "worth.sqlite")), {
        timeout: 15_000,
        timeoutMsg: "Worth did not open the isolated database"
      });
      await scenario(browser);
    } catch (error) {
      const screenshot = `.cache/e2e/failures/${run}.png` as const;
      try {
        await mkdir(".cache/e2e/failures", { recursive: true });
        await browser.saveScreenshot(screenshot);
        console.error(`WebView screenshot saved to ${screenshot}`);
      } catch (captureError) {
        console.error(`Could not capture the WebView: ${String(captureError)}`);
      }
      throw error;
    } finally {
      try {
        await browser.deleteSession();
      } finally {
        await stop();
      }
    }
  };
}
