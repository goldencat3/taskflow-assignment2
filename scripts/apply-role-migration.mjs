import fs from "node:fs/promises";
import mysql from "mysql2/promise";

async function main() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }

  const sql = await fs.readFile(new URL("../drizzle/0002_giant_bloodscream.sql", import.meta.url), "utf8");
  const statements = sql
    .split(/;\s*/)
    .map(statement => statement.trim())
    .filter(Boolean);

  const connection = await mysql.createConnection(url);
  try {
    for (const statement of statements) {
      await connection.query(statement);
    }
    console.log(`Applied ${statements.length} statement(s).`);
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
