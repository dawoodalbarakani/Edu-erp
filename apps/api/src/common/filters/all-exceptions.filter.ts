import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { correlationId?: string }>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    // Keep expected 4xx responses quiet; unexpected server errors need a trace so
    // production failures can be diagnosed without exposing details to clients.
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const error = exception instanceof Error ? exception : new Error(String(exception));
      this.logger.error(
        JSON.stringify({
          event: 'http_unhandled_exception',
          correlationId: request.correlationId || 'unknown',
          method: request.method,
          path: request.path,
          status,
          errorName: error.name,
          errorMessage: error.message,
          stack: error.stack,
        }),
      );
    }

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'An unexpected server error occurred.';

    response.status(status).json({
      success: false,
      error: {
        code: exception instanceof HttpException ? exception.name : 'INTERNAL_SERVER_ERROR',
        message,
      },
      correlationId: request.correlationId || 'unknown',
      timestamp: new Date().toISOString(),
    });
  }
}
