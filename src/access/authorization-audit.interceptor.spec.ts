import { ForbiddenException } from '@nestjs/common';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthorizationAuditInterceptor } from './authorization-audit.interceptor.js';

describe('AuthorizationAuditInterceptor', () => {
  it('records denied access with user, endpoint, organization, and finding ID', async () => {
    const auditService = { record: vi.fn().mockResolvedValue({}) };
    const interceptor = new AuthorizationAuditInterceptor(
      auditService as never,
    );
    const request = {
      method: 'POST',
      originalUrl: '/api/v1/findings/finding-1/approve',
      params: { findingId: 'finding-1' },
      user: { id: 'user-1' },
      session: { activeOrganizationId: 'org-1' },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    };

    await new Promise<void>((resolve) => {
      interceptor
        .intercept(context as never, {
          handle: () => throwError(() => new ForbiddenException('Denied')),
        })
        .subscribe({ error: () => resolve() });
    });

    expect(auditService.record).toHaveBeenCalledWith({
      actorUserId: 'user-1',
      action: 'access.denied',
      resourceType: 'finding',
      resourceId: 'finding-1',
      endpoint: '/api/v1/findings/finding-1/approve',
      payload: { activeOrganizationId: 'org-1', method: 'POST' },
    });
  });

  it('passes successful responses through unchanged', async () => {
    const auditService = { record: vi.fn() };
    const interceptor = new AuthorizationAuditInterceptor(
      auditService as never,
    );
    const context = {
      switchToHttp: () => ({ getRequest: () => ({}) }),
    };

    const value = await firstValueFrom(
      interceptor.intercept(context as never, { handle: () => of('ok') }),
    );
    expect(value).toBe('ok');
    expect(auditService.record).not.toHaveBeenCalled();
  });
});
