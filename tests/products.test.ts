/**
 * checks which products get the short form and the price estimate
 */

import { expect, test } from "vitest";
import { describeEstimate, isReadyMade } from "../src/lib/products";

const clover = { family: "cute", price: 99, price_from: false } as const;

test("only custom products need a description", () => {
  expect(isReadyMade(clover)).toBe(true);
  expect(isReadyMade({ family: "frames" })).toBe(true);
  expect(isReadyMade({ family: "custom" })).toBe(false);
  expect(isReadyMade(undefined)).toBe(false);
});
test("estimate follows the quantity", () => {
  expect(describeEstimate(clover, 3)).toBe("3 × ₱99 = ₱297");
  expect(describeEstimate({ ...clover, price: 79, price_from: true }, 2)).toBe(
    "From ₱158 for 2",
  );
  expect(describeEstimate({ ...clover, price: null }, 2)).toBeNull();
  // while typing the quantity can be empty or wrong
  for (const quantity of [0, -1, 1.5, NaN, 10001])
    expect(describeEstimate(clover, quantity)).toBeNull();
});
