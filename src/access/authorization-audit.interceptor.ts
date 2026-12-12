import {
  ForbiddenException,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { catchError, from, switchMap, throwError } from 'rxjs';
import type { Request } from 'express';
import { AuditService } from '../admin/audit.service.js';

type AuditedRequest = Request & {
  user?: { id?: string } | null;
  session?: { activeOrganizationId?: string };
};

@Injectable()
export class AuthorizationAuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<AuditedRequest>();
    return next.handle().pipe(
      catchError((error: unknown) => {
        if (error instanceof ForbiddenException) {
          const user = request.user;
          const session = request.session;
          const rawResourceId = request.params.findingId ?? request.params.id;
          const resourceId = Array.isArray(rawResourceId)
            ? rawResourceId[0]
            : rawResourceId;
          return from(
            this.auditService.record({
              actorUserId: user?.id ?? null,
              action: 'access.denied',
              resourceType: request.params.findingId ? 'finding' : 'endpoint',
              resourceId: resourceId ?? request.originalUrl,
              endpoint: request.originalUrl,
              payload: {
                activeOrganizationId: session?.activeOrganizationId ?? null,
                method: request.method,
              },
            }),
          ).pipe(switchMap(() => throwError(() => error)));
        }
        return throwError(() => error);
      }),
    );
  }
}
