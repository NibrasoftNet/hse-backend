import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { AuditModule } from '../admin/audit.module.js';
import { AccessContextService } from './access-context.service.js';
import { AuthorizationAuditInterceptor } from './authorization-audit.interceptor.js';

@Module({
  imports: [AuditModule, TypeOrmModule.forFeature([Member])],
  providers: [
    AccessContextService,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuthorizationAuditInterceptor,
    },
  ],
  exports: [AccessContextService],
})
export class AccessModule {}
