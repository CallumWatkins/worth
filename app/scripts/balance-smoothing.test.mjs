import assert from "node:assert/strict";
// eslint-disable-next-line test/no-import-node-test -- Use the repository's standalone Node.js test runner.
import { test } from "node:test";
import { smoothBalances } from "../utils/balance-smoothing.ts";

const settings = { method: "off", days: 7 };

test("off leaves the daily totals unchanged", () => {
  const balances = [10, -20, 30];
  assert.equal(smoothBalances(balances, settings), balances);
});

test("a seven-day median removes isolated three-day transfer dips and spikes", () => {
  for (const temporary of [0, 200]) {
    const balances = Object.freeze([100, 100, 100, 100, 100, temporary, temporary, temporary, 100, 100, 100, 100, 100]);
    assert.deepEqual(smoothBalances(balances, { ...settings, method: "median" }), Array.from({ length: 13 }).fill(100));
  }
});

test("the median preserves the date of a lasting change and sorts amounts numerically", () => {
  const options = { method: "median", days: 3 };
  assert.deepEqual(smoothBalances([9, 9, 100, 100], options), [9, 9, 100, 100]);
  assert.deepEqual(smoothBalances([-10, 100, 9], options), [-10, 9, 9]);
});

test("the mean uses a smaller centred window near the edges and keeps fractional minor units", () => {
  const options = { method: "mean", days: 5 };
  assert.deepEqual(smoothBalances([0, 0, -10, 0, 0], options), [0, -10 / 3, -2, -10 / 3, 0]);
});

test("two-day medians and means give the same centred result", () => {
  for (const method of ["median", "mean"]) {
    assert.deepEqual(smoothBalances([0, 0, 100, 0, 0], { method, days: 2 }), [0, 25, 50, 25, 0]);
  }
});

test("a four-day median averages the two adjacent medians", () => {
  const balances = [0, 10, 40, 100, 200];
  assert.deepEqual(smoothBalances(balances, { method: "median", days: 4 }), [0, 15, 47.5, 110, 200]);
});

test("short histories keep both endpoints, including an unsettled transfer today", () => {
  for (const method of ["median", "mean"]) {
    const options = { ...settings, method };
    assert.deepEqual(smoothBalances([], options), []);
    assert.deepEqual(smoothBalances([90], options), [90]);
    assert.deepEqual(smoothBalances([90, 10], options), [90, 10]);
  }
});
