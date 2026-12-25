import { expect, test } from "vitest";
import { Key } from "webdriverio";
import { createDesktop } from "./desktop";

async function openAccountDraft(browser: WebdriverIO.Browser) {
  const skip = browser.$("button=Skip");
  await skip.waitForDisplayed({ timeout: 15_000 });
  await skip.click();
  const route = await browser.getUrl();
  await browser.$("button=Create account").click();
  const name = browser.$("input[name=name]");
  await name.setValue("Trip fund");
  return { name, route };
}

test("pressing Back keeps the account draft until the user explicitly discards it", async () => {
  const openWorth = await createDesktop();
  await openWorth(async (browser) => {
    const { name, route } = await openAccountDraft(browser);

    await browser.keys([Key.Alt, Key.ArrowLeft]);
    const keep = browser.$("button=Keep editing");
    await keep.click();
    await keep.waitForDisplayed({ reverse: true });
    expect(await name.getValue()).toBe("Trip fund");
    expect(await browser.getUrl()).toBe(route);

    await browser.keys([Key.Alt, Key.ArrowLeft]);
    await browser.$("button=Discard changes").click();
    await browser.$("[role=dialog]").waitForExist({ reverse: true });
    expect(await browser.getUrl()).toBe(route);
    await browser.$("button=Create account").click();
    expect(await browser.$("input[name=name]").getValue()).toBe("");
  });
});

test("keyboard shortcuts open above the account draft and leave it intact when closed", async () => {
  const openWorth = await createDesktop();
  await openWorth(async (browser) => {
    const { name } = await openAccountDraft(browser);
    await browser.$("button*=Account details").click();
    await browser.keys("?");

    const title = browser.$("h2=Keyboard shortcuts");
    await title.waitForDisplayed();
    const shortcuts = browser.$("[role=dialog]:not([aria-hidden=true])");
    const actions = await shortcuts.getText();
    expect(actions).toContain("Show keyboard shortcuts");
    expect(actions).toContain("Open settings");
    expect(actions).not.toContain("Search");
    expect(actions).not.toContain("Next welcome step");
    const close = shortcuts.$("button[aria-label=Close]");
    await close.waitForClickable({ timeout: 3_000 });
    await close.click();
    await title.waitForExist({ reverse: true });
    expect(await name.getValue()).toBe("Trip fund");
  });
});
