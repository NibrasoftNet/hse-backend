import { describe, expect, it, vi } from 'vitest';
import { FileMailTransport, Mailer, SmtpTransport } from '@nestjs/mail';
import { mailTransport } from './mail-transport.js';
import { MailService } from './mail.service.js';
import { PasswordResetMail } from './mails/password-reset.mail.js';
import { ProjectInvitationMail } from './mails/project-invitation.mail.js';

describe('mailTransport', () => {
  it('uses SMTP by default so invitations reach Maildev', () => {
    const transport = mailTransport({
      MAIL_HOST: 'localhost',
      MAIL_PORT: '1025',
    });
    expect(transport).toBeInstanceOf(SmtpTransport);
  });

  it('writes .eml files when MAIL_TRANSPORT=file', () => {
    const transport = mailTransport({ MAIL_TRANSPORT: 'file' });
    expect(transport).toBeInstanceOf(FileMailTransport);
  });

  it('rejects an unknown transport', () => {
    expect(() => mailTransport({ MAIL_TRANSPORT: 'unknown' })).toThrow(
      'MAIL_TRANSPORT must be',
    );
  });

  it('rejects authenticated remote SMTP without TLS in development', () => {
    expect(() =>
      mailTransport({
        NODE_ENV: 'development',
        MAIL_HOST: 'smtp.gmail.com',
        MAIL_PORT: '587',
        MAIL_USER: 'sender@gmail.com',
        MAIL_PASSWORD: 'google-app-password',
        MAIL_SECURE: 'false',
        MAIL_REQUIRE_TLS: 'false',
      }),
    ).toThrow('Authenticated remote SMTP must use TLS');
  });

  it('accepts authenticated Gmail SMTP with required STARTTLS in development', () => {
    expect(
      mailTransport({
        NODE_ENV: 'development',
        MAIL_HOST: 'smtp.gmail.com',
        MAIL_PORT: '587',
        MAIL_USER: 'sender@gmail.com',
        MAIL_PASSWORD: 'google-app-password',
        MAIL_SECURE: 'false',
        MAIL_REQUIRE_TLS: 'true',
      }),
    ).toBeInstanceOf(SmtpTransport);
  });

  it('requires authenticated TLS SMTP settings in production', () => {
    expect(() =>
      mailTransport({
        NODE_ENV: 'production',
        MAIL_HOST: 'smtp.gmail.com',
        MAIL_PORT: '587',
        MAIL_SECURE: 'false',
        MAIL_REQUIRE_TLS: 'true',
      }),
    ).toThrow('MAIL_USER, MAIL_PASSWORD, MAIL_FROM');
  });

  it('accepts Gmail SMTP credentials with required STARTTLS in production', () => {
    expect(
      mailTransport({
        NODE_ENV: 'production',
        MAIL_HOST: 'smtp.gmail.com',
        MAIL_PORT: '587',
        MAIL_USER: 'sender@gmail.com',
        MAIL_PASSWORD: 'google-app-password',
        MAIL_SECURE: 'false',
        MAIL_REQUIRE_TLS: 'true',
        MAIL_FROM: 'HSE <sender@gmail.com>',
      }),
    ).toBeInstanceOf(SmtpTransport);
  });

  it('rejects non-TLS SMTP settings in production', () => {
    expect(() =>
      mailTransport({
        NODE_ENV: 'production',
        MAIL_HOST: 'smtp.gmail.com',
        MAIL_PORT: '587',
        MAIL_USER: 'sender@gmail.com',
        MAIL_PASSWORD: 'google-app-password',
        MAIL_SECURE: 'false',
        MAIL_REQUIRE_TLS: 'false',
        MAIL_FROM: 'HSE <sender@gmail.com>',
      }),
    ).toThrow('Production SMTP must use TLS');
  });
});

describe('MailService', () => {
  it('sends the project invitation through the mailer', async () => {
    const mailer = { send: vi.fn(async () => ({})) };
    const service = new MailService(mailer as unknown as Mailer);

    const data = {
      organizationName: 'QAFCO',
      role: 'APPROVER',
      projectNames: ['Project A', 'Project B'],
      acceptUrl: 'http://localhost:4002/accept-invitation?token=abc',
      expiresAt: new Date('2026-12-11T00:00:00.000Z'),
    };

    await service.sendProjectInvitation('approver@client.com', data);

    expect(mailer.send).toHaveBeenCalledWith(ProjectInvitationMail, {
      to: 'approver@client.com',
      data,
    });
  });

  it('sends a password reset email through the mailer', async () => {
    const mailer = { send: vi.fn(async () => ({})) };
    const service = new MailService(mailer as unknown as Mailer);
    const data = {
      name: 'Qafco User',
      url: 'https://client.example/reset-password?token=secure-token',
    };

    await service.sendPasswordReset('user@qafco.qa', data);

    expect(mailer.send).toHaveBeenCalledWith(PasswordResetMail, {
      to: 'user@qafco.qa',
      data,
    });
  });

  it('sends a plain test email to the requested recipient', async () => {
    const mailer = { send: vi.fn(async () => ({})) };
    const service = new MailService(mailer as unknown as Mailer);

    await service.sendTestEmail('tester@example.com');

    expect(mailer.send).toHaveBeenCalledWith({
      to: 'tester@example.com',
      subject: 'HSE email configuration test',
      text: 'This is a test email from the HSE Findings Management API.',
    });
  });
});
