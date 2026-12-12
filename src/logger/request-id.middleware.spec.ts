import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { RequestIdMiddleware } from './request-id.middleware.js';

describe('RequestIdMiddleware', () => {
  it('adds matching request IDs to the request and response', () => {
    const request = {} as Request;
    const setHeader = vi.fn();
    const response = { setHeader } as unknown as Response;
    const next = vi.fn();

    new RequestIdMiddleware().use(request, response, next as NextFunction);

    const requestId = (request as Request & { requestId?: string }).requestId;
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', requestId);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
