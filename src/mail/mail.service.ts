import { Injectable } from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import {
  EmailVerificationMail,
  type EmailVerificationMailData,
} from './mails/email-verification.mail.js';
import {
  NotificationMail,
  type NotificationMailData,
} from './mails/notification.mail.js';
import {
  PasswordResetMail,
  type PasswordResetMailData,
} from './mails/password-reset.mail.js';
import {
  ProjectInvitationMail,
  type ProjectInvitationMailData,
} from './mails/project-invitation.mail.js';

/**
 * Central place for application email. Feature modules call this service
 * instead of talking to `Mailer` directly, so recipients, templates and mail
 * classes stay consistent.
 */
@Injectable()
export class MailService {
  constructor(private readonly mailer: Mailer) {}

  async sendProjectInvitation(
    email: string,
    data: ProjectInvitationMailData,
  ): Promise<void> {
    await this.mailer.send(ProjectInvitationMail, {
      to: email,
      data,
    });
  }

  async sendEmailVerification(
    email: string,
    data: EmailVerificationMailData,
  ): Promise<void> {
    await this.mailer.send(EmailVerificationMail, {
      to: email,
      data,
    });
  }

  async sendPasswordReset(
    email: string,
    data: PasswordResetMailData,
  ): Promise<void> {
    await this.mailer.send(PasswordResetMail, {
      to: email,
      data,
    });
  }

  async sendNotification(
    email: string,
    data: Omit<NotificationMailData, 'appName'> & { appName?: string },
  ): Promise<void> {
    await this.mailer.send(NotificationMail, {
      to: email,
      data: {
        ...data,
        appName: data.appName ?? 'QAFCO HSE',
      },
    });
  }

  async sendTestEmail(email: string): Promise<void> {
    await this.mailer.send({
      to: email,
      subject: 'HSE email configuration test',
      text: 'This is a test email from the HSE Findings Management API.',
    });
  }
}
