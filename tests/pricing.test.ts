/**
 * checks the pricing formulas and the changes between quotes
 */

import { expect, test } from "vitest";
import {
  calculateBaseCost,
  isBelowFloor,
  calculateQuoteTotals,
  calculateSuggestedPrice,
  compareItems,
  type ItemOption,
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
test("marks only what differs from the last quote", () => {
  const item = (product: string, options?: ItemOption[], changes = {}) => ({
    product,
    quantity: 1,
    unitPrice: 90,
    options,
    ...changes,
  });
  const mint = { label: "Colour", value: "Mint" };
  const small = { label: "Size", value: "6 cm" };
  const blue = { label: "Colour", value: "Blue" };

  // the first quote has nothing to compare with
  expect(compareItems([item("Keychain", [mint])], [])).toEqual([
    { isNew: false, isPriceChanged: false, changedOptions: [] },
  ]);
  expect(
    compareItems([item("Keychain", [small, blue])], [item("Keychain", [mint, small])]),
  ).toEqual([{ isNew: false, isPriceChanged: false, changedOptions: [blue] }]);
  // quotes made before customization existed
  expect(compareItems([item("Keychain", [mint])], [item("Keychain")])[0].changedOptions).toEqual(
    [],
  );
  expect(compareItems([item("Keychain", [], { quantity: 2 })], [item("Keychain")])[0]).toEqual({
    isNew: false,
    isPriceChanged: true,
    changedOptions: [],
  });
  // items with the same name are matched in order, extra ones are new
  const [first, second, third] = compareItems(
    [item("Box", [mint]), item("Box", [blue]), item("Box", [small])],
    [item("Box", [mint]), item("Box", [mint])],
  );
  expect(first.changedOptions).toEqual([]);
  expect(second.changedOptions).toEqual([blue]);
  expect(third.isNew).toBe(true);
});
