import mysql from "mysql2/promise";

async function main() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const connection = await mysql.createConnection(url);
  const [tables] = await connection.query("SHOW TABLES");
  console.log(JSON.stringify(tables, null, 2));
  await connection.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
