import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AuditEventEntity } from './entities/audit-event.entity.js';

export type AuditInput = {
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  endpoint?: string | null;
  payload?: Record<string, unknown>;
};

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditEventEntity)
    private readonly auditRepository: Repository<AuditEventEntity>,
  ) {}

  record(input: AuditInput): Promise<AuditEventEntity> {
    return this.auditRepository.save(
      this.auditRepository.create({
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        endpoint: input.endpoint ?? null,
        payload: input.payload ?? {},
      }),
    );
  }
}
