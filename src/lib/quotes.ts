/**
 * quote type and the approval step shared by clients and partners
 */

import "server-only";
import { sql } from "./db";
import type { QuoteItem } from "./pricing";
import type { QuoteStatus } from "./orders";

/**
 * one quote version as stored in the database
 */
export type Quote = {
  id: number;
  order_id: number;
  version: number;
  items: QuoteItem[];
  extra_charge: number;
  packaging_cost: number;
  amount: number;
  cost: number;
  dp_rate: number;
  note: string;
  valid_until: string | null;
  status: QuoteStatus;
  client_message: string;
  approved_at: Date | null;
  approved_via: string | null;
  created_at: Date;
};

/**
 * approves one quote and replaces the one approved before
 * returns false when the quote is no longer open
 */
export async function approveQuote(
  orderId: number,
  quoteId: number,
  approvedVia: "client link" | "partner",
) {
  return sql.begin(async (transaction) => {
    // locks the order so two approvals cannot run at once
    await transaction`select id from orders where id = ${orderId} for update`;
    const [openQuote] =
      await transaction`select id from quotes where id = ${quoteId} and order_id = ${orderId} and status = 'sent'`;
    if (!openQuote) return false;
    await transaction`update quotes set status = 'superseded' where order_id = ${orderId} and status = 'approved'`;
    await transaction`update quotes set status = 'approved', approved_at = now(), approved_via = ${approvedVia} where id = ${quoteId}`;
    return true;
  });
}
