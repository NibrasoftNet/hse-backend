import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { MailModule } from '../mail/mail.module.js';
import { FirebaseModule } from '../utils/firabase-fcm/firebase.module.js';
import { DeviceTokenEntity } from './entities/device-token.entity.js';
import { NotificationDeliveryEntity } from './entities/notification-delivery.entity.js';
import { NotificationRecipientEntity } from './entities/notification-recipient.entity.js';
import { NotificationEntity } from './entities/notification.entity.js';
import { NotificationDispatchTask } from './notification-dispatch.task.js';
import { NotificationRecoveryService } from './notification-recovery.service.js';
import { NotificationController } from './notification.controller.js';
import { NotificationService } from './notification.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      NotificationEntity,
      NotificationRecipientEntity,
      NotificationDeliveryEntity,
      DeviceTokenEntity,
      Member,
      User,
    ]),
    MailModule,
    FirebaseModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    NotificationDispatchTask,
    NotificationRecoveryService,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
