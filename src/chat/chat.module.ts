import { Module } from "@nestjs/common";
import { ChatGateway } from "./chat.gateway";
import { RedisModule } from "../redis/redis.module";
import { RoomsModule } from "../rooms/rooms.module";
import { MessagesModule } from "../messages/messages.module";

@Module({
  imports: [RedisModule, RoomsModule, MessagesModule],
  providers: [ChatGateway],
})
export class ChatModule {}
