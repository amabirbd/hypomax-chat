import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { config } from "dotenv";

config();

@Injectable()
export class DatabaseService implements OnModuleInit {
  private readonly pool: Pool;
  public readonly db;
  private readonly logger = new Logger(DatabaseService.name);

  constructor() {
    const connectionString =
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/chat";
    this.logger.log(`Connecting to database: ${connectionString}`);
    this.pool = new Pool({ connectionString });
    this.db = drizzle(this.pool);
  }

  async onModuleInit() {
    try {
      const client = await this.pool.connect();
      this.logger.log("Database connection successful");
      client.release();
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Database connection failed: ${error.message}`);
      } else {
        this.logger.error(`Database connection failed:`, error);
      }
      throw error;
    }
  }
}
