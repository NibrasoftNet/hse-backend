import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

export interface EmailVerificationMailData {
  name: string;
  url: string;
}

@Injectable()
export class EmailVerificationMail implements Mailable<EmailVerificationMailData> {
  render(data: EmailVerificationMailData) {
    return {
      subject: 'Verify your email address',
      template: 'email-verification',
      context: {
        name: data.name,
        url: data.url,
      },
    };
  }
}
