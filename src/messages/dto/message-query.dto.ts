import { IsInt, IsOptional, Min, Max, IsString } from "class-validator";
import { Type } from "class-transformer";

export class MessageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  before?: string;
}
