/**
 * sends team updates to a private discord channel
 * nothing is sent when DISCORD_WEBHOOK_URL is empty
 */

import "server-only";
import { getProducts, underLimit } from "./cache";
import { sql } from "./db";
import { today } from "./format";
import {
  describeApproval,
  describeChangeRequest,
  describeDailyUpdate,
  describeRequest,
  type DailyOrder,
} from "./notifications";
import { roundToCents } from "./pricing";

const TEN_MINUTES = 10 * 60 * 1000;
const DAILY_UPDATE_HOUR = 8; // in the Philippines
const SUPPRESS_LINK_PREVIEWS = 4; // discord message flag

/**
 * posts one message with a back office link
 * returns false instead of failing, so a discord problem never affects the client
 */
async function sendUpdate(text: string, adminPath: string) {
  const adminUrl = process.env.ADMIN_URL || process.env.PUBLIC_URL || "http://localhost:3000";
  try {
    const response = await fetch(process.env.DISCORD_WEBHOOK_URL!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `${text}\n${adminUrl}${adminPath}`,
        allowed_mentions: { parse: [] },
        flags: SUPPRESS_LINK_PREVIEWS,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error("Discord update failed with status", response.status);
    return response.ok;
  } catch {
    // the error is not logged because it can contain the private webhook link
    console.error("Discord update failed: no connection");
    return false;
  }
}

/**
 * runs a notifier only when discord is set up, and logs its problems
 */
async function whenEnabled(notify: () => Promise<unknown>) {
  if (!process.env.DISCORD_WEBHOOK_URL) return;
  await notify().catch((error) => console.error("Team update failed:", error.message));
}

export const notifyNewRequest = (request: Parameters<typeof describeRequest>[0]) =>
  whenEnabled(async () => {
    const productNames = (await getProducts()).map((product) => product.name);
    await sendUpdate(describeRequest(request, productNames), "/admin");
  });

/**
 * tells the team what the client answered on the private link
 */
export const notifyQuoteAnswer = (quoteId: number, answer: "approved" | "changes_requested") =>
  whenEnabled(async () => {
    const [quote] = await sql<
      { order_id: number; code: string; version: number; amount: number; dp_rate: number; paid: number }[]
    >`select q.order_id, o.code, q.version, q.amount, q.dp_rate, o.paid
      from quotes q join order_summary o on o.id = q.order_id where q.id = ${quoteId}`;
    if (!quote) return;
    const amountToStart = roundToCents(
      Math.max(0, roundToCents(quote.amount * quote.dp_rate) - quote.paid),
    );
    await sendUpdate(
      answer === "approved"
        ? describeApproval({ ...quote, amountToStart })
        : describeChangeRequest(quote),
      `/admin/orders/${quote.order_id}`,
    );
  });

/**
 * kept on globalThis so restarts during development do not add more timers
 */
const sharedState = globalThis as unknown as {
  nthDailyTimer?: NodeJS.Timeout;
  nthDailyClaimed?: string;
  nthDailyDone?: string;
};

/**
 * sends the morning list once a day
 * Redis remembers the day, so restarting the app does not send it again
 */
async function sendDailyUpdate() {
  const date = today();
  const hour = Number(
    new Date().toLocaleString("en-US", {
      timeZone: "Asia/Manila",
      hour: "numeric",
      hourCycle: "h23",
    }),
  );
  if (hour < DAILY_UPDATE_HOUR || sharedState.nthDailyDone === date) return;
  if (sharedState.nthDailyClaimed !== date) {
    if (!(await underLimit(`daily-update:${date}`, 1, 2 * 24 * 60 * 60))) {
      sharedState.nthDailyDone = date;
      return;
    }
    sharedState.nthDailyClaimed = date;
  }
  const [[{ count: newRequestCount }], orders] = await Promise.all([
    sql<{ count: number }[]>`select count(*)::int as count from requests where status = 'new'`,
    sql<DailyOrder[]>`
      select o.*, coalesce(q.status = 'sent' and q.valid_until = ${date}, false) as expires_today
      from order_summary o left join lateral
        (select status, valid_until from quotes where order_id = o.id order by version desc limit 1) q on true
      where o.stage not in ('cancelled', 'delivered') order by o.due_date nulls last, o.id`,
  ]);
  const text = describeDailyUpdate(newRequestCount, orders);
  // a failed message is tried again on the next check
  if (!text || (await sendUpdate(text, "/admin"))) sharedState.nthDailyDone = date;
}

/**
 * checks every 10 minutes, so a computer turned on late still sends the list
 */
export function startDailyUpdates() {
  const sendSafely = () => whenEnabled(sendDailyUpdate);
  clearInterval(sharedState.nthDailyTimer);
  sharedState.nthDailyTimer = setInterval(sendSafely, TEN_MINUTES);
  return sendSafely();
}
