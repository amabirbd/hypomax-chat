import { Pool } from "pg";
import { config } from "dotenv";

config();

async function migrate() {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/chat";

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    console.log("Creating tables...");

    // Create users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(32) PRIMARY KEY,
        username VARCHAR(24) NOT NULL UNIQUE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
    console.log("✓ users table created");

    // Create rooms table
    await client.query(`
      CREATE TABLE IF NOT EXISTS rooms (
        id VARCHAR(32) PRIMARY KEY,
        name VARCHAR(32) NOT NULL UNIQUE,
        created_by VARCHAR(32) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
    console.log("✓ rooms table created");

    // Create messages table
    await client.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id VARCHAR(32) PRIMARY KEY,
        room_id VARCHAR(32) NOT NULL,
        user_id VARCHAR(32) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
    console.log("✓ messages table created");

    console.log("\n✅ Migration completed successfully!");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("❌ Migration failed:", errorMessage);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
