import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";
import { messages, rooms } from "../database/schema";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";

@Injectable()
export class RoomsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly redisService: RedisService,
  ) {}

  private generateRoomId() {
    return `room_${randomBytes(6).toString("hex")}`;
  }

  private formatRoom(room: any) {
    return {
      id: room.id,
      name: room.name,
      createdBy: room.createdByUsername ?? room.createdBy,
      createdAt: room.createdAt.toISOString(),
    };
  }

  async listRooms() {
    const rows = await this.databaseService.db
      .select({
        id: rooms.id,
        name: rooms.name,
        createdBy: rooms.createdBy,
        createdAt: rooms.createdAt,
      })
      .from(rooms);

    const roomsWithUsers = await Promise.all(
      rows.map(async (room: any) => ({
        ...this.formatRoom(room),
        activeUsers: (await this.redisService.getRoomActiveUsers(room.id))
          .length,
      })),
    );

    return { rooms: roomsWithUsers };
  }

  async createRoom(name: string, user: { id: string; username: string }) {
    const existingRoom = await this.databaseService.db
      .select()
      .from(rooms)
      .where(eq(rooms.name, name))
      .limit(1);
    if (existingRoom.length > 0) {
      throw new ConflictException({
        error: {
          code: "ROOM_NAME_TAKEN",
          message: "A room with this name already exists",
        },
      });
    }

    const roomId = this.generateRoomId();
    const result = await this.databaseService.db
      .insert(rooms)
      .values({
        id: roomId,
        name,
        createdBy: user.username,
        createdAt: new Date(),
      })
      .returning();

    return {
      id: result[0].id,
      name: result[0].name,
      createdBy: result[0].createdBy,
      createdAt: result[0].createdAt.toISOString(),
    };
  }

  async getRoom(id: string) {
    const room = await this.databaseService.db
      .select()
      .from(rooms)
      .where(eq(rooms.id, id))
      .limit(1);
    if (room.length === 0) {
      throw new NotFoundException({
        error: {
          code: "ROOM_NOT_FOUND",
          message: `Room with id ${id} does not exist`,
        },
      });
    }
    const selected = room[0];
    return {
      id: selected.id,
      name: selected.name,
      createdBy: selected.createdBy,
      activeUsers: (await this.redisService.getRoomActiveUsers(selected.id))
        .length,
      createdAt: selected.createdAt.toISOString(),
    };
  }

  async deleteRoom(id: string, user: { id: string; username: string }) {
    const room = await this.databaseService.db
      .select()
      .from(rooms)
      .where(eq(rooms.id, id))
      .limit(1);
    if (room.length === 0) {
      throw new NotFoundException({
        error: {
          code: "ROOM_NOT_FOUND",
          message: `Room with id ${id} does not exist`,
        },
      });
    }
    const target = room[0];
    if (target.createdBy !== user.username) {
      throw new ForbiddenException({
        error: {
          code: "FORBIDDEN",
          message: "Only the room creator can delete this room",
        },
      });
    }

    await this.redisService.publish("room:deleted", { roomId: id });
    await this.redisService.cleanupRoom(id);
    await this.databaseService.db
      .delete(messages)
      .where(eq(messages.roomId, id));
    await this.databaseService.db.delete(rooms).where(eq(rooms.id, id));

    return {
      deleted: true,
    };
  }
}
