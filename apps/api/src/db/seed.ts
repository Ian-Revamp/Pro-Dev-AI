import "dotenv/config";
import { createDb } from "./client";
import { seedDatabase, DEMO_EMAIL, DEMO_PASSWORD } from "./seed-data";
import { env } from "../env";

async function main() {
  const { db, pool } = createDb(env.databaseUrl);
  const contractor = await seedDatabase(db);
  console.log(`Seeded ${contractor.name}.`);
  console.log(`Login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
