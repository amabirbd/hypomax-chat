import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { RedisService } from "../../redis/redis.service";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers["authorization"];
    if (!authHeader || typeof authHeader !== "string") {
      throw new UnauthorizedException({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or expired session token",
        },
      });
    }

    const match = authHeader.match(/^Bearer (.+)$/);
    if (!match) {
      throw new UnauthorizedException({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or expired session token",
        },
      });
    }

    const sessionToken = match[1];
    const user = await this.redisService.getSessionUser(sessionToken);
    if (!user) {
      throw new UnauthorizedException({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or expired session token",
        },
      });
    }

    request.user = user;
    return true;
  }
}
