/**
 * checks the pricing formulas
 */

import { expect, test } from "vitest";
import {
  calculateBaseCost,
  isBelowFloor,
  calculateQuoteTotals,
  calculateSuggestedPrice,
  type Settings,
} from "../src/lib/pricing";

const settings: Settings = {
  machineRate: 25,
  wasteRate: 0.1,
  downPaymentRate: 0.5,
  minMultiplier: 1.6,
  quoteValidDays: 7,
  packagingCost: 50,
  filaments: { PLA: 0.85, "PLA+": 0.9, "PLA Matte": 0.9, Other: 1.2 },
  markups: {
    "Own product": { normal: 2.5, small: 3 },
    "Custom print": { normal: 1.8, small: 1.8 },
    "We design": { normal: 2, small: 2 },
  },
  split: [],
  paymentDetails: "",
};

// expected values come from the business spreadsheet
test.each([
  [9, 300, "PLA Matte", "We design", 544.5, 1090],
  [18, 290, "PLA+", "We design", 782.1, 1565],
  [20, 400, "PLA Matte", "Custom print", 946, 1705],
])(
  "matches the sheet: %d h, %d g",
  (hours, grams, filament, orderType, expectedCost, expectedPrice) => {
    const cost = calculateBaseCost({ hours, grams, filament }, settings);
    expect(cost).toBe(expectedCost);
    expect(calculateSuggestedPrice(cost, orderType, settings)).toBe(expectedPrice);
  },
);

test("small items use the higher markup", () =>
  expect(calculateSuggestedPrice(20, "Own product", settings)).toBe(60));
test("an exact multiple of 5 is not bumped up", () =>
  expect(calculateSuggestedPrice(100, "We design", settings)).toBe(200));
test("₱710 on a ₱544.50 cost is below the 1.6x floor, ₱871.20 is not", () => {
  expect(isBelowFloor(710, 544.5, settings)).toBe(true);
  expect(isBelowFloor(871.2, 544.5, settings)).toBe(false);
});
test("totals match sheet row 9", () => {
  const item = {
    product: "x",
    quantity: 1,
    hours: 9,
    grams: 300,
    filament: "PLA+",
    orderType: "We design",
    unitPrice: 897,
    baseCost: 544.5,
  };
  expect(calculateQuoteTotals([item], 0, 50)).toEqual({ amount: 897, cost: 594.5, net: 302.5 });
});
