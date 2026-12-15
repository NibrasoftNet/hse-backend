import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

export interface PasswordResetMailData {
  name: string;
  url: string;
}

@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetMailData> {
  render(data: PasswordResetMailData) {
    return {
      subject: 'Reset your QAFCO HSE password',
      template: 'password-reset',
      context: {
        name: data.name,
        url: data.url,
      },
    };
  }
}
