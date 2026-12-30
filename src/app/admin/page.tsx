/**
 * today page of the back office
 */

import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { OrderList } from "@/components/order-list";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatDate, formatPeso } from "@/lib/format";
import { nextAction, type OrderSummary } from "@/lib/orders";
import { roundToCents } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { acceptRequest, declineRequest } from "./actions";

/**
 * new request waiting for an answer
 */
type Request = {
  id: number;
  name: string;
  contact: string;
  description: string;
  product: string;
  quantity: number;
  details: string;
  needed_by: string | null;
  delivery: string;
  files: { name: string; path: string }[];
};

/**
 * shows new requests, next steps and money totals
 */
export default async function Today() {
  await requireStaff();
  const [requests, orders, clients, settings] = await Promise.all([
    sql<Request[]>`select * from requests where status = 'new' order by created_at`,
    sql<
      OrderSummary[]
    >`select * from order_summary where stage <> 'cancelled' order by due_date nulls last, id`,
    sql<
      { id: number; name: string; contact: string }[]
    >`select id, name, contact from clients order by name`,
    getSettings(),
  ]);
  const sumOrders = (getAmount: (order: OrderSummary) => number) =>
    roundToCents(orders.reduce((total, order) => total + getAmount(order), 0));
  const netIncome = sumOrders((order) => order.amount - order.cost);
  const openOrders = orders.filter((order) => nextAction(order).who !== "none");
  const ourOrders = openOrders.filter((order) => nextAction(order).who === "us");
  const clientOrders = openOrders.filter((order) => nextAction(order).who === "client");
  // suggests a returning client with the same contact or name
  const findKnownClient = (request: Request) =>
    clients.find(
      (client) =>
        (client.contact && client.contact.toLowerCase() === request.contact.toLowerCase()) ||
        client.name.toLowerCase() === request.name.toLowerCase(),
    );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Today</h1>
        <Link href="/admin/orders/new" className="btn">
          Add order
        </Link>
      </div>

      {/* requests from the quote form */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg">
          New requests <span className="spec">{requests.length}</span>
        </h2>
        {!requests.length && (
          <p className="card">
            No new requests. They show up here when someone sends the quote form.
          </p>
        )}
        <ul className="grid gap-3 lg:grid-cols-2">
          {requests.map((request) => {
            const knownClient = findKnownClient(request);
            return (
              <li key={request.id} className="card">
                <p className="font-semibold">
                  {request.name} <span className="font-normal text-muted">· {request.contact}</span>
                </p>
                {request.description && (
                  <p className="mt-2 whitespace-pre-line break-words">{request.description}</p>
                )}
                <p className="spec mt-2">
                  {[
                    request.product,
                    `${request.quantity} pc${request.quantity > 1 ? "s" : ""}`,
                    request.details,
                    request.delivery,
                    request.needed_by && `needed ${formatDate(request.needed_by)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {request.files.length > 0 && (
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
                <ActionForm
                  action={acceptRequest}
                  submit="Accept"
                  className="mt-4 border-t-2 border-cream pt-4"
                >
                  <input type="hidden" name="id" value={request.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="label">
                      Order name
                      <input
                        name="project"
                        className="field mt-1.5 font-normal"
                        defaultValue={request.product || request.description.slice(0, 40)}
                      />
                    </label>
                    <label className="label">
                      Client
                      <select
                        name="client"
                        className="field mt-1.5 font-normal"
                        defaultValue={knownClient ? String(knownClient.id) : "new"}
                      >
                        <option value="new">New: {request.name}</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name}
                            {client.contact && ` (${client.contact})`}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </ActionForm>
                <ActionForm
                  action={declineRequest}
                  submit="Decline"
                  quiet
                  confirm={`Decline the request from ${request.name}?`}
                >
                  <input type="hidden" name="id" value={request.id} />
                </ActionForm>
              </li>
            );
          })}
        </ul>
      </section>

      {/* orders the partners must act on */}
      <section className="mt-10">
        <h2 className="mb-3 text-lg">
          Your next steps <span className="spec">{ourOrders.length}</span>
        </h2>
        <OrderList orders={ourOrders} empty="Nothing to do right now." />
      </section>
      {/* orders waiting for approval or payment */}
      <section className="mt-10">
        <h2 className="mb-3 text-lg">
          Waiting on clients <span className="spec">{clientOrders.length}</span>
        </h2>
        <OrderList orders={clientOrders} empty="No one owes you a reply or a payment." />
      </section>

      {/* totals of all orders that are not cancelled */}
      <section className="mt-10">
        <h2 className="mb-3 text-lg">Money, all time</h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Approved sales", sumOrders((order) => order.amount)],
            ["Received", sumOrders((order) => order.paid)],
            ["Still owed", sumOrders((order) => Math.max(0, order.quote_id ? order.balance : 0))],
            ["Net income", netIncome],
          ].map(([label, amount]) => (
            <div key={label} className="card">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
                {formatPeso(amount as number)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm">
          Net income split:{" "}
          {settings.split
            .map((share) => `${share.name} ${formatPeso(roundToCents(netIncome * share.rate))}`)
            .join(" · ")}
        </p>
      </section>
    </>
  );
}
