import { IsNotEmpty, IsString, Length, Matches } from "class-validator";

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 24)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: "username must be alphanumeric or underscore",
  })
  username!: string;
}
