import "dotenv/config";
import path from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./client";
import { env } from "../env";

async function main() {
  const { db, pool } = createDb(env.databaseUrl);
  await migrate(db, { migrationsFolder: path.join(__dirname, "../../drizzle") });
  console.log("Migrations applied.");
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
