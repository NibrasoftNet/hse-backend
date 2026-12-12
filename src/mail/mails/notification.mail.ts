import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

export interface NotificationMailData {
  title: string;
  body: string;
  deepLink: string | null;
  appName: string;
}

@Injectable()
export class NotificationMail implements Mailable<NotificationMailData> {
  render(data: NotificationMailData) {
    return {
      subject: data.title,
      template: 'notification',
      context: {
        title: data.title,
        body: data.body,
        deepLink: data.deepLink,
        appName: data.appName,
      },
    };
  }
}
