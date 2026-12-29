/**
 * page for adding an order from chat
 */

import type { Metadata } from "next";
import { requirePartner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { NewOrderForm } from "./form";

export const metadata: Metadata = { title: "Add order" };

/**
 * loads the clients for the form
 */
export default async function NewOrder() {
  await requirePartner();
  const clients = await sql<
    { id: number; name: string }[]
  >`select id, name from clients order by name`;
  return (
    <div className="max-w-xl">
      <h1 className="mb-2 text-3xl">Add order</h1>
      <p className="mb-6 text-muted">For orders that came in through chat.</p>
      <NewOrderForm clients={[...clients]} />
    </div>
  );
}
