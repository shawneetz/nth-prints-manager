/**
 * actions a client can do from the private link
 */

"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { underLimit } from "@/lib/cache";
import { sql } from "@/lib/db";
import { notifyQuoteAnswer } from "@/lib/discord";
import { today } from "@/lib/format";
import { approveQuote } from "@/lib/quotes";

export type Result = { error?: string };
/**
 * shown when the quote was replaced, expired or already answered
 */
const STALE = { error: "This quote has changed. Refresh the page to see the latest one." };

/**
 * finds the quote only if the private code matches and it can still be answered
 */
async function findOpenQuote(token: string, quoteId: number) {
  if (typeof token !== "string" || !Number.isInteger(quoteId)) return null;
  const [quote] = await sql<{ id: number; order_id: number }[]>`
    select q.id, q.order_id from quotes q join orders o on o.id = q.order_id
    where o.token = ${token} and q.id = ${quoteId} and q.status = 'sent' and o.stage not in ('cancelled','delivered')
      and (q.valid_until is null or q.valid_until >= ${today()})`;
  return quote ?? null;
}

/**
 * approves the quote from the client page
 */
export async function clientApprove(token: string, quoteId: number): Promise<Result> {
  const quote = await findOpenQuote(token, quoteId);
  if (!quote || !(await approveQuote(quote.order_id, quote.id, "client link"))) return STALE;
  after(() => notifyQuoteAnswer(quote.id, "approved"));
  revalidatePath(`/q/${token}`);
  return {};
}

/**
 * saves what the client wants changed
 */
export async function clientRequestChanges(
  token: string,
  quoteId: number,
  message: string,
): Promise<Result> {
  const trimmedMessage = String(message ?? "")
    .trim()
    .slice(0, 1000);
  if (trimmedMessage.length < 3) return { error: "Tell us what to change." };
  const quote = await findOpenQuote(token, quoteId);
  if (!quote) return STALE;
  if (!(await underLimit(`changes:${quote.order_id}`, 10, 3600)))
    return { error: "Too many messages. Try again later." };
  const updatedQuotes =
    await sql`update quotes set status = 'changes_requested', client_message = ${trimmedMessage} where id = ${quote.id} and status = 'sent' returning id`;
  if (!updatedQuotes.length) return STALE;
  after(() => notifyQuoteAnswer(quote.id, "changes_requested"));
  revalidatePath(`/q/${token}`);
  return {};
}
