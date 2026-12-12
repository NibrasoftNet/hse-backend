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
export function mailTransport(env: NodeJS.ProcessEnv = process.env): MailTransport {
  switch (env.MAIL_TRANSPORT ?? 'smtp') {
    case 'file':
      return new FileMailTransport({
        directory: env.MAIL_DIRECTORY ?? 'var/mail',
      });
    case 'smtp': {
      const user = env.MAIL_USER;
      return new SmtpTransport({
        host: env.MAIL_HOST ?? 'localhost',
        port: Number(env.MAIL_PORT ?? 1025),
        secure: env.MAIL_SECURE === 'true',
        // Maildev does not offer STARTTLS. Production servers should use
        // 'opportunistic' or 'required' instead.
        startTls: env.MAIL_REQUIRE_TLS === 'true' ? 'required' : 'never',
        pool: true,
        auth: user ? { user, pass: env.MAIL_PASSWORD ?? '' } : undefined,
      });
    }
    default:
      throw new Error(
        `MAIL_TRANSPORT must be "smtp" or "file" (got "${env.MAIL_TRANSPORT}")`,
      );
  }
}
