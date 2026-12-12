import { describe, expect, it } from 'vitest';
import { wrapAuthErrorResponses } from './auth-error-response.js';

const REQUEST = new Request('http://localhost:5020/api/auth/sign-in/email', {
  method: 'POST',
});

type AuthLike = { handler: (request: Request) => Promise<Response> };

function createAuth(handler: () => Promise<Response>): AuthLike {
  return wrapAuthErrorResponses<AuthLike>({ handler });
}

describe('wrapAuthErrorResponses', () => {
  it('passes successful responses through unchanged', async () => {
    const auth = createAuth(
      async () =>
        new Response(JSON.stringify({ token: 'abc' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );

    const response = await auth.handler(REQUEST);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: 'abc' });
  });

  it('formats Better Auth API errors with the project shape', async () => {
    const auth = createAuth(
      async () =>
        new Response(
          JSON.stringify({
            message: 'Invalid email or password',
            code: 'INVALID_EMAIL_OR_PASSWORD',
          }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
    );

    const response = await auth.handler(REQUEST);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      status: false,
      statusCode: 401,
      path: '/api/auth/sign-in/email',
      message: {
        status: 401,
        errors: {
          auth: 'Invalid email or password',
          code: 'INVALID_EMAIL_OR_PASSWORD',
        },
      },
    });
  });

  it('handles errors without a code', async () => {
    const auth = createAuth(
      async () =>
        new Response(
          JSON.stringify({
            message: 'Organization type must be one of: client, contractor.',
          }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        ),
    );

    const response = await auth.handler(REQUEST);

    expect(await response.json()).toEqual({
      status: false,
      statusCode: 400,
      path: '/api/auth/sign-in/email',
      message: {
        status: 400,
        errors: {
          auth: 'Organization type must be one of: client, contractor.',
        },
      },
    });
  });
});
