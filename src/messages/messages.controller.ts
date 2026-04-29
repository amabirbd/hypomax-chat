import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../common/guards/auth.guard";
import { MessagesService } from "./messages.service";
import { CreateMessageDto } from "./dto/create-message.dto";
import { MessageQueryDto } from "./dto/message-query.dto";
import { CurrentUser } from "../common/decorators/user.decorator";
import { SessionUser } from "../redis/redis.service";

@UseGuards(AuthGuard)
@Controller("rooms/:id/messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get()
  async getMessages(
    @Param("id") roomId: string,
    @Query() query: MessageQueryDto,
  ) {
    return this.messagesService.getRoomMessages(
      roomId,
      query.limit ?? 50,
      query.before,
    );
  }

  @Post()
  async postMessage(
    @Param("id") roomId: string,
    @Body() body: CreateMessageDto,
    @CurrentUser() user: SessionUser,
  ) {
    console.log(roomId, body, user)
    return this.messagesService.postMessage(roomId, body.content, user);
  }
}
