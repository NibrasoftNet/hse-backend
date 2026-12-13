import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FindingsLifecycleService } from './findings-lifecycle.service.js';
import {
  FindingClassification,
  FindingStatus,
} from '../findings/findings.enum.js';

function createService() {
  const findingsRepo = {
    findOne: vi.fn(),
    save: vi.fn(async (input) => input),
  };
  const lifecycleRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'lifecycle-uuid', ...input })),
    count: vi.fn().mockResolvedValue(1),
    findOne: vi.fn().mockResolvedValue({ id: 'lifecycle-uuid' }),
  };
  const lifecycleAttachmentRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'attachment-uuid', ...input })),
  };
  const filesService = {
    uploadFile: vi.fn(async (upload) => ({ id: `file-${upload.key}` })),
  };
  const findingNotifications = {
    notifyPendingVerification: vi.fn().mockResolvedValue(undefined),
  };

  const service = new FindingsLifecycleService(
    findingsRepo as never,
    lifecycleRepo as never,
    lifecycleAttachmentRepo as never,
    filesService as never,
    findingNotifications as never,
  );

  return {
    service,
    findingsRepo,
    lifecycleRepo,
    lifecycleAttachmentRepo,
    filesService,
    findingNotifications,
  };
}

const responseDto = {
  correctiveAction: 'Cable tray replaced and re-routed.',
  preventiveAction: 'Weekly inspection of the cable trays.',
  completionTime: new Date().toISOString(),
  supervisorSignature: 'data:image/png;base64,signature',
};

const contractorAccess = {
  userId: 'contractor-user-1',
  organizationId: 'org-1',
  organizationType: 'contractor' as const,
  roles: ['CONTRACTOR'],
  contractorOrganizationId: 'contractor-org-1',
};

const issuerAccess = {
  userId: 'issuer-user-1',
  organizationId: 'org-1',
  organizationType: 'client' as const,
  roles: ['INITIATOR'],
  contractorOrganizationId: null,
};

describe('FindingsLifecycleService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('refuses a response that carries only general evidence when an investigation report is required', async () => {
    const { service, findingsRepo, lifecycleAttachmentRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'contractor-org-1',
      investigationRequired: true,
    });

    await expect(
      service.createCycleResponse(
        'finding-uuid',
        responseDto,
        [{ key: 'evidence/photo.png' } as never],
        contractorAccess,
      ),
    ).rejects.toThrow('Investigation report attachment is mandatory');

    // The general evidence must not be attached either: the whole submission
    // is refused, so no attachment row is written.
    expect(lifecycleAttachmentRepo.save).not.toHaveBeenCalled();
  });

  it('accepts a response that carries a dedicated investigation report', async () => {
    const { service, findingsRepo, lifecycleAttachmentRepo, lifecycleRepo } =
      createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'contractor-org-1',
      investigationRequired: true,
    });

    await service.createCycleResponse(
      'finding-uuid',
      responseDto,
      [{ key: 'evidence/photo.png' } as never],
      contractorAccess,
      { key: 'evidence/report.pdf' } as never,
    );

    const savedAttachments = lifecycleAttachmentRepo.save.mock.calls.map(
      ([input]) => input,
    );
    expect(savedAttachments).toHaveLength(2);
    expect(savedAttachments[0]).toEqual(
      expect.objectContaining({ purpose: 'INVESTIGATION_REPORT' }),
    );
    expect(savedAttachments[1]).toEqual(
      expect.objectContaining({ purpose: 'RESPONSE_EVIDENCE' }),
    );
    expect(lifecycleRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: FindingStatus.RESPONSE_SUBMITTED,
        supervisorSignature: responseDto.supervisorSignature,
      }),
    );
  });

  it('refuses a contractor from another organization', async () => {
    const { service, findingsRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'another-contractor-org',
      investigationRequired: false,
    });

    await expect(
      service.createCycleResponse(
        'finding-uuid',
        responseDto,
        [],
        contractorAccess,
      ),
    ).rejects.toThrow('Access denied to this finding.');
  });

  it('does not let the original Issuer submit a response to their internal finding', async () => {
    const { service, findingsRepo, lifecycleRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      classification: FindingClassification.INTERNAL,
      status: FindingStatus.AWAITING_RESPONSE,
      observerId: issuerAccess.userId,
      contractorId: null,
      investigationRequired: false,
    });

    await expect(
      service.createCycleResponse(
        'finding-uuid',
        responseDto,
        [],
        issuerAccess,
      ),
    ).rejects.toThrow(
      'The finding Issuer cannot submit a response to their own internal finding.',
    );

    expect(lifecycleRepo.save).not.toHaveBeenCalled();
  });

  it('does not let the original Issuer update a response to their internal finding', async () => {
    const { service, findingsRepo, lifecycleRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      classification: FindingClassification.INTERNAL,
      status: FindingStatus.RESPONSE_SUBMITTED,
      observerId: issuerAccess.userId,
      contractorId: null,
    });

    await expect(
      service.updateCycleResponse(
        'finding-uuid',
        { correctiveAction: 'Updated corrective action' },
        [],
        issuerAccess,
      ),
    ).rejects.toThrow(
      'The finding Issuer cannot submit a response to their own internal finding.',
    );

    expect(lifecycleRepo.findOne).not.toHaveBeenCalled();
  });

  it('tells the Super Approver that the response waits for a verification', async () => {
    const { service, findingsRepo, findingNotifications } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      recordNumber: 'HSE-FR-00001',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'contractor-org-1',
      observerId: 'user-1',
      superApproverId: 'user-2',
      organizationId: 'org-1',
      investigationRequired: false,
    });

    await service.createCycleResponse(
      'finding-uuid',
      responseDto,
      [],
      contractorAccess,
    );

    expect(findingNotifications.notifyPendingVerification).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'finding-uuid' }),
      expect.objectContaining({
        extraRecipientUserIds: ['user-2'],
        excludeUserIds: [contractorAccess.userId],
      }),
    );
  });
});
