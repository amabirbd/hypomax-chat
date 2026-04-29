import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Request, Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const responseBody = exception.getResponse();
      if (typeof responseBody === "object" && responseBody !== null) {
        const body: any = responseBody;
        if ("error" in body && body.error?.code && body.error?.message) {
          error = body.error;
        } else if ("message" in body) {
          const message = Array.isArray(body.message)
            ? body.message.join(", ")
            : body.message;
          const code = body.code ??
            (status === 400 ? "VALIDATION_ERROR" : "BAD_REQUEST");
          error = {
            code,
            message,
          };
        } else {
          error = {
            code: body.code ?? "BAD_REQUEST",
            message: "Request failed validation",
          };
        }
      }
    }

    response.status(status).json({
      success: false,
      error,
    });
  }
}
