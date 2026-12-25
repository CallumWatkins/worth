import { expect, test } from "vitest";
import { Key } from "webdriverio";
import { createDesktop } from "./desktop";

test("pressing Back keeps the account draft until the user explicitly discards it", async () => {
  const openWorth = await createDesktop();
  await openWorth(async (browser) => {
    const skip = browser.$("button=Skip");
    await skip.waitForDisplayed({ timeout: 15_000 });
    await skip.click();
    const route = await browser.getUrl();
    await browser.$("button=Create account").click();
    const name = browser.$("input[name=name]");
    await name.setValue("Trip fund");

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
