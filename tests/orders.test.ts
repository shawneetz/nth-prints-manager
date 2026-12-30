/**
 * checks the next step, print blockers, client progress and payment hold
 */

import { expect, test } from "vitest";
import { clientProgress, isPaymentOnHold, nextAction, printBlockers } from "../src/lib/orders";

const newOrder = {
  stage: "preparing",
  design: "pending",
  quote_id: null,
  latest_quote_status: null,
  paid: 0,
  required_dp: 0,
  balance: 0,
} as const;
const approved = {
  ...newOrder,
  quote_id: 1,
  latest_quote_status: "approved",
  required_dp: 50,
  balance: 100,
} as const;

test("next step follows the records", () => {
  const nextStep = (facts: Parameters<typeof nextAction>[0]) => nextAction(facts).text;
  expect(nextStep(newOrder)).toBe("Create quote");
  expect(nextStep({ ...newOrder, latest_quote_status: "sent" })).toBe("Waiting for quote approval");
  expect(nextStep({ ...newOrder, latest_quote_status: "changes_requested" })).toBe("Revise quote");
  expect(nextStep(approved)).toBe("Waiting for down payment");
  expect(nextStep({ ...approved, paid: 50 })).toBe("Get design approved");
  expect(nextStep({ ...approved, paid: 50, design: "approved" })).toBe("Start printing");
  expect(nextStep({ ...approved, paid: 50, stage: "delivered", balance: 50 })).toBe(
    "Collect balance",
  );
  expect(nextStep({ ...approved, paid: 100, stage: "delivered", balance: 0 })).toBe("Done");
});
test("says exactly what blocks printing", () => {
  expect(printBlockers(newOrder)).toEqual(["an approved quote", "design approval"]);
  expect(printBlockers({ ...approved, design: "not_required" })).toEqual(["the down payment"]);
  expect(printBlockers({ ...approved, paid: 50, design: "approved" })).toEqual([]);
});
test("client progress", () => {
  expect(clientProgress(newOrder)).toBe(0);
  expect(clientProgress(approved)).toBe(1);
  expect(clientProgress({ ...approved, paid: 50 })).toBe(2);
  expect(clientProgress({ ...approved, stage: "quality_check" })).toBe(3);
});
test("holds payment while a newer quote replaces the approved one", () => {
  expect(isPaymentOnHold(approved)).toBe(false);
  expect(isPaymentOnHold({ ...approved, latest_quote_status: "sent" })).toBe(true);
  expect(isPaymentOnHold({ ...approved, latest_quote_status: "changes_requested" })).toBe(true);
  // a new quote cannot be approved after delivery, so the approved one still counts
  expect(isPaymentOnHold({ ...approved, latest_quote_status: "sent", stage: "delivered" })).toBe(
    false,
  );
  expect(isPaymentOnHold({ ...newOrder, latest_quote_status: "sent" })).toBe(false);
});
