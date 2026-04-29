import { IsNotEmpty, IsString, Length, Matches } from "class-validator";

export class CreateRoomDto {
  @IsString()
  @IsNotEmpty()
  @Length(3, 32)
  @Matches(/^[a-zA-Z0-9-]+$/, {
    message: "name must be alphanumeric or hyphen",
  })
  name!: string;
}
