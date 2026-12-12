/**
 * Normalizes Better Auth error responses to the project's exception format.
 *
 * Better Auth answers its own errors with `{ message, code }`, so those never
 * reach the Nest exception filter. Wrapping the handler lets every error body
 * look like the rest of the API.
 */
export function wrapAuthErrorResponses<
  T extends { handler: (request: Request) => Promise<Response> },
>(auth: T): T {
  const handler = auth.handler.bind(auth);

  auth.handler = async (request: Request): Promise<Response> => {
    const response = await handler(request);
    if (response.status < 400) return response;

    return toProjectErrorResponse(request, response);
  };

  return auth;
}

async function toProjectErrorResponse(
  request: Request,
  response: Response,
): Promise<Response> {
  const status = response.status;
  let message = response.statusText || 'Request failed';
  let code: string | undefined;

  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body: unknown = await response.json();
      if (body !== null && typeof body === 'object') {
        if ('message' in body && typeof body.message === 'string') {
          message = body.message;
        }
        if ('code' in body && typeof body.code === 'string') {
          code = body.code;
        }
      }
    } else {
      const text = await response.text();
      if (text) message = text;
    }
  } catch {
    // Keep the status text if the body cannot be read.
  }

  return new Response(
    JSON.stringify({
      status: false,
      statusCode: status,
      path: new URL(request.url).pathname,
      message: {
        status,
        errors: {
          auth: message,
          ...(code ? { code } : {}),
        },
      },
    }),
    {
      status,
      headers: { 'content-type': 'application/json' },
    },
  );
}
