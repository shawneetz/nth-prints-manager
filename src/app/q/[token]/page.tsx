/**
 * private order page for one client
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { MessageLink, SiteFooter, SiteHeader } from "@/components/site";
import { sql } from "@/lib/db";
import { formatDate, formatPeso, today } from "@/lib/format";
import { CLIENT_STEPS, clientProgress, isPaymentOnHold, type OrderSummary } from "@/lib/orders";
import { compareItems, roundToCents } from "@/lib/pricing";
import type { Quote } from "@/lib/quotes";
import { getSettings } from "@/lib/settings";
import { Respond } from "./respond";

/**
 * marks what is different from the previous quote
 */
const ChangeTag = ({ children }: { children: string }) => (
  <>
    {" "}
    <span className="tag bg-mint !py-0.5 text-mint-ink">{children}</span>
  </>
);

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

/**
 * shows the quote, payment details and progress
 * the private code in the link is the only access check
 */
export default async function ClientOrder({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [order] = await sql<OrderSummary[]>`select * from order_summary where token = ${token}`;
  if (!order) notFound();
  // shows the latest quote, or the approved one after delivery because that is what they owe
  const [[quote], settings] = await Promise.all([
    sql<Quote[]>`select * from quotes where order_id = ${order.id}
      order by (${order.stage === "delivered"} and status = 'approved') desc, version desc limit 1`,
    getSettings(),
  ]);
  // the version before this one, used to mark what changed
  const [previousQuote] = quote
    ? await sql<Pick<Quote, "items">[]>`select items from quotes
        where order_id = ${order.id} and version < ${quote.version} order by version desc limit 1`
    : [];
  const itemChanges = compareItems(quote?.items ?? [], previousQuote?.items ?? []);
  const isCancelled = order.stage === "cancelled";
  const isExpired = quote?.status === "sent" && !!quote.valid_until && quote.valid_until < today();
  const isOpen =
    quote?.status === "sent" && !isExpired && !isCancelled && order.stage !== "delivered";
  const paymentOnHold = isPaymentOnHold(order);
  const completedSteps = clientProgress(order);
  const downPaymentLeft = roundToCents(Math.max(0, order.required_dp - order.paid));

  // first matching line is the current status
  const headline = isCancelled
    ? "This order was cancelled"
    : !quote
      ? "We are working on your quote"
      : isOpen
        ? "Your quote is ready"
        : isExpired
          ? "This quote has expired"
          : quote.status === "changes_requested"
            ? "We are updating your quote"
            : downPaymentLeft > 0 && order.stage === "preparing"
              ? "Quote approved. Next: down payment"
              : order.stage === "delivered"
                ? order.balance > 0
                  ? "Delivered. Balance left to pay"
                  : "Delivered. Thank you"
                : order.stage === "ready"
                  ? "Your order is ready"
                  : order.stage === "preparing"
                    ? order.design === "pending"
                      ? "We are preparing your design"
                      : "You are in the print queue"
                    : "We are printing your order";

  return (
    <>
      <SiteHeader showQuoteButton={false} />
      <main className="mx-auto max-w-xl space-y-6 px-5 pb-20 pt-4">
        <div>
          <p className="spec">
            {order.code} · {order.name}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl">{headline}</h1>
          {isExpired && (
            <p className="mt-3">
              <MessageLink>Message us</MessageLink> and we will send a new one.
            </p>
          )}
          {quote?.status === "changes_requested" && (
            <p className="mt-3">You asked: “{quote.client_message}”</p>
          )}
          {order.due_date && completedSteps >= 1 && completedSteps < 4 && !isCancelled && (
            <p className="mt-3 text-muted">Target date: {formatDate(order.due_date)}</p>
          )}
        </div>

        {completedSteps > 0 && !isCancelled && (
          <section className="rounded-block bg-graphite p-7 text-cream" aria-label="Order progress">
            <ol className="flex flex-col-reverse gap-3">
              {CLIENT_STEPS.map((step, stepIndex) => (
                <li key={step} className="grid grid-cols-[1fr_auto] items-center gap-4">
                  <span aria-hidden className="h-3 rounded-full bg-cream/15">
                    {stepIndex < completedSteps && (
                      <span
                        className="layer block h-full rounded-full bg-cream"
                        style={{ animationDelay: `${stepIndex * 90}ms` }}
                      />
                    )}
                  </span>
                  <span
                    className={`w-44 text-sm ${stepIndex < completedSteps ? "font-semibold" : "text-cream/65"}`}
                  >
                    {step}
                    <span className="sr-only">
                      {stepIndex < completedSteps ? ", done" : ", not yet"}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {quote && !isCancelled && (
          <section className="card" aria-labelledby="quote">
            <h2 id="quote" className="text-lg">
              Quote <span className="spec">V{quote.version}</span>
            </h2>
            <ul className="mt-4 divide-y-2 divide-cream">
              {quote.items.map((item, itemIndex) => {
                const { isNew, isPriceChanged, changedOptions } = itemChanges[itemIndex];
                return (
                  <li key={itemIndex} className="py-3">
                    <div className="flex justify-between gap-4">
                      <span className="min-w-0 break-words">
                        {item.product}
                        {isNew && <ChangeTag>new</ChangeTag>}
                        <span className="block text-sm text-muted">
                          {item.quantity} × {formatPeso(item.unitPrice)}
                          {isPriceChanged && <ChangeTag>changed</ChangeTag>}
                        </span>
                      </span>
                      <span className="font-semibold">
                        {formatPeso(roundToCents(item.quantity * item.unitPrice))}
                      </span>
                    </div>
                    {!!item.options?.length && (
                      <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-1.5 text-sm">
                        {item.options.map((option, optionIndex) => (
                          <Fragment key={optionIndex}>
                            <dt className="break-words text-muted">{option.label}</dt>
                            <dd className="min-w-0 break-words font-medium">
                              {option.value}
                              {changedOptions.includes(option) && <ChangeTag>changed</ChangeTag>}
                            </dd>
                          </Fragment>
                        ))}
                      </dl>
                    )}
                  </li>
                );
              })}
              {quote.extra_charge > 0 && (
                <li className="flex justify-between py-3">
                  <span>Finishing and extras</span>
                  <span className="font-semibold">{formatPeso(quote.extra_charge)}</span>
                </li>
              )}
              <li className="flex items-center justify-between py-3 font-semibold">
                Total<span className="price !text-lg">{formatPeso(quote.amount)}</span>
              </li>
            </ul>
            <p className="text-sm">
              {Math.round(quote.dp_rate * 100)}% down payment before we print:{" "}
              <strong>{formatPeso(roundToCents(quote.amount * quote.dp_rate))}</strong>
            </p>
            {quote.note && <p className="mt-3 whitespace-pre-line text-sm">{quote.note}</p>}
            {isOpen && quote.valid_until && (
              <p className="mt-3 text-sm text-muted">Good until {formatDate(quote.valid_until)}.</p>
            )}
          </section>
        )}
        {isOpen && (
          <Respond
            key={quote.id}
            token={token}
            quoteId={quote.id}
            amount={quote.amount}
            amountToStart={roundToCents(
              Math.max(0, roundToCents(quote.amount * quote.dp_rate) - order.paid),
            )}
          />
        )}

        {paymentOnHold && (
          <section className="card" aria-labelledby="pay">
            <h2 id="pay" className="text-lg">
              No payment needed yet
            </h2>
            <p className="mt-3">
              {isOpen
                ? "Approve the new quote first. The amount to pay will show here after."
                : "Please wait for your new quote. The amount to pay will show here once you approve it."}
            </p>
            {order.paid > 0 && (
              <p className="mt-3 text-sm text-muted">Paid so far: {formatPeso(order.paid)}.</p>
            )}
          </section>
        )}

        {order.quote_id && !isCancelled && !paymentOnHold && order.balance > 0 && (
          <section className="card" aria-labelledby="pay">
            <h2 id="pay" className="text-lg">
              {downPaymentLeft > 0
                ? `Pay ${formatPeso(downPaymentLeft)} to start`
                : `${formatPeso(order.balance)} left to pay`}
            </h2>
            <p className="mt-3 whitespace-pre-line">
              {settings.paymentDetails || "We will send the payment details in our chat."}
            </p>
            <p className="mt-3 text-sm text-muted">
              Send us your receipt in chat with your order code, {order.code}. This page updates
              once we confirm it. Paid so far: {formatPeso(order.paid)}.
            </p>
            <MessageLink className="btn mt-4">Open Messenger</MessageLink>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
