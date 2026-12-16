import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { EntityNotFoundError } from 'typeorm';
import { APIError } from 'better-auth/api';
import type { Request, Response } from 'express';
import { WinstonLoggerService } from '../../logger/winston-logger.service.js';

type ExceptionHandler = (exception: unknown, host: ArgumentsHost) => void;

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly loggerService: WinstonLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    this.handleException(exception, host);
  }

  exceptionHandlers: Record<string, ExceptionHandler> = {
    EntityNotFoundError: (exception, host) =>
      this.handleEntityNotFoundError(exception as EntityNotFoundError, host),
    HttpException: (exception, host) =>
      this.handleHttpException(exception as HttpException, host),
    ForbiddenException: (exception, host) =>
      this.handleForbiddenException(exception as ForbiddenException, host),
    UnauthorizedException: (exception, host) =>
      this.handleUnauthorizedException(
        exception as UnauthorizedException,
        host,
      ),
    // Better Auth throws APIError from its own endpoints (sign-in,
    // organization management, etc.). Normalize those to the project format
    // instead of Better Auth's { message, code } body.
    APIError: (exception, host) =>
      this.handleBetterAuthApiError(exception as APIError, host),
  };

  handleException(exception: unknown, host: ArgumentsHost): void {
    if (this.handleMultipartUploadError(exception, host)) {
      return;
    }

    const exceptionName =
      exception instanceof Error
        ? exception.constructor.name
        : typeof exception;
    const handler = this.exceptionHandlers[exceptionName];

    if (!handler) {
      // Standard Nest exceptions (BadRequestException, NotFoundException,
      // etc.) have their own constructor names but must keep their HTTP
      // status instead of falling through to a 500 response.
      if (exception instanceof HttpException) {
        this.handleHttpException(exception, host);
        return;
      }

      this.handleUnknownException(exception, host);
      return;
    }

    handler(exception, host);
  }

  private handleMultipartUploadError(
    exception: unknown,
    host: ArgumentsHost,
  ): boolean {
    if (!(exception instanceof Error)) {
      return false;
    }

    const code =
      'code' in exception && typeof exception.code === 'string'
        ? exception.code
        : undefined;
    const isMulterError = exception.name === 'MulterError';
    const hasMissingBoundary =
      exception.message === 'Multipart: Boundary not found';

    if (!isMulterError && !hasMissingBoundary) {
      return false;
    }

    const status =
      code === 'LIMIT_FILE_SIZE'
        ? HttpStatus.PAYLOAD_TOO_LARGE
        : HttpStatus.BAD_REQUEST;
    const message =
      status === HttpStatus.PAYLOAD_TOO_LARGE
        ? 'Uploaded file exceeds the maximum allowed size.'
        : hasMissingBoundary
          ? 'Invalid multipart request; let the client set the Content-Type boundary.'
          : 'Invalid multipart upload request.';
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status,
        errors: { file: message },
      },
    });

    return true;
  }

  handleHttpException(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();

    const originalResponse = exception.getResponse();
    let message: unknown = originalResponse;

    if (
      status === 422 &&
      typeof originalResponse === 'object' &&
      originalResponse !== null &&
      'errors' in originalResponse
    ) {
      const errors = (originalResponse as { errors: Record<string, unknown> })
        .errors;

      const mappedErrors = Object.entries(errors).reduce<
        Record<string, string>
      >((accumulator, [field, value]) => {
        if (typeof value === 'string') {
          accumulator[field] = value
            .split(',')
            .map((msg) => msg.trim())
            .join(', ');
        }

        return accumulator;
      }, {});

      message = {
        status: 422,
        errors: mappedErrors,
      };
    }

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message,
    });
  }

  private handleEntityNotFoundError(
    exception: EntityNotFoundError,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = HttpStatus.PRECONDITION_FAILED;

    this.logError(request, 'EntityNotFoundError', exception);

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status: HttpStatus.PRECONDITION_FAILED,
        errors: {
          entity: exception.message,
        },
      },
    });
  }

  private handleUnauthorizedException(
    exception: UnauthorizedException,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = HttpStatus.UNAUTHORIZED;

    this.logError(request, 'UnauthorizedException', exception);

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status: HttpStatus.UNAUTHORIZED,
        errors: {
          entity: exception.message,
        },
      },
    });
  }

  private handleForbiddenException(
    exception: ForbiddenException,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();

    this.logError(request, 'ForbiddenException', exception);

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status: HttpStatus.FORBIDDEN,
        errors: {
          auth: exception.message,
        },
      },
    });
  }

  private handleBetterAuthApiError(
    exception: APIError,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = exception.statusCode;

    const body: unknown = exception.body;
    const bodyMessage =
      body !== null &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : exception.message;
    const code =
      body !== null &&
      typeof body === 'object' &&
      'code' in body &&
      typeof body.code === 'string'
        ? body.code
        : undefined;

    this.logError(request, 'BetterAuthAPIError', exception);

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status,
        errors: {
          auth: bodyMessage,
          ...(code ? { code } : {}),
        },
      },
    });
  }

  private handleUnknownException(
    exception: unknown,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status = HttpStatus.INTERNAL_SERVER_ERROR;

    this.logError(request, 'UnknownException', exception);

    void response.status(status).send({
      status: false,
      statusCode: status,
      path: request.url,
      message: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        errors: {
          message: 'Internal server error',
        },
      },
    });
  }

  private logError(
    request: Request,
    exceptionType: string,
    exception: unknown,
  ): void {
    const loggedException =
      exception instanceof Error
        ? {
            name: exception.name,
            message: exception.message,
            stack: exception.stack,
          }
        : exception;

    this.loggerService.error(request.url, {
      description: request.url,
      class: exceptionType,
      function: 'exception',
      exception: loggedException,
    });
  }
}
