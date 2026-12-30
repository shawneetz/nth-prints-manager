/**
 * order stages, next steps and client progress
 */

/**
 * production stages in order, same values as the database
 */
export const STAGES = [
  "preparing",
  "printing",
  "finishing",
  "quality_check",
  "ready",
  "delivered",
  "cancelled",
] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  preparing: "Not started",
  printing: "Printing",
  finishing: "Finishing",
  quality_check: "Quality check",
  ready: "Ready for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
export type Design = "pending" | "approved" | "not_required";
export type QuoteStatus = "sent" | "changes_requested" | "approved" | "superseded";

/**
 * one row of the order_summary database view
 * totals are calculated by the database
 */
export type OrderSummary = {
  id: number;
  code: string;
  token: string;
  client_id: number;
  request_id: number | null;
  name: string;
  description: string;
  start_date: string;
  due_date: string | null;
  design: Design;
  stage: Stage;
  delivery_method: string;
  delivered_on: string | null;
  delivery_note: string;
  notes: string;
  client_name: string;
  client_contact: string;
  quote_id: number | null;
  quote_version: number | null;
  amount: number;
  cost: number;
  required_dp: number;
  paid: number;
  balance: number;
  latest_quote_status: QuoteStatus | null;
  can_print: boolean;
};

/**
 * the only fields needed to work out the next step
 */
type Facts = Pick<
  OrderSummary,
  "stage" | "design" | "quote_id" | "latest_quote_status" | "paid" | "required_dp" | "balance"
>;

/**
 * works out the next step from the order records
 * who tells if the partners or the client must act
 */
export function nextAction(order: Facts): { text: string; who: "us" | "client" | "none" } {
  if (order.stage === "cancelled") return { text: "Cancelled", who: "none" };
  if (order.stage === "delivered")
    return order.balance > 0
      ? { text: "Collect balance", who: "client" }
      : { text: "Done", who: "none" };
  if (order.latest_quote_status === "changes_requested") return { text: "Revise quote", who: "us" };
  if (!order.latest_quote_status) return { text: "Create quote", who: "us" };
  if (!order.quote_id) return { text: "Waiting for quote approval", who: "client" };
  if (order.stage === "preparing") {
    if (order.paid < order.required_dp) return { text: "Waiting for down payment", who: "client" };
    if (order.design === "pending") return { text: "Get design approved", who: "us" };
    return { text: "Start printing", who: "us" };
  }
  if (order.stage === "ready") return { text: "Deliver", who: "us" };
  return { text: `Finish ${STAGE_LABEL[order.stage].toLowerCase()}`, who: "us" };
}

/**
 * lists what is still missing before printing can start
 */
export function printBlockers(
  order: Pick<OrderSummary, "quote_id" | "paid" | "required_dp" | "design">,
) {
  const blockers: string[] = [];
  if (!order.quote_id) blockers.push("an approved quote");
  else if (order.paid < order.required_dp) blockers.push("the down payment");
  if (order.design === "pending") blockers.push("design approval");
  return blockers;
}

/**
 * progress steps shown on the private client page
 */
export const CLIENT_STEPS = [
  "Quote approved",
  "Down payment received",
  "Printing",
  "Ready",
  "Delivered",
];

/**
 * number of finished steps in CLIENT_STEPS
 * printing counts as soon as it starts
 */
export function clientProgress(order: Facts) {
  if (order.stage === "delivered") return 5;
  if (order.stage === "ready") return 4;
  if (["printing", "finishing", "quality_check"].includes(order.stage)) return 3;
  if (!order.quote_id) return 0;
  return order.paid >= order.required_dp ? 2 : 1;
}

/**
 * true while a newer quote is waiting to replace the approved one
 * the approved amount may change, so the client should not pay it yet
 */
export const isPaymentOnHold = (order: Pick<Facts, "stage" | "quote_id" | "latest_quote_status">) =>
  order.quote_id !== null &&
  order.latest_quote_status !== "approved" &&
  order.stage !== "delivered" &&
  order.stage !== "cancelled";
