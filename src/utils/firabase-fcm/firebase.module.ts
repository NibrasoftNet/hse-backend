import { Module, Global } from '@nestjs/common';
import { FirebaseProvider } from './firebase.provider.js';
import { FirebaseMessagingService } from './firebase.service.js';

@Global()
@Module({
  providers: [FirebaseProvider, FirebaseMessagingService],
  exports: [FirebaseMessagingService],
})
export class FirebaseModule {}
