import { Module } from '@nestjs/common';
import { FileTemplateEngine, MailModule as NestMailModule } from '@nestjs/mail';
import { join } from 'node:path';
import { mailTransport } from './mail-transport.js';
import { MailService } from './mail.service.js';
import { EmailVerificationMail } from './mails/email-verification.mail.js';
import { NotificationMail } from './mails/notification.mail.js';
import { PasswordResetMail } from './mails/password-reset.mail.js';
import { ProjectInvitationMail } from './mails/project-invitation.mail.js';

@Module({
  imports: [
    NestMailModule.forRootAsync({
      useFactory: () => ({
        // smtp (Maildev on localhost:1025) by default, or file when
        // MAIL_TRANSPORT=file. See mail-transport.ts.
        transport: mailTransport(),
        templates: new FileTemplateEngine({
          dir: join(import.meta.dirname, 'templates'),
          layout: 'layout',
          // Development re-reads templates on every mail, so edits show up
          // without a restart.
          cache: process.env.NODE_ENV === 'production',
        }),
        from: process.env.MAIL_FROM ?? 'Qafco <helpdesk@qafco.qa>',
      }),
    }),
  ],
  providers: [
    MailService,
    ProjectInvitationMail,
    EmailVerificationMail,
    NotificationMail,
    PasswordResetMail,
  ],
  exports: [MailService],
})
export class MailModule {}
