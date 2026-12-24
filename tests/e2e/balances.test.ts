import type { Browser } from "webdriverio";
import { expect, test } from "vitest";
import { createDesktop } from "./desktop";

async function createAccountWithBalance(browser: Browser) {
  const skip = browser.$("button=Skip");
  await skip.waitForDisplayed({ timeout: 15_000 });
  await skip.click();
  await browser.$("button=Create account").click();
  await browser.$("button*=Select or create institution").click();
  await browser.$("input[role=combobox][aria-expanded=true]").setValue("Example Bank");
  await browser.$("span*=Create institution").click();
  await browser.$("input[name=name]").setValue("Everyday");
  await browser.$("[role=dialog] button[type=submit]").click();

  await browser.$("button=Add snapshots").click();
  await browser.$("[role=dialog] input[role=spinbutton]:enabled").setValue("123.45");
  await browser.$("button=Create snapshots").click();
  await browser.$("td=£123.45").waitForDisplayed();
}

test("a new account and its balance survive a desktop restart", async () => {
  const openWorth = await createDesktop();
  await openWorth(createAccountWithBalance);

  await openWorth(async (browser) => {
    const accounts = browser.$("a[aria-label='Active accounts']");
    await accounts.waitForDisplayed({ timeout: 15_000 });
    await accounts.click();
    const row = browser.$("tr*=Everyday");
    await row.waitForDisplayed();
    expect(await row.getText()).toContain("Example Bank");
    await row.$("td=£123.45").waitForDisplayed();
  });
});

test("deleting an account from settings returns to the empty list and keeps its institution", async () => {
  const openWorth = await createDesktop();
  await openWorth(async (browser) => {
    await createAccountWithBalance(browser);
    await browser.$("a[href^='/accounts/'][href$='/settings']").click();
    await browser.$("button=Delete account").click();

    const confirmation = browser.$("input[name=confirmationInput]");
    await confirmation.waitForDisplayed();
    const preview = await browser.$("[role=dialog]").getText();
    expect(preview).toContain("Account: Everyday");
    expect(preview).toMatch(/Snapshots: 1\b/);
    await confirmation.setValue("delete");
    await browser.$("button=Delete account permanently").click();

    await browser.$("h2=No accounts yet").waitForDisplayed();
    expect(new URL(await browser.getUrl()).pathname).toBe("/accounts");
    await browser.$("button=Create account").click();
    await browser.$("button*=Select or create institution").click();
    const institution = browser.$("[role=listbox] [role=option]");
    await institution.waitForDisplayed();
    expect(await institution.getText()).toBe("Example Bank");
  });
});
