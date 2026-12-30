/**
 * checks the texts sent to discord
 */

import { expect, test } from "vitest";
import {
  describeApproval,
  describeDailyUpdate,
  describeRequest,
} from "../src/lib/notifications";

const order = {
  code: "NTH-001",
  stage: "preparing",
  design: "pending",
  quote_id: 1,
  latest_quote_status: "approved",
  paid: 0,
  required_dp: 135,
  balance: 270,
  expires_today: false,
} as const;

test("new request names only products from the catalog", () => {
  const request = { product: "Clicker", quantity: 3, needed_by: "2027-01-12" };
  expect(describeRequest(request, ["Clicker"])).toBe(
    "New request: Clicker × 3, needed by Jan 12, 2027",
  );
  // anyone can type here, so other text is not passed on
  expect(describeRequest({ ...request, product: "@everyone", needed_by: null }, ["Clicker"])).toBe(
    "New request: Custom piece × 3",
  );
});
test("approval says what is left of the down payment", () => {
  expect(describeApproval({ code: "NTH-001", version: 2, amount: 270, amountToStart: 135 })).toBe(
    "NTH-001 approved V2, ₱270. Next: down payment ₱135",
  );
  expect(describeApproval({ code: "NTH-001", version: 2, amount: 270, amountToStart: 0 })).toBe(
    "NTH-001 approved V2, ₱270. No down payment needed",
  );
});
test("daily update groups orders by what we must do", () => {
  expect(describeDailyUpdate(0, [])).toBeNull();
  // waiting for the client is not our step
  expect(describeDailyUpdate(0, [order])).toBeNull();
  expect(
    describeDailyUpdate(2, [
      { ...order, stage: "ready", paid: 135 },
      { ...order, code: "NTH-002", stage: "ready", paid: 135 },
      { ...order, code: "NTH-003", paid: 135 },
      { ...order, code: "NTH-004", quote_id: null, latest_quote_status: "sent", expires_today: true },
    ]),
  ).toBe(
    [
      "To do today:",
      "- New requests to answer: 2",
      "- Quotes expiring today: NTH-004",
      "- Deliver: NTH-001, NTH-002",
      "- Get design approved: NTH-003",
    ].join("\n"),
  );
});
test("daily update keeps long lists short", () => {
  const orders = Array.from({ length: 13 }, (_, index) => ({
    ...order,
    code: `NTH-${index}`,
    stage: "ready" as const,
  }));
  expect(describeDailyUpdate(0, orders)).toContain("NTH-9 and 3 more");
});
