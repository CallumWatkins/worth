import { expect, test } from "vitest";
import { smoothBalances } from "~/utils/balance-smoothing";

const settings = { method: "off", days: 7 } as const;

test("off leaves the daily totals unchanged", () => {
  const balances = [10, -20, 30];
  Object.freeze(balances);
  expect(smoothBalances(balances, settings)).toEqual([10, -20, 30]);
});

test("a seven-day median removes isolated three-day transfer dips and spikes", () => {
  for (const temporary of [0, 200]) {
    const balances = [100, 100, 100, 100, 100, temporary, temporary, temporary, 100, 100, 100, 100, 100];
    Object.freeze(balances);
    expect(smoothBalances(balances, { ...settings, method: "median" })).toEqual(Array.from({ length: 13 }).fill(100));
  }
});

test("the median preserves the date of a lasting change and sorts amounts numerically", () => {
  const options = { method: "median", days: 3 } as const;
  expect(smoothBalances([9, 9, 100, 100], options)).toEqual([9, 9, 100, 100]);
  expect(smoothBalances([-10, 100, 9], options)).toEqual([-10, 9, 9]);
});

test("the mean uses a smaller centred window near the edges and keeps fractional minor units", () => {
  const options = { method: "mean", days: 5 } as const;
  expect(smoothBalances([0, 0, -10, 0, 0], options)).toEqual([0, -10 / 3, -2, -10 / 3, 0]);
});

test("two-day medians and means give the same centred result", () => {
  for (const method of ["median", "mean"] as const) {
    expect(smoothBalances([0, 0, 100, 0, 0], { method, days: 2 })).toEqual([0, 25, 50, 25, 0]);
  }
});

test("a four-day median averages the two adjacent medians", () => {
  const balances = [0, 10, 40, 100, 200];
  expect(smoothBalances(balances, { method: "median", days: 4 })).toEqual([0, 15, 47.5, 110, 200]);
});

test("short histories keep both endpoints, including an unsettled transfer today", () => {
  for (const method of ["median", "mean"] as const) {
    const options = { ...settings, method };
    expect(smoothBalances([], options)).toEqual([]);
    expect(smoothBalances([90], options)).toEqual([90]);
    expect(smoothBalances([90, 10], options)).toEqual([90, 10]);
  }
});
