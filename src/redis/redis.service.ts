import { Injectable, OnModuleInit } from "@nestjs/common";
import { createClient, RedisClientType } from "redis";
import { randomBytes } from "crypto";

export interface SessionUser {
  id: string;
  username: string;
  createdAt: string;
}

@Injectable()
export class RedisService implements OnModuleInit {
  private client!: RedisClientType;
  private subscriber!: RedisClientType;

  async onModuleInit() {
    const url = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
    this.client = createClient({ url });
    this.subscriber = this.client.duplicate();
    await this.client.connect();
    await this.subscriber.connect();
  }

  private buildSessionKey(token: string) {
    return `session:${token}`;
  }

  async createSession(user: SessionUser) {
    const sessionToken = `sess_${randomBytes(18).toString("hex")}`;
    const key = this.buildSessionKey(sessionToken);
    await this.client.hSet(key, {
      userId: user.id,
      username: user.username,
      createdAt: user.createdAt,
    });
    await this.client.expire(key, 24 * 60 * 60);
    return sessionToken;
  }

  async getSessionUser(token: string): Promise<SessionUser | null> {
    const key = this.buildSessionKey(token);
    const result = await this.client.hGetAll(key);
    if (!result || Object.keys(result).length === 0) {
      return null;
    }
    return {
      id: result.userId,
      username: result.username,
      createdAt: result.createdAt,
    };
  }

  async deleteSession(token: string) {
    await this.client.del(this.buildSessionKey(token));
  }

  private buildSocketKey(socketId: string) {
    return `socket:${socketId}`;
  }

  private buildRoomMembersSet(roomId: string) {
    return `room:${roomId}:active_users`;
  }

  private buildRoomMemberCountHash(roomId: string) {
    return `room:${roomId}:user_counts`;
  }

  async addRoomConnection(roomId: string, username: string, socketId: string) {
    const socketKey = this.buildSocketKey(socketId);
    await this.client.hSet(socketKey, { roomId, username });
    await this.client.expire(socketKey, 24 * 60 * 60);
    await this.client.hIncrBy(
      this.buildRoomMemberCountHash(roomId),
      username,
      1,
    );
    await this.client.sAdd(this.buildRoomMembersSet(roomId), username);
  }

  async removeRoomConnection(socketId: string) {
    const socketKey = this.buildSocketKey(socketId);
    const meta = await this.client.hGetAll(socketKey);
    if (!meta || !meta.roomId || !meta.username) {
      return null;
    }
    const roomId = meta.roomId;
    const username = meta.username;
    const countHash = this.buildRoomMemberCountHash(roomId);
    const currentCount = Number(
      await this.client.hIncrBy(countHash, username, -1),
    );
    if (currentCount <= 0) {
      await this.client.hDel(countHash, username);
      await this.client.sRem(this.buildRoomMembersSet(roomId), username);
    }
    await this.client.del(socketKey);
    return { roomId, username };
  }

  async getRoomActiveUsers(roomId: string) {
    return await this.client.sMembers(this.buildRoomMembersSet(roomId));
  }

  async cleanupRoom(roomId: string) {
    await this.client.del(this.buildRoomMembersSet(roomId));
    await this.client.del(this.buildRoomMemberCountHash(roomId));
  }

  async publish(channel: string, payload: any) {
    await this.client.publish(channel, JSON.stringify(payload));
  }

  async subscribe(channel: string, callback: (message: string) => void) {
    await this.subscriber.subscribe(channel, (message) => {
      callback(message);
    });
  }
}
