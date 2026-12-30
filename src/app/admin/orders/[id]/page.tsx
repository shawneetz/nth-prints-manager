/**
 * order page of the back office
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CopyLink } from "@/components/copy-link";
import { OptionList } from "@/components/option-list";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatDate, formatPeso, today } from "@/lib/format";
import {
  nextAction,
  printBlockers,
  STAGE_LABEL,
  STAGES,
  type OrderSummary,
  type QuoteStatus,
} from "@/lib/orders";
import type { Quote } from "@/lib/quotes";
import { getSettings } from "@/lib/settings";
import { addPayment, markApproved, updateProduction } from "../../actions";
import { QuoteBuilder } from "./quote-builder";

export const metadata: Metadata = { title: "Order" };
/**
 * readable names for quote statuses
 */
const QUOTE_LABEL: Record<QuoteStatus, string> = {
  sent: "Waiting for client",
  changes_requested: "Changes requested",
  approved: "Approved",
  superseded: "Replaced",
};
/**
 * one payment or refund
 */
type Payment = {
  id: number;
  paid_on: string;
  kind: string;
  method: string;
  amount: number;
  reference: string;
};

/**
 * shows the quotes, payments and production of one order
 */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const isMaster = (await requireStaff()).role === "master";
  const orderId = Number((await params).id);
  if (!Number.isInteger(orderId) || orderId < 1 || orderId > 2147483647) notFound();
  const [[order], quotes, payments, settings, [request]] = await Promise.all([
    sql<OrderSummary[]>`select * from order_summary where id = ${orderId}`,
    sql<Quote[]>`select * from quotes where order_id = ${orderId} order by version desc`,
    sql<Payment[]>`select * from payments where order_id = ${orderId} order by paid_on, id`,
    getSettings(),
    sql<
      { files: { name: string; path: string }[] }[]
    >`select r.files from requests r join orders o on o.request_id = r.id where o.id = ${orderId}`,
  ]);
  if (!order) notFound();
  const latestQuote = quotes[0];
  const approvedQuote = quotes.find((quote) => quote.status === "approved");
  const blockers = printBlockers(order);
  const isPrintingLocked = !order.can_print && ["preparing", "cancelled"].includes(order.stage);
  const clientLink = `${process.env.PUBLIC_URL ?? "http://localhost:3000"}/q/${order.token}`;
  const quoteBuilder = (
    <QuoteBuilder
      key={latestQuote?.version ?? 0}
      orderId={order.id}
      settings={settings}
      canGoBelowMinimum={isMaster}
      name={order.name}
      version={(latestQuote?.version ?? 0) + 1}
      start={latestQuote?.items ?? []}
      startExtra={latestQuote?.extra_charge ?? 0}
      startPackaging={latestQuote?.packaging_cost ?? settings.packagingCost}
    />
  );
  const showBuilder = !latestQuote || latestQuote.status === "changes_requested";

  return (
    <div className="space-y-6">
      <div>
        <p className="spec">
          {order.code} · {order.client_name}
          {order.client_contact && ` · ${order.client_contact}`}
        </p>
        <h1 className="mt-1 text-3xl">{order.name}</h1>
        <p className="mt-3">
          <span className="tag bg-graphite text-cream">Next: {nextAction(order).text}</span>
        </p>
        {order.description && (
          <p className="mt-4 max-w-2xl whitespace-pre-line break-words">{order.description}</p>
        )}
        {request?.files.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-3 text-sm">
            {request.files.map((file) => (
              <a
                key={file.path}
                className="break-all font-semibold underline"
                href={`/files/${file.path}`}
                download={file.name}
              >
                {file.name}
              </a>
            ))}
          </p>
        )}
      </div>

      {/* private link to send to the client */}
      <section className="card">
        <h2 className="mb-3 text-lg">Client link</h2>
        <CopyLink url={clientLink} />
        <p className="mt-2 text-sm text-muted">
          Anyone with this link can see and approve the quote, so send it only to the client.
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        {/* quote history and the builder for the next version */}
        <section className="card">
          <h2 className="mb-3 text-lg">Quotes</h2>
          <ul className="divide-y-2 divide-cream">
            {quotes.map((quote) => (
              <li key={quote.id} className="py-3">
                <p className="flex flex-wrap items-center gap-3">
                  <span className="spec">V{quote.version}</span>
                  <strong>{formatPeso(quote.amount)}</strong>
                  <span
                    className={`tag ${quote.status === "approved" ? "bg-mint text-mint-ink" : quote.status === "changes_requested" ? "bg-blush text-blush-ink" : "border-2 border-graphite/40"}`}
                  >
                    {quote.status === "sent" && quote.valid_until && quote.valid_until < today()
                      ? "Expired"
                      : QUOTE_LABEL[quote.status]}
                  </span>
                  {quote.status !== "superseded" && (
                    <span className="text-sm text-muted">
                      net {formatPeso(quote.amount - quote.cost)}
                    </span>
                  )}
                </p>
                {quote.client_message && (
                  <p className="mt-2 text-sm">Client: “{quote.client_message}”</p>
                )}
                {quote.approved_at && (
                  <p className="mt-1 text-sm text-muted">
                    Approved{" "}
                    {quote.approved_at.toLocaleString("en-PH", {
                      timeZone: "Asia/Manila",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    by {quote.approved_via}
                  </p>
                )}
                {quote.status === "sent" && (
                  <ActionForm
                    action={markApproved}
                    submit="Mark approved for client"
                    quiet
                    confirm="Only do this if the client agreed in chat. Continue?"
                  >
                    <input type="hidden" name="order_id" value={order.id} />
                    <input type="hidden" name="quote_id" value={quote.id} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          {showBuilder ? (
            quoteBuilder
          ) : (
            <details className="mt-3">
              <summary className="py-2 font-semibold underline">Make a new version</summary>
              <div className="mt-4">{quoteBuilder}</div>
            </details>
          )}
        </section>

        <div className="space-y-6">
          {/* totals and payment form */}
          <section className="card">
            <h2 className="mb-3 text-lg">Payments</h2>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              {[
                ["Total", order.amount],
                ["Paid", order.paid],
                ["Balance", order.quote_id ? order.balance : 0],
              ].map(([label, amount]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums">{formatPeso(amount as number)}</dd>
                </div>
              ))}
            </dl>
            {order.paid < order.required_dp && (
              <p className="mt-2 text-sm">
                Down payment needed: <strong>{formatPeso(order.required_dp)}</strong>
              </p>
            )}
            <ul className="mt-3 space-y-1 text-sm">
              {payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-3">
                  <span>
                    {formatDate(payment.paid_on)} · {payment.kind === "Refund" ? "Refund · " : ""}
                    {payment.method}
                    {payment.reference && ` · ${payment.reference}`}
                  </span>
                  <span className="tabular-nums">{formatPeso(payment.amount)}</span>
                </li>
              ))}
            </ul>
            <details className="mt-3" open={!!order.quote_id && order.balance > 0}>
              <summary className="py-2 font-semibold underline">Record payment</summary>
              <ActionForm action={addPayment} submit="Record" reset className="mt-3">
                <input type="hidden" name="order_id" value={order.id} />
                <div className="grid grid-cols-2 gap-3">
                  <label className="label">
                    Amount (₱)
                    <input
                      name="amount"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      className="field mt-1.5 font-normal"
                    />
                  </label>
                  <label className="label">
                    Date
                    <input
                      name="paid_on"
                      type="date"
                      defaultValue={today()}
                      className="field mt-1.5 font-normal"
                    />
                  </label>
                  <label className="label">
                    Type
                    <select name="kind" className="field mt-1.5 font-normal">
                      <option>Payment</option>
                      {isMaster && <option>Refund</option>}
                    </select>
                  </label>
                  <label className="label">
                    Method
                    <select name="method" className="field mt-1.5 font-normal">
                      {["GCash", "Bank Transfer", "Cash", "Other"].map((method) => (
                        <option key={method}>{method}</option>
                      ))}
                    </select>
                  </label>
                  <label className="label col-span-2">
                    Reference <span className="hint">(optional)</span>
                    <input name="reference" className="field mt-1.5 font-normal" />
                  </label>
                </div>
              </ActionForm>
            </details>
          </section>

          {/* design, stage and delivery details */}
          <section className="card">
            <h2 className="mb-3 text-lg">Production and delivery</h2>
            {isPrintingLocked && (
              <p className="error mb-4">Printing is locked. Still needed: {blockers.join(", ")}.</p>
            )}
            {/* only the approved items, so nobody prints from a quote that can still change */}
            {approvedQuote && (
              <div className="mb-5">
                <h3 className="text-sm">
                  What to make <span className="spec">V{approvedQuote.version}</span>
                </h3>
                {latestQuote.id !== approvedQuote.id && (
                  <p className="error mt-2">
                    V{latestQuote.version} is not approved yet, so these details may change.
                  </p>
                )}
                <ul className="mt-1 divide-y-2 divide-cream">
                  {approvedQuote.items.map((item, itemIndex) => (
                    <li key={itemIndex} className="py-3">
                      <p className="break-words font-semibold">
                        {item.quantity} × {item.product}
                      </p>
                      <OptionList options={item.options} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ActionForm
              key={`${order.stage}-${order.design}-${order.can_print}`}
              action={updateProduction}
              submit="Save"
            >
              <input type="hidden" name="order_id" value={order.id} />
              <div className="grid grid-cols-2 gap-3">
                <label className="label">
                  Design
                  <select
                    name="design"
                    defaultValue={order.design}
                    className="field mt-1.5 font-normal"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="not_required">Not required</option>
                  </select>
                </label>
                <label className="label">
                  Status
                  <select
                    name="stage"
                    defaultValue={order.stage}
                    className="field mt-1.5 font-normal"
                  >
                    {STAGES.map((stage) => (
                      <option
                        key={stage}
                        value={stage}
                        disabled={
                          isPrintingLocked &&
                          blockers.some((blocker) => blocker !== "design approval") &&
                          !["preparing", "cancelled"].includes(stage)
                        }
                      >
                        {STAGE_LABEL[stage]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Target date
                  <input
                    name="due_date"
                    type="date"
                    defaultValue={order.due_date ?? ""}
                    className="field mt-1.5 font-normal"
                  />
                </label>
                <label className="label">
                  Delivery
                  <select
                    name="delivery_method"
                    defaultValue={order.delivery_method}
                    className="field mt-1.5 font-normal"
                  >
                    {["Not sure yet", "Pickup", "Courier", "Meet-up"].map((deliveryOption) => (
                      <option key={deliveryOption}>{deliveryOption}</option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Delivered on
                  <input
                    name="delivered_on"
                    type="date"
                    defaultValue={order.delivered_on ?? ""}
                    className="field mt-1.5 font-normal"
                  />
                </label>
                <label className="label">
                  Delivery proof
                  <input
                    name="delivery_note"
                    defaultValue={order.delivery_note}
                    placeholder="Tracking no. or link"
                    className="field mt-1.5 font-normal"
                  />
                </label>
                <label className="label col-span-2">
                  Private notes
                  <textarea
                    name="notes"
                    rows={2}
                    defaultValue={order.notes}
                    className="field mt-1.5 font-normal"
                  />
                </label>
              </div>
            </ActionForm>
          </section>
        </div>
      </div>
    </div>
  );
}
