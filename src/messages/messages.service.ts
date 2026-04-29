import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";
import { messages, rooms, users } from "../database/schema";
import { eq, lt, desc, and } from "drizzle-orm";
import { randomBytes } from "crypto";

@Injectable()
export class MessagesService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly redisService: RedisService,
  ) { }

  private generateMessageId() {
    return `msg_${randomBytes(6).toString("hex")}`;
  }

  async getRoomMessages(roomId: string, limit = 50, before?: string) {
    const room = await this.databaseService.db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId))
      .limit(1);
    if (room.length === 0) {
      throw new NotFoundException({
        error: {
          code: "ROOM_NOT_FOUND",
          message: `Room with id ${roomId} does not exist`,
        },
      });
    }

    const baseQuery = this.databaseService.db
      .select({
        id: messages.id,
        roomId: messages.roomId,
        username: users.username,
        content: messages.content,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .leftJoin(users, eq(users.id, messages.userId));

    const conditions = [eq(messages.roomId, roomId)];
    if (before) {
      const cursor = await this.databaseService.db
        .select()
        .from(messages)
        .where(eq(messages.id, before))
        .limit(1);
      if (cursor.length === 0) {
        throw new NotFoundException({
          error: {
            code: "MESSAGE_NOT_FOUND",
            message: `Message with id ${before} does not exist`,
          },
        });
      }
      conditions.push(lt(messages.createdAt, cursor[0].createdAt));
    }

    const query = baseQuery.where(and(...conditions));
    const rows = await query.orderBy(desc(messages.createdAt)).limit(limit + 1);
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const nextCursor = hasMore ? items[items.length - 1].id : null;

    return {
      messages: items.map((item: any) => ({
        id: item.id,
        roomId: item.roomId,
        username: item.username,
        content: item.content,
        createdAt: item.createdAt.toISOString(),
      })),
      hasMore,
      nextCursor,
    };
  }

  async postMessage(
    roomId: string,
    content: string,
    user: { id: string; username: string },
  ) {
    const room = await this.databaseService.db
      .select()
      .from(rooms)
      .where(eq(rooms.id, roomId))
      .limit(1);
    if (room.length === 0) {
      throw new NotFoundException({
        error: {
          code: "ROOM_NOT_FOUND",
          message: `Room with id ${roomId} does not exist`,
        },
      });
    }

    console.log(content)
    console.log(roomId)
    console.log(user)

    const trimmedContent = content.trim();
    if (trimmedContent.length === 0 || trimmedContent.length > 1000) {
      throw new UnprocessableEntityException({
        error: {
          code:
            trimmedContent.length === 0
              ? "VALIDATION_ERROR"
              : "MESSAGE_TOO_LONG",
          message:
            trimmedContent.length === 0
              ? "Message content must not be empty"
              : "Message content must not exceed 1000 characters",
        },
      });
    }

    const messageId = this.generateMessageId();
    const createdAt = new Date();
    await this.databaseService.db.insert(messages).values({
      id: messageId,
      roomId,
      userId: user.id,
      content: trimmedContent,
      createdAt,
    });

    const payload = {
      id: messageId,
      roomId,
      username: user.username,
      content: trimmedContent,
      createdAt: createdAt.toISOString(),
    };

    await this.redisService.publish("message:new", payload);
    return payload;
  }
}
