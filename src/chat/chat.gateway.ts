import { OnModuleInit } from "@nestjs/common";
import {
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  SubscribeMessage,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { RedisService, SessionUser } from "../redis/redis.service";
import { RoomsService } from "../rooms/rooms.service";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

@WebSocketGateway({
  namespace: "/chat",
  cors: { origin: "*" },
})
export class ChatGateway implements OnModuleInit {
  @WebSocketServer()
  server!: Server;

  private activeRoomKey = "room:";

  constructor(
    private readonly redisService: RedisService,
    private readonly roomsService: RoomsService,
  ) {}

  async onModuleInit() {
    await this.redisService.subscribe("message:new", (message) =>
      this.handlePublishedMessage(message),
    );
    await this.redisService.subscribe("room:deleted", (message) =>
      this.handlePublishedRoomDeleted(message),
    );
  }

  private async handlePublishedMessage(message: string) {
    const payload = JSON.parse(message);
    const roomId = payload.roomId;
    this.server.to(roomId).emit("message:new", {
      id: payload.id,
      username: payload.username,
      content: payload.content,
      createdAt: payload.createdAt,
    });
  }

  private async handlePublishedRoomDeleted(message: string) {
    const payload = JSON.parse(message);
    this.server
      .to(payload.roomId)
      .emit("room:deleted", { roomId: payload.roomId });
  }

  async handleConnection(client: Socket) {
    const tokenValue = client.handshake.query?.token;
    const roomIdValue = client.handshake.query?.roomId;
    const token = Array.isArray(tokenValue) ? tokenValue[0] : tokenValue;
    const roomId = Array.isArray(roomIdValue) ? roomIdValue[0] : roomIdValue;

    if (!token || typeof token !== "string") {
      client.emit("error", {
        code: "UNAUTHORIZED",
        message: "Missing or expired session token",
      });
      client.disconnect(true);
      return;
    }

    const user = await this.redisService.getSessionUser(token);
    if (!user) {
      client.emit("error", {
        code: "UNAUTHORIZED",
        message: "Missing or expired session token",
      });
      client.disconnect(true);
      return;
    }

    if (!roomId || typeof roomId !== "string") {
      client.emit("error", {
        code: "ROOM_NOT_FOUND",
        message: "Room not found",
      });
      client.disconnect(true);
      return;
    }

    try {
      await this.roomsService.getRoom(roomId);
    } catch {
      client.emit("error", {
        code: "ROOM_NOT_FOUND",
        message: `Room with id ${roomId} does not exist`,
      });
      client.disconnect(true);
      return;
    }

    await this.redisService.addRoomConnection(roomId, user.username, client.id);
    await client.join(roomId);

    const activeUsers = await this.redisService.getRoomActiveUsers(roomId);
    client.emit("room:joined", { activeUsers });
    client.to(roomId).emit("room:user_joined", {
      username: user.username,
      activeUsers,
    });
  }

  async handleDisconnect(client: Socket) {
    const deleted = await this.redisService.removeRoomConnection(client.id);
    if (!deleted) {
      return;
    }
    const activeUsers = await this.redisService.getRoomActiveUsers(
      deleted.roomId,
    );
    client.to(deleted.roomId).emit("room:user_left", {
      username: deleted.username,
      activeUsers,
    });
  }

  @SubscribeMessage("room:leave")
  async handleRoomLeave(@ConnectedSocket() client: Socket) {
    const deleted = await this.redisService.removeRoomConnection(client.id);
    if (deleted) {
      const activeUsers = await this.redisService.getRoomActiveUsers(
        deleted.roomId,
      );
      client.to(deleted.roomId).emit("room:user_left", {
        username: deleted.username,
        activeUsers,
      });
      client.leave(deleted.roomId);
    }
    client.disconnect(true);
  }
}
