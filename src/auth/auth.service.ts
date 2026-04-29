import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { RedisService, SessionUser } from "../redis/redis.service";
import { users } from "../database/schema";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";

@Injectable()
export class AuthService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly redisService: RedisService,
  ) { }

  private generateUserId() {
    return `usr_${randomBytes(6).toString("hex")}`;
  }

  async login(username: string) {
    try {
      console.log(`[login] Looking up user: ${username}`);
      const startTime = Date.now();

      // Add timeout to prevent hanging
      const queryPromise = this.databaseService.db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Database query timeout after 5s")),
          5000,
        ),
      );

      const existingUser = await Promise.race<typeof queryPromise extends Promise<infer T> ? Promise<T> : never>([
        queryPromise,
        timeoutPromise as Promise<never>,
      ]);

      const queryTime = Date.now() - startTime;
      console.log(
        `[login] Query completed in ${queryTime}ms, result:`,
        existingUser,
      );

      let user: SessionUser;
      if (existingUser.length > 0) {
        user = {
          id: existingUser[0].id,
          username: existingUser[0].username,
          createdAt: existingUser[0].createdAt.toISOString(),
        };
        console.log(`[login] Found existing user:`, user);
      } else {
        const createdAt = new Date().toISOString();
        const id = this.generateUserId();
        console.log(`[login] Creating new user with id: ${id}`);
        await this.databaseService.db
          .insert(users)
          .values({ id, username, createdAt: new Date(createdAt) });
        user = { id, username, createdAt };
        console.log(`[login] New user created:`, user);
      }

      console.log(`[login] Creating session for user:`, user);
      const sessionToken = await this.redisService.createSession(user);
      console.log(`[login] Session created:`, sessionToken);
      return {
        sessionToken,
        user,
      };
    } catch (error) {
      if (error instanceof Error) {
        console.error(`[login] Error:`, error.message);
      } else {
        console.error(`[login] Error:`, error);
      }
      throw error;
    }
  }
}
