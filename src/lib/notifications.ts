/**
 * texts of the team updates
 * client names, contacts and messages are left out because discord is an outside service
 */

import { formatDate, formatPeso } from "./format";
import { nextAction, type OrderSummary } from "./orders";

const MAXIMUM_CODES = 10;
/**
 * joins order codes and shortens long lists
 */
const listCodes = (codes: string[]) =>
  codes.slice(0, MAXIMUM_CODES).join(", ") +
  (codes.length > MAXIMUM_CODES ? ` and ${codes.length - MAXIMUM_CODES} more` : "");

/**
 * the product comes from a public form, so only names from the catalog are used
 */
export const describeRequest = (
  request: { product: string; quantity: number; needed_by: string | null },
  productNames: string[],
) =>
  `New request: ${productNames.includes(request.product) ? request.product : "Custom piece"} × ${request.quantity}` +
  (request.needed_by ? `, needed by ${formatDate(request.needed_by)}` : "");

/**
 * amountToStart is what is left of the down payment
 */
export const describeApproval = (quote: {
  code: string;
  version: number;
  amount: number;
  amountToStart: number;
}) =>
  `${quote.code} approved V${quote.version}, ${formatPeso(quote.amount)}. ` +
  (quote.amountToStart > 0
    ? `Next: down payment ${formatPeso(quote.amountToStart)}`
    : "No down payment needed");

export const describeChangeRequest = (quote: { code: string; version: number }) =>
  `${quote.code} asked for changes to V${quote.version}`;

export type DailyOrder = Parameters<typeof nextAction>[0] &
  Pick<OrderSummary, "code"> & { expires_today: boolean };

/**
 * lists new requests, quotes about to expire and orders waiting for us
 * returns null when there is nothing to do
 */
export function describeDailyUpdate(newRequestCount: number, orders: DailyOrder[]) {
  const codesByStep = new Map<string, string[]>();
  const addCode = (step: string, code: string) =>
    codesByStep.set(step, [...(codesByStep.get(step) ?? []), code]);
  for (const order of orders)
    if (order.expires_today) addCode("Quotes expiring today", order.code);
  for (const order of orders) {
    const { text, who } = nextAction(order);
    if (who === "us") addCode(text, order.code);
  }
  const lines = [
    ...(newRequestCount > 0 ? [`- New requests to answer: ${newRequestCount}`] : []),
    ...[...codesByStep].map(([step, codes]) => `- ${step}: ${listCodes(codes)}`),
  ];
  return lines.length ? ["To do today:", ...lines].join("\n") : null;
}
