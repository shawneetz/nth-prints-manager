/**
 * small Postgres database that runs inside Node
 * for trying the app without a Supabase account
 */

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { mkdirSync } from "node:fs";

mkdirSync(".data", { recursive: true });
const database = await PGlite.create(process.env.LOCAL_DB_DIR ?? ".data/pg");
const server = new PGLiteSocketServer({
  db: database,
  port: 54329,
  host: "127.0.0.1",
  maxConnections: 10,
});
await server.start();
console.log("Local database ready on 127.0.0.1:54329");
for (const signalName of ["SIGINT", "SIGTERM"])
  process.on(signalName, async () => {
    await server.stop();
    await database.close();
    process.exit(0);
  });
