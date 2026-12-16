import { describe, expect, it, vi } from 'vitest';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { swaggerBasicAuth } from './swagger-basic-auth.js';

describe('swaggerBasicAuth', () => {
  it('allows valid credentials', () => {
    const next = vi.fn();
    const setHeader = vi.fn();
    const end = vi.fn();
    const response = {
      setHeader,
      end,
    } as unknown as ServerResponse;
    const request = {
      headers: {
        authorization: `Basic ${Buffer.from('docs:secret').toString('base64')}`,
      },
    } as IncomingMessage;

    swaggerBasicAuth('docs', 'secret')(request, response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(end).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid credentials', () => {
    const next = vi.fn();
    const setHeader = vi.fn();
    const end = vi.fn();
    const response = {
      setHeader,
      end,
    } as unknown as ServerResponse;
    const request = { headers: {} } as IncomingMessage;

    swaggerBasicAuth('docs', 'secret')(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(401);
    expect(setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      'Basic realm="HSE API documentation"',
    );
    expect(end).toHaveBeenCalledWith('Authentication required.');
  });
});
