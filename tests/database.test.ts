/**
 * checks the database rules
 * runs the real migrations in a temporary database
 */

import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";

let db: PGlite;
const readSqlFile = (filePath: string) => readFileSync(filePath, "utf8");
beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(readSqlFile("supabase/migrations/0001_init.sql"));
  await db.exec(readSqlFile("supabase/migrations/0002_seed.sql"));
  await db.exec(readSqlFile("supabase/migrations/0003_roles_and_filaments.sql"));
}, 60000);

const queryFirstRow = async (query: string, parameters: unknown[] = []) =>
  (await db.query<Record<string, any>>(query, parameters)).rows[0];
async function newOrder(design = "approved") {
  const client = await queryFirstRow("insert into clients (name) values ('Test') returning id");
  return (
    await queryFirstRow(
      "insert into orders (token, client_id, name, design) values (gen_random_uuid()::text, $1, 'Box', $2) returning id",
      [client.id, design],
    )
  ).id as number;
}
const addQuote = (orderId: number, version = 1, status = "approved", amount = 1000) =>
  db.query(
    "insert into quotes (order_id, version, items, amount, cost, dp_rate, status) values ($1,$2,'[]',$3,400,0.5,$4)",
    [orderId, version, amount, status],
  );
const addPayment = (orderId: number, amount: number, kind = "Payment") =>
  db.query(
    "insert into payments (order_id, paid_on, kind, method, amount) values ($1, '2026-12-30', $2, 'GCash', $3)",
    [orderId, kind, amount],
  );
const startPrinting = (orderId: number) =>
  db.query("update orders set stage='printing' where id=$1", [orderId]);

test("printing is locked until quote, down payment and design are all cleared", async () => {
  const orderId = await newOrder("pending");
  await expect(startPrinting(orderId)).rejects.toThrow("PRINT_LOCKED");
  await addQuote(orderId);
  await addPayment(orderId, 499.99);
  await db.query("update orders set design='approved' where id=$1", [orderId]);
  await expect(startPrinting(orderId)).rejects.toThrow("PRINT_LOCKED");
  await addPayment(orderId, 0.01);
  await db.query("update orders set design='pending' where id=$1", [orderId]);
  await expect(startPrinting(orderId)).rejects.toThrow("PRINT_LOCKED");
  await db.query("update orders set design='approved' where id=$1", [orderId]);
  await startPrinting(orderId);
});
test("the lock cannot be skipped by jumping to a later stage", async () => {
  const orderId = await newOrder();
  await expect(
    db.query("update orders set stage='delivered' where id=$1", [orderId]),
  ).rejects.toThrow("PRINT_LOCKED");
});
test("a refund lowers the total and locks printing again", async () => {
  const orderId = await newOrder();
  await addQuote(orderId);
  await addPayment(orderId, 500);
  await addPayment(orderId, -100, "Refund");
  const summary = await queryFirstRow(
    "select paid, balance, can_print from order_summary where id=$1",
    [orderId],
  );
  expect([Number(summary.paid), Number(summary.balance), summary.can_print]).toEqual([
    400,
    600,
    false,
  ]);
  await expect(addPayment(orderId, 100, "Refund")).rejects.toThrow();
});
test("quote history cannot be edited or deleted, and only one is approved", async () => {
  const orderId = await newOrder();
  await addQuote(orderId);
  await expect(db.query("update quotes set amount=1 where order_id=$1", [orderId])).rejects.toThrow(
    "QUOTE_HISTORY_LOCKED",
  );
  await expect(db.query("delete from quotes where order_id=$1", [orderId])).rejects.toThrow(
    "QUOTE_HISTORY_LOCKED",
  );
  await expect(addQuote(orderId, 2)).rejects.toThrow();
});
test("every table is closed to Supabase's public API", async () => {
  const result = await db.query(
    "select relname from pg_class where relkind='r' and relnamespace='public'::regnamespace and not relrowsecurity",
  );
  expect(result.rows).toEqual([]);
});
// skipped when the private customer records are not on this computer
test.skipIf(!existsSync("private/import-sheet.sql"))(
  "spreadsheet orders import with correct money",
  async () => {
    const fresh = await PGlite.create();
    await fresh.exec(readSqlFile("supabase/migrations/0001_init.sql"));
    await fresh.exec(readSqlFile("supabase/migrations/0002_seed.sql"));
    await fresh.exec(readSqlFile("private/import-sheet.sql"));
    const importedOrders = (
      await fresh.query<any>("select code, balance, amount, stage from order_summary order by id")
    ).rows;
    expect(importedOrders.map((order) => [order.code, Number(order.balance), order.stage])).toEqual(
      [
        ["NTH-001", 0, "delivered"],
        ["NTH-002", 0, "delivered"],
        ["NTH-003", 0, "delivered"],
      ],
    );
    expect(importedOrders.reduce((total, order) => total + Number(order.amount), 0)).toBe(5837);
  },
  60000,
);
