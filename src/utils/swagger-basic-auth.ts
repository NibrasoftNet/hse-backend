import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

type MiddlewareNext = (error?: Error) => void;

export function swaggerBasicAuth(
  expectedUsername: string,
  expectedPassword: string,
): (
  request: IncomingMessage,
  response: ServerResponse,
  next: MiddlewareNext,
) => void {
  return (request, response, next) => {
    const authorization = request.headers.authorization;
    const credentials = authorization?.match(/^Basic\s+(.+)$/i)?.[1];

    if (credentials) {
      const decoded = Buffer.from(credentials, 'base64').toString('utf8');
      const separator = decoded.indexOf(':');

      if (
        separator !== -1 &&
        safeEqual(decoded.slice(0, separator), expectedUsername) &&
        safeEqual(decoded.slice(separator + 1), expectedPassword)
      ) {
        next();
        return;
      }
    }

    response.statusCode = 401;
    response.setHeader(
      'WWW-Authenticate',
      'Basic realm="HSE API documentation"',
    );
    response.end('Authentication required.');
  };
}

function safeEqual(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);

  return (
    actualBytes.length === expectedBytes.length &&
    timingSafeEqual(actualBytes, expectedBytes)
  );
}
