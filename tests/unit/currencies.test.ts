import { expect, test } from "vitest";
import { convertCurrencyMajorAmountToMinorUnits, convertCurrencyMinorUnitsToMajorAmount } from "~/utils/currencies";

test.each([
  [0.29, 29],
  [-1.15, -115],
  [0, 0],
  [999_999_999_999.99, 99_999_999_999_999],
  [-999_999_999_999.99, -99_999_999_999_999]
])("stores %s as %i minor units and restores the entered balance", (amount, minor) => {
  expect(convertCurrencyMajorAmountToMinorUnits(amount)).toBe(minor);
  expect(convertCurrencyMinorUnitsToMajorAmount(minor)).toBe(amount);
});

test.each([1_000_000_000_000, -1_000_000_000_000, Number.NaN, Infinity, undefined])(
  "rejects %s as a balance instead of writing a value",
  (amount) => {
    expect(convertCurrencyMajorAmountToMinorUnits(amount)).toBeNull();
  }
);
