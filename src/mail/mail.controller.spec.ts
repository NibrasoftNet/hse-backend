import { describe, expect, it, vi } from 'vitest';
import { MailController } from './mail.controller.js';
import type { MailService } from './mail.service.js';

describe('MailController', () => {
  it('sends a test email to the requested address', async () => {
    const mail = { sendTestEmail: vi.fn().mockResolvedValue(undefined) };
    const controller = new MailController(mail as unknown as MailService);

    await expect(
      controller.sendTestEmail({ email: 'tester@example.com' }),
    ).resolves.toEqual({
      recipient: 'tester@example.com',
      message: 'Test email sent successfully.',
    });
    expect(mail.sendTestEmail).toHaveBeenCalledWith('tester@example.com');
  });
});
