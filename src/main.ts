import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.enableCors();
  // Create Redis clients and attach Redis adapter to the underlying Socket.IO server
  const url = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
  const pubClient = createClient({ url });
  const subClient = pubClient.duplicate();
  await pubClient.connect();
  await subClient.connect();

  class RedisIoAdapter extends IoAdapter {
    constructor(app: any) {
      super(app);
    }
    createIOServer(port: number, options?: any) {
      const server = super.createIOServer(port, options);
      // attach the redis adapter to the underlying socket.io server
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (server as any).adapter(
        createAdapter(pubClient as any, subClient as any),
      );
      return server;
    }
  }

  app.useWebSocketAdapter(new RedisIoAdapter(app));
  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000);
  console.log(`Application is running on: ${await app.getUrl()}`);
}

bootstrap();
