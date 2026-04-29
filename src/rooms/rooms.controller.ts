import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../common/guards/auth.guard";
import { RoomsService } from "./rooms.service";
import { CreateRoomDto } from "./dto/create-room.dto";
import { CurrentUser } from "../common/decorators/user.decorator";
import { SessionUser } from "../redis/redis.service";

@UseGuards(AuthGuard)
@Controller("rooms")
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get()
  async getRooms() {
    return this.roomsService.listRooms();
  }

  @Post()
  async createRoom(
    @Body() body: CreateRoomDto,
    @CurrentUser() user: SessionUser,
  ) {
    return this.roomsService.createRoom(body.name.trim(), user);
  }

  @Get(":id")
  async getRoom(@Param("id") id: string) {
    return this.roomsService.getRoom(id);
  }

  @Delete(":id")
  async deleteRoom(@Param("id") id: string, @CurrentUser() user: SessionUser) {
    return this.roomsService.deleteRoom(id, user);
  }
}
