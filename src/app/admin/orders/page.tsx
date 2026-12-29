/**
 * orders page of the back office
 */

import type { Metadata } from "next";
import Link from "next/link";
import { OrderList } from "@/components/order-list";
import { requirePartner } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { OrderSummary } from "@/lib/orders";

export const metadata: Metadata = { title: "Orders" };

/**
 * lists the latest 200 orders with a search box
 */
export default async function Orders({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePartner();
  const searchText = String((await searchParams).q ?? "").trim();
  // treats % and _ as normal text in the search
  const searchPattern = `%${searchText.replace(/[\\%_]/g, "\\$&")}%`;
  const orders = await sql<OrderSummary[]>`
    select * from order_summary where code ilike ${searchPattern} or name ilike ${searchPattern} or client_name ilike ${searchPattern} order by id desc limit 200`;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">Orders</h1>
        <Link href="/admin/orders/new" className="btn">
          Add order
        </Link>
      </div>
      <form className="my-6 flex gap-3" role="search">
        <input
          name="q"
          defaultValue={searchText}
          aria-label="Search orders"
          placeholder="Search by order, client or NTH number"
          className="field max-w-md"
        />
        <button className="btn-quiet">Search</button>
      </form>
      <OrderList
        orders={orders}
        empty={
          searchText
            ? `No orders match “${searchText}”.`
            : "No orders yet. Accept a request or add one."
        }
      />
    </>
  );
}
