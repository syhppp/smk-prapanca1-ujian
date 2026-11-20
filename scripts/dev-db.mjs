// Local Postgres for development when Docker is not installed (PGlite, data in ./.devdb).
// shortcut: PGlite queues queries from all connections on one engine (dev only); use docker-compose or Neon for load tests.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const db = await PGlite.create("./.devdb");
const server = new PGLiteSocketServer({ db, port: 5432, host: "127.0.0.1", maxConnections: 10 });
await server.start();
console.log("Postgres (PGlite) jalan di postgresql://postgres@127.0.0.1:5432/postgres (Ctrl+C untuk berhenti)");
const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
