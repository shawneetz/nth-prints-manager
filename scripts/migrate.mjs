/**
 * runs each file in supabase/migrations once, in order
 * add a .sql path to run one extra file
 */

import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { readdirSync, readFileSync } from "node:fs";

if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is missing. Copy .env.example to .env.local first.");
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql`create table if not exists app_migrations (name text primary key, applied_at timestamptz default now())`;
  await sql`alter table app_migrations enable row level security`;
  const appliedNames = new Set((await sql`select name from app_migrations`).map((row) => row.name));
  for (const fileName of readdirSync("supabase/migrations")
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort()) {
    if (appliedNames.has(fileName)) continue;
    await sql.begin(async (transaction) => {
      await transaction.unsafe(readFileSync(`supabase/migrations/${fileName}`, "utf8"));
      await transaction`insert into app_migrations (name) values (${fileName})`;
    });
    console.log("applied", fileName);
  }
  if (process.env.SUPABASE_URL) {
    // private storage for product photos and client files
    const { storage } = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
    const { error } = await storage.createBucket("nth-prints", { public: false });
    if (error && !/exist/i.test(error.message)) throw error;
  }
  if (process.argv[2]) {
    await sql.unsafe(readFileSync(process.argv[2], "utf8"));
    console.log("ran", process.argv[2]);
  }
} finally {
  await sql.end();
}
