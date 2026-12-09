import { config, env } from "./env";
import { createApp } from "./app";
import { createDb } from "./db/client";

async function main() {
  const { db, pool } = createDb(env.databaseUrl);
  const app = createApp({ db, config });

  const server = app.listen(env.port, () => {
    console.log(`OOO API listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
