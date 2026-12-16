import { isIP } from 'node:net';
import {
  FileMailTransport,
  SmtpTransport,
  type MailTransport,
} from '@nestjs/mail';

/**
 * Builds the mail transport for the current environment.
 *
 * - `smtp` (default): delivers to the SMTP server in `MAIL_HOST`/`MAIL_PORT`.
 *   Locally this is Maildev (localhost:1025), so invitations show up in the
 *   Maildev UI at http://localhost:1080.
 * - `file`: writes `.eml` files to `MAIL_DIRECTORY` instead of sending, which
 *   is useful when no SMTP server is available.
 *
 * See https://docs.nestjs.com/application/mail#send-in-production
 */
export function mailTransport(
  env: NodeJS.ProcessEnv = process.env,
): MailTransport {
  const isProduction = env.NODE_ENV === 'production';
  const transport = env.MAIL_TRANSPORT ?? 'smtp';

  switch (transport) {
    case 'file':
      if (isProduction) {
        throw new Error('MAIL_TRANSPORT=file is not allowed in production.');
      }
      return new FileMailTransport({
        directory: env.MAIL_DIRECTORY ?? 'var/mail',
      });
    case 'smtp': {
      const host = env.MAIL_HOST ?? (isProduction ? '' : 'localhost');
      const portValue = env.MAIL_PORT ?? (isProduction ? '' : '1025');
      const port = Number(portValue);
      const secure = parseBoolean(env.MAIL_SECURE, 'MAIL_SECURE');
      const requireTls = parseBoolean(env.MAIL_REQUIRE_TLS, 'MAIL_REQUIRE_TLS');
      const user = env.MAIL_USER?.trim();
      const password = env.MAIL_PASSWORD?.trim();

      if (!host.trim()) {
        throw new Error('MAIL_HOST must be set for SMTP.');
      }
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('MAIL_PORT must be an integer between 1 and 65535.');
      }

      if (isProduction) {
        const missing = [
          ['MAIL_USER', user],
          ['MAIL_PASSWORD', password],
          ['MAIL_FROM', env.MAIL_FROM?.trim()],
        ]
          .filter(([, value]) => !value || isPlaceholder(value))
          .map(([name]) => name);

        if (missing.length > 0) {
          throw new Error(
            `Production SMTP configuration is missing or still has placeholders: ${missing.join(', ')}.`,
          );
        }
        if (isLocalSmtpHost(host)) {
          throw new Error(
            'MAIL_HOST must not point to localhost in production.',
          );
        }
        if (!secure && !requireTls) {
          throw new Error(
            'Production SMTP must use TLS: set MAIL_SECURE=true or MAIL_REQUIRE_TLS=true.',
          );
        }
      }

      if (user && !secure && !requireTls && !isLocalSmtpHost(host)) {
        throw new Error(
          'Authenticated remote SMTP must use TLS: set MAIL_SECURE=true or MAIL_REQUIRE_TLS=true.',
        );
      }

      return new SmtpTransport({
        host: host.trim(),
        port,
        secure,
        // Maildev does not offer STARTTLS. Production servers should require
        // TLS; port 465 uses implicit TLS through `secure` instead.
        startTls: !secure && requireTls ? 'required' : 'never',
        pool: true,
        auth: user ? { user, pass: password ?? '' } : undefined,
      });
    }
    default:
      throw new Error(
        `MAIL_TRANSPORT must be "smtp" or "file" (got "${transport}")`,
      );
  }
}

function parseBoolean(value: string | undefined, name: string): boolean {
  if (value === undefined || value === 'false') {
    return false;
  }
  if (value === 'true') {
    return true;
  }

  throw new Error(`${name} must be either "true" or "false".`);
}

function isPlaceholder(value: string): boolean {
  return /(replace[-_ ]with|change[-_ ]me|your[-_ ])/i.test(value);
}

function isLocalSmtpHost(host: string): boolean {
  const normalizedHost = host
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');

  return (
    normalizedHost === 'localhost' ||
    normalizedHost === '0.0.0.0' ||
    normalizedHost === '::1' ||
    (isIP(normalizedHost) === 4 && Number(normalizedHost.split('.')[0]) === 127)
  );
}
