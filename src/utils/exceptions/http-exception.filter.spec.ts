import { BadRequestException, type ArgumentsHost } from '@nestjs/common';
import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpExceptionFilter } from './http-exception.filter.js';
import type { WinstonLoggerService } from '../../logger/winston-logger.service.js';

function createHost(response: Response): ArgumentsHost {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ url: '/api/v1/health' }) as Request,
      getResponse: () => response,
    }),
  } as ArgumentsHost;
}

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let response: Response;
  let send: ReturnType<typeof vi.fn>;
  let status: ReturnType<typeof vi.fn>;
  let logError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    send = vi.fn();
    status = vi.fn().mockReturnThis();
    logError = vi.fn();
    response = {
      status,
      send,
    } as unknown as Response;
    filter = new HttpExceptionFilter({
      error: logError,
    } as unknown as WinstonLoggerService);
  });

  it('returns a generic unknown-error response without stacks or secret details', () => {
    filter.catch(
      new Error('database password is secret'),
      createHost(response),
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith({
      status: false,
      statusCode: 500,
      path: '/api/v1/health',
      message: {
        status: 500,
        errors: { message: 'Internal server error' },
      },
    });
    expect(JSON.stringify(send.mock.calls[0][0])).not.toContain('secret');
    expect(JSON.stringify(send.mock.calls[0][0])).not.toContain('stack');
    expect(logError).toHaveBeenCalledOnce();
    const loggedData = logError.mock.calls[0][1] as {
      exception: Record<string, unknown>;
    };
    expect(loggedData.exception).toEqual({
      name: 'Error',
      message: 'database password is secret',
      stack: expect.any(String),
    });
  });

  it('preserves known HTTP errors without appending a stack trace', () => {
    filter.catch(
      new BadRequestException('Invalid input'),
      createHost(response),
    );

    expect(status).toHaveBeenCalledWith(400);
    const body = send.mock.calls[0][0] as Record<string, unknown>;
    expect(body).not.toHaveProperty('stack');
    expect(body).toMatchObject({ statusCode: 400, path: '/api/v1/health' });
  });

  it('returns a client error for multipart requests with a missing boundary', () => {
    filter.catch(
      new Error('Multipart: Boundary not found'),
      createHost(response),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith({
      status: false,
      statusCode: 400,
      path: '/api/v1/health',
      message: {
        status: 400,
        errors: {
          file: 'Invalid multipart request; let the client set the Content-Type boundary.',
        },
      },
    });
  });

  it('returns payload too large for Multer file size errors', () => {
    const exception = Object.assign(new Error('File too large'), {
      name: 'MulterError',
      code: 'LIMIT_FILE_SIZE',
    });

    filter.catch(exception, createHost(response));

    expect(status).toHaveBeenCalledWith(413);
    expect(send).toHaveBeenCalledWith({
      status: false,
      statusCode: 413,
      path: '/api/v1/health',
      message: {
        status: 413,
        errors: { file: 'Uploaded file exceeds the maximum allowed size.' },
      },
    });
  });
});
