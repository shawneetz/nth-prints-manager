/**
 * order rows used on the today and orders pages
 */

import Link from "next/link";
import { formatDate, formatPeso, today } from "@/lib/format";
import { nextAction, type OrderSummary } from "@/lib/orders";

/**
 * shows each order with its next step, amount and late tag
 * empty is the text shown when there are no orders
 */
export function OrderList({ orders, empty }: { orders: OrderSummary[]; empty: string }) {
  if (!orders.length) return <p className="card">{empty}</p>;
  return (
    <ul className="space-y-2">
      {orders.map((order) => {
        const nextStep = nextAction(order);
        const isLate =
          order.due_date &&
          order.due_date < today() &&
          !["delivered", "cancelled"].includes(order.stage);
        return (
          <li key={order.id}>
            <Link
              href={`/admin/orders/${order.id}`}
              className="grid gap-x-6 gap-y-2 rounded-card bg-deep p-4 hover:bg-[#e2d6c0] sm:grid-cols-[1fr_auto_8rem] sm:items-center"
            >
              <span className="min-w-0">
                <span className="spec">{order.code}</span>
                <span className="block truncate font-semibold">{order.name}</span>
                <span className="text-sm text-muted">{order.client_name}</span>
              </span>
              <span className="flex flex-wrap gap-2">
                {isLate && (
                  <span className="tag bg-blush text-blush-ink">
                    Late · {formatDate(order.due_date)}
                  </span>
                )}
                <span
                  className={`tag ${nextStep.who === "us" ? "bg-graphite text-cream" : nextStep.who === "client" ? "border-2 border-graphite" : "bg-mint text-mint-ink"}`}
                >
                  {nextStep.text}
                </span>
              </span>
              <span className="text-sm sm:text-right">
                {order.amount ? (
                  <>
                    <strong>{formatPeso(order.amount)}</strong>
                    {order.balance > 0 && (
                      <span className="block text-muted">{formatPeso(order.balance)} owed</span>
                    )}
                  </>
                ) : (
                  <span className="text-muted">No quote yet</span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
