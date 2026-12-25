import { resetLocalTimeZone } from "@internationalized/date";
import { expect, onTestFinished, test, vi } from "vitest";
import { isAccountClosed } from "~/utils/account-status";
import {
  addDaysToCalendarDateIsoString,
  getCalendarDateIsoStringFromInputValue,
  getCalendarDateIsoStringFromUtcMilliseconds,
  getCalendarDateModelValueFromIsoString,
  getDateObjectFromCalendarDateIsoString,
  getTodayCalendarDateIsoString,
  getUtcMillisecondsFromCalendarDateIsoString
} from "~/utils/dates";

test("today follows a change of time zone even when the clock has not advanced", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => {
    vi.unstubAllEnvs();
    resetLocalTimeZone();
    vi.useRealTimers();
  });

  vi.setSystemTime(new Date("2025-07-01T00:30:00Z"));
  vi.stubEnv("TZ", "UTC");
  resetLocalTimeZone();
  expect(getTodayCalendarDateIsoString()).toBe("2025-07-01");

  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(getTodayCalendarDateIsoString()).toBe("2025-06-30");
});

test.each([
  ["0026-01-31", 1, "0026-02-01"],
  ["2024-02-28", 1, "2024-02-29"],
  ["2025-03-01", -1, "2025-02-28"],
  ["2024-12-31", 1, "2025-01-01"],
  ["2025-03-29", 2, "2025-03-31"],
  ["2025-10-27", -2, "2025-10-25"]
] as const)("moves %s by %i calendar days to %s", (start, days, expected) => {
  expect(addDaysToCalendarDateIsoString(start, days)).toBe(expected);
});

test.each(["0026-01-31", "0000-01-01"])("preserves %s when looking up daily balances", (date) => {
  const ms = getUtcMillisecondsFromCalendarDateIsoString(date);
  expect(getCalendarDateIsoStringFromUtcMilliseconds(ms)).toBe(date);
});

test("uses midnight UTC for daily balances during British Summer Time", () => {
  expect(getUtcMillisecondsFromCalendarDateIsoString("2025-07-01")).toBe(Date.UTC(2025, 6, 1));
});

test.each(["not-a-date", "2025-02-29"])("returns NaN for an invalid balance date of %s", (date) => {
  expect(getUtcMillisecondsFromCalendarDateIsoString(date)).toBeNaN();
});

test("keeps a date selected in summer on the same local day through display and editing", () => {
  const selected = getCalendarDateModelValueFromIsoString("2025-07-01");
  expect(getCalendarDateIsoStringFromInputValue(selected)).toBe("2025-07-01");
  expect(getDateObjectFromCalendarDateIsoString("2025-07-01")).toEqual(new Date(2025, 6, 1));
});

test("treats an account as closed from its closing date onwards", () => {
  const today = "2024-02-29";
  expect(isAccountClosed(null, today)).toBe(false);
  expect(isAccountClosed("2024-03-01", today)).toBe(false);
  expect(isAccountClosed("2024-02-29", today)).toBe(true);
  expect(isAccountClosed("2024-02-28", today)).toBe(true);
});
