/**
 * database connection shared by all server code
 */

import "server-only";
import postgres from "postgres";

/**
 * opens the connection pool with the settings Supabase needs
 */
const createConnection = () =>
  postgres(process.env.DATABASE_URL!, {
    // the local trial database can only handle one connection
    max: process.env.DATABASE_URL!.includes("127.0.0.1:54329") ? 1 : 5,
    prepare: false, // not supported by the Supabase transaction pooler
    idle_timeout: 60,
    types: {
      // reads dates as YYYY-MM-DD text and money as numbers
      date: {
        to: 1082,
        from: [1082],
        serialize: (value: string) => value,
        parse: (value: string) => value,
      },
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (value: number) => String(value),
        parse: Number,
      },
    },
  });

/**
 * reuses one pool when next.js reloads code during development
 */
const sharedState = globalThis as unknown as { nthSql?: ReturnType<typeof createConnection> };
export const sql = (sharedState.nthSql ??= createConnection());
