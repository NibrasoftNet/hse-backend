import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileTemplateEngine, MailModule as NestMailModule } from '@nestjs/mail';
import { join } from 'node:path';
import { mailTransport } from './mail-transport.js';
import { MailController } from './mail.controller.js';
import { MailService } from './mail.service.js';
import { EmailVerificationMail } from './mails/email-verification.mail.js';
import { NotificationMail } from './mails/notification.mail.js';
import { PasswordResetMail } from './mails/password-reset.mail.js';
import { ProjectInvitationMail } from './mails/project-invitation.mail.js';

@Module({
  imports: [
    NestMailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const env: NodeJS.ProcessEnv = {
          NODE_ENV: configService.get<string>('NODE_ENV'),
          MAIL_TRANSPORT: configService.get<string>('MAIL_TRANSPORT'),
          MAIL_HOST: configService.get<string>('MAIL_HOST'),
          MAIL_PORT: configService.get<string>('MAIL_PORT'),
          MAIL_USER: configService.get<string>('MAIL_USER'),
          MAIL_PASSWORD: configService.get<string>('MAIL_PASSWORD'),
          MAIL_SECURE: configService.get<string>('MAIL_SECURE'),
          MAIL_REQUIRE_TLS: configService.get<string>('MAIL_REQUIRE_TLS'),
          MAIL_FROM: configService.get<string>('MAIL_FROM'),
          MAIL_DIRECTORY: configService.get<string>('MAIL_DIRECTORY'),
        };

        return {
          // SMTP defaults to local Maildev in development. Production requires
          // explicit authenticated SMTP credentials and TLS.
          transport: mailTransport(env),
          templates: new FileTemplateEngine({
            dir: join(import.meta.dirname, 'templates'),
            layout: 'layout',
            cache: env.NODE_ENV === 'production',
          }),
          from: env.MAIL_FROM ?? 'Qafco <helpdesk@qafco.qa>',
        };
      },
    }),
  ],
  providers: [
    MailService,
    ProjectInvitationMail,
    EmailVerificationMail,
    NotificationMail,
    PasswordResetMail,
  ],
  controllers: [MailController],
  exports: [MailService],
})
export class MailModule {}
