import { beforeEach, describe, expect, it, vi } from 'vitest';
const paginateMock = vi.hoisted(() => vi.fn());
vi.mock('nestjs-paginate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('nestjs-paginate')>()),
  paginate: paginateMock,
}));
import { FindingsService } from './findings.service.js';
import {
  FindingClassification,
  FindingAssignmentMode,
  FindingPotentialConsequence,
  FindingProjectPhase,
  FindingStatus,
} from './findings.enum.js';
import { ExtensionRequestStatus } from './entities/finding-target-history.entity.js';

function createService() {
  // The transaction manager is shared by every transaction so a test can
  // prepare the record that the transition has to find.
  const txManager = {
    findOne: vi.fn(),
    save: vi.fn(async (_entity, obj) => obj),
    create: vi.fn((_entity, obj) => obj),
    getRepository: vi.fn(() => ({
      findOne: vi.fn().mockResolvedValue(null),
    })),
  };
  const queryBuilder = {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    take: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    getManyAndCount: vi.fn().mockResolvedValue([[], 0]),
  };
  const findingsRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'finding-uuid', ...input })),
    // The read that closes a transition reads the same record the transaction
    // works on, so the mock shares its answer.
    findOne: vi.fn(() => txManager.findOne()),
    createQueryBuilder: vi.fn(() => queryBuilder),
    query: vi.fn().mockResolvedValue([{ seq: 1 }]),
    manager: {
      transaction: vi.fn(async (cb) => cb(txManager)),
      getRepository: vi.fn(() => ({
        findOne: vi.fn().mockResolvedValue({ active: true }),
      })),
    },
  };
  const commentsRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'comment-uuid', ...input })),
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
  };
  const lifecycleRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => input),
    find: vi.fn().mockResolvedValue([]),
  };
  const targetHistoryRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'ext-1', ...input })),
    count: vi.fn().mockResolvedValue(0),
    find: vi.fn().mockResolvedValue([]),
  };
  const categoryRepo = {
    findOne: vi.fn(),
  };
  const areasRepo = {
    findOne: vi.fn(async ({ where }) => ({
      id: where.id,
      name: 'Plant 1',
      parentId: null,
      active: true,
    })),
  };
  const attachmentRepo = {
    create: vi.fn((input) => input),
    save: vi.fn(async (input) => ({ id: 'attachment-uuid', ...input })),
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    delete: vi.fn(),
  };
  const filesService = {
    uploadFile: vi.fn(async (upload) => ({ id: `file-${upload.key}` })),
    uploadMultipleFiles: vi.fn().mockResolvedValue([]),
    getDownloadUrl: vi.fn(),
    deleteFile: vi.fn(),
    deleteMultipleFiles: vi.fn(),
  };
  const membersRepo = {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
  };
  // The mapper only reshapes the entity collections for the API response, so
  // the tests can keep the plain entities and still exercise the service.
  const mapper = {
    map: vi.fn((source: unknown) => source),
    mapArray: vi.fn((source: unknown) => source ?? []),
  };
  // The notification hooks are observed through their stubs, so a test can
  // assert that a transition published its event.
  const findingNotifications = {
    notifyPendingApproval: vi.fn().mockResolvedValue(undefined),
    notifyAssignedToContractor: vi.fn().mockResolvedValue(undefined),
    notifyPendingVerification: vi.fn().mockResolvedValue(undefined),
    notifyReturned: vi.fn().mockResolvedValue(undefined),
    notifyInitiator: vi.fn().mockResolvedValue(undefined),
    notifyRejected: vi.fn().mockResolvedValue(undefined),
    notifyWithdrawn: vi.fn().mockResolvedValue(undefined),
    notifyClosed: vi.fn().mockResolvedValue(undefined),
    notifyExtensionRequested: vi.fn().mockResolvedValue(undefined),
    notifyExtensionDecided: vi.fn().mockResolvedValue(undefined),
  };

  const service = new FindingsService(
    findingsRepo as never,
    commentsRepo as never,
    lifecycleRepo as never,
    targetHistoryRepo as never,
    categoryRepo as never,
    areasRepo as never,
    attachmentRepo as never,
    membersRepo as never,
    filesService as never,
    mapper as never,
    findingNotifications as never,
  );

  return {
    service,
    findingsRepo,
    queryBuilder,
    txManager,
    categoryRepo,
    lifecycleRepo,
    targetHistoryRepo,
    attachmentRepo,
    filesService,
    membersRepo,
    findingNotifications,
  };
}

describe('FindingsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paginateMock.mockResolvedValue({
      data: [],
      meta: {
        totalItems: 60,
        currentPage: 2,
        totalPages: 3,
        itemsPerPage: 25,
        count: 25,
      },
      links: { first: '', previous: '', next: '', last: '' },
    });
  });

  const clientAccess = {
    userId: 'user-1',
    organizationId: 'org-1',
    organizationType: 'client' as const,
    roles: ['INITIATOR', 'APPROVER'],
    contractorOrganizationId: null,
  };

  const contractorAccess = {
    userId: 'contractor-user-1',
    organizationId: 'org-1',
    organizationType: 'contractor' as const,
    roles: ['CONTRACTOR'],
    contractorOrganizationId: 'contractor-org-1',
  };

  it('paginates client findings within the active organization', async () => {
    const { service, queryBuilder } = createService();
    const query = {
      page: 2,
      limit: 25,
      path: '/api/v1/findings',
      sortBy: [['createdAt', 'DESC']],
    };

    await service.findAll(query as never, clientAccess);

    expect(queryBuilder.where).toHaveBeenCalledWith(
      'f.organizationId = :orgId',
      { orgId: 'org-1' },
    );
    expect(queryBuilder.andWhere).not.toHaveBeenCalled();
    expect(paginateMock).toHaveBeenCalledWith(
      query,
      queryBuilder,
      expect.objectContaining({ maxLimit: 100 }),
    );
  });

  it('paginates contractor findings within the assigned contractor organization', async () => {
    const { service, queryBuilder } = createService();
    const query = {
      page: 2,
      limit: 25,
      path: '/api/v1/findings',
      sortBy: [['createdAt', 'DESC']],
    };

    await service.findAll(query as never, contractorAccess);

    expect(queryBuilder.where).toHaveBeenCalledWith(
      'f.contractorId = :contractorId',
      { contractorId: 'contractor-org-1' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'f.status != :draftStatus',
      { draftStatus: FindingStatus.DRAFT },
    );
    expect(paginateMock).toHaveBeenCalledWith(
      query,
      queryBuilder,
      expect.objectContaining({ maxLimit: 100 }),
    );
  });

  it('creates a draft finding with sequence record number and main/sub category validation', async () => {
    const { service, findingsRepo, categoryRepo, findingNotifications } =
      createService();
    categoryRepo.findOne
      .mockResolvedValueOnce({ id: 'cat-1', active: true })
      .mockResolvedValueOnce({ id: 'sub-1', parentId: 'cat-1', active: true });

    const dto = {
      classification: FindingClassification.EXTERNAL,
      assignmentMode: FindingAssignmentMode.DIRECT_CONTRACTOR,
      projectId: 'proj-1',
      findingDateTime: new Date().toISOString(),
      areaId: 'area-1',
      place: 'Plant 1 Compressor House',
      targetDateTime: new Date().toISOString(),
      findingType: 'Unsafe Condition',
      categoryId: 'cat-1',
      subcategoryId: 'sub-1',
      potentialConsequence: FindingPotentialConsequence.MINOR,
      activity: 'Inspection',
      description: 'Loose electrical wiring found.',
      projectPhase: FindingProjectPhase.CONSTRUCTION,
      asDraft: true,
    };

    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      recordNumber: 'HSE-FR-00001',
      status: FindingStatus.DRAFT,
      createdAt: new Date(),
    });

    const result = await service.create(dto, clientAccess);

    expect(result.recordNumber).toBe('HSE-FR-00001');
    expect(findingsRepo.save).toHaveBeenCalled();
    expect(findingNotifications.notifyPendingApproval).not.toHaveBeenCalled();
  });

  it('notifies approvers when a newly created finding is submitted', async () => {
    const {
      service,
      findingsRepo,
      categoryRepo,
      membersRepo,
      findingNotifications,
    } = createService();
    categoryRepo.findOne.mockResolvedValue({ id: 'cat-1', active: true });
    membersRepo.findOne.mockResolvedValue({
      userId: 'approver-1',
      role: 'APPROVER',
    });
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      recordNumber: 'HSE-FR-00001',
      status: FindingStatus.SUBMITTED,
      createdAt: new Date(),
    });

    await service.create(
      {
        classification: FindingClassification.EXTERNAL,
        assignmentMode: FindingAssignmentMode.DIRECT_CONTRACTOR,
        projectId: 'proj-1',
        findingDateTime: new Date().toISOString(),
        areaId: 'area-1',
        place: 'Plant 1 Compressor House',
        contractorId: 'contractor-org-1',
        targetDateTime: new Date().toISOString(),
        findingType: 'Unsafe Condition',
        categoryId: 'cat-1',
        potentialConsequence: FindingPotentialConsequence.MINOR,
        activity: 'Inspection',
        description: 'Loose electrical wiring found.',
        projectPhase: FindingProjectPhase.CONSTRUCTION,
        superApproverId: 'approver-1',
        asDraft: false,
      },
      clientAccess,
    );

    expect(findingNotifications.notifyPendingApproval).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'finding-uuid' }),
    );
  });

  it('rejects subcategory when it does not match main category parentId', async () => {
    const { service, categoryRepo } = createService();
    categoryRepo.findOne
      .mockResolvedValueOnce({ id: 'cat-1', active: true })
      .mockResolvedValueOnce({
        id: 'sub-2',
        parentId: 'different-cat',
        active: true,
      });

    const dto = {
      classification: FindingClassification.EXTERNAL,
      assignmentMode: FindingAssignmentMode.DIRECT_CONTRACTOR,
      projectId: 'proj-1',
      findingDateTime: new Date().toISOString(),
      areaId: 'area-1',
      place: 'Plant 1',
      targetDateTime: new Date().toISOString(),
      findingType: 'Unsafe Condition',
      categoryId: 'cat-1',
      subcategoryId: 'sub-2',
      potentialConsequence: FindingPotentialConsequence.MINOR,
      activity: 'Inspection',
      description: 'Test',
      projectPhase: FindingProjectPhase.CONSTRUCTION,
    };

    await expect(service.create(dto, clientAccess)).rejects.toThrow(
      'Sub category does not belong',
    );
  });

  it('blocks response submission when investigationRequired is true and no report is attached', async () => {
    const { service, findingsRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'contractor-org-1',
      investigationRequired: true,
    });

    await expect(
      service.submitResponse(
        'finding-uuid',
        {
          correctiveAction: 'Fixed wire',
          preventiveAction: 'Routine checks',
          completionTime: new Date().toISOString(),
          supervisorSignature: 'John Doe',
        },
        contractorAccess,
      ),
    ).rejects.toThrow('Investigation report attachment is mandatory');
  });

  it('retains existing targetDateTime when contractor requests an extension', async () => {
    const { service, findingsRepo, targetHistoryRepo } = createService();
    const originalTarget = new Date('2026-12-15T12:00:00Z');
    const requestedTarget = new Date('2026-12-25T12:00:00Z');

    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.AWAITING_RESPONSE,
      contractorId: 'contractor-org-1',
      targetDateTime: originalTarget,
      createdAt: new Date(),
    });

    await service.requestExtension(
      'finding-uuid',
      {
        newTargetDateTime: requestedTarget.toISOString(),
        reason: 'Waiting for spare parts delivery from vendor.',
      },
      contractorAccess,
    );

    expect(targetHistoryRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ExtensionRequestStatus.PENDING,
        oldTargetDateTime: originalTarget,
        newTargetDateTime: requestedTarget,
        requestNumber: 1,
      }),
    );
    // Finding target date must NOT be mutated on request
    expect(findingsRepo.save).not.toHaveBeenCalled();
  });

  it('allows the original Issuer to decide an extension and updates target history', async () => {
    const { service, findingsRepo, txManager, findingNotifications } =
      createService();
    const proposedTarget = new Date('2026-12-25T12:00:00Z');
    const finding = {
      id: 'finding-uuid',
      observerId: 'issuer-1',
      status: FindingStatus.AWAITING_RESPONSE,
      targetDateTime: new Date('2026-12-15T12:00:00Z'),
      createdAt: new Date(),
      recordNumber: 'HSE-FR-00001',
    };
    const extension = {
      id: 'extension-1',
      findingId: finding.id,
      requestNumber: 1,
      status: ExtensionRequestStatus.PENDING,
      newTargetDateTime: proposedTarget,
      requestedById: 'contractor-user-1',
    };
    txManager.findOne
      .mockResolvedValueOnce(finding)
      .mockResolvedValueOnce(extension);
    findingsRepo.findOne.mockResolvedValueOnce(finding);

    await service.decideExtension(
      finding.id,
      extension.id,
      { approved: true, comment: 'The supplier confirmed delivery.' },
      {
        ...clientAccess,
        userId: 'issuer-1',
        roles: ['INITIATOR'],
      },
    );

    expect(extension.status).toBe(ExtensionRequestStatus.APPROVED);
    expect(extension.decidedById).toBe('issuer-1');
    expect(finding.targetDateTime).toBe(proposedTarget);
    expect(findingNotifications.notifyExtensionDecided).toHaveBeenCalledWith(
      expect.objectContaining({ observerId: 'issuer-1' }),
      expect.objectContaining({
        extraRecipientUserIds: ['contractor-user-1', 'issuer-1'],
        excludeUserIds: ['issuer-1'],
      }),
    );
  });

  it('keeps the current target when the original Issuer rejects an extension', async () => {
    const { service, findingsRepo, txManager } = createService();
    const currentTarget = new Date('2026-12-15T12:00:00Z');
    const finding = {
      id: 'finding-uuid',
      observerId: 'issuer-1',
      status: FindingStatus.AWAITING_RESPONSE,
      targetDateTime: currentTarget,
      createdAt: new Date(),
      recordNumber: 'HSE-FR-00001',
    };
    const extension = {
      id: 'extension-1',
      findingId: finding.id,
      requestNumber: 1,
      status: ExtensionRequestStatus.PENDING,
      newTargetDateTime: new Date('2026-12-25T12:00:00Z'),
      requestedById: 'contractor-user-1',
    };
    txManager.findOne
      .mockResolvedValueOnce(finding)
      .mockResolvedValueOnce(extension);
    findingsRepo.findOne.mockResolvedValueOnce(finding);

    await service.decideExtension(
      finding.id,
      extension.id,
      { approved: false, comment: 'Please resubmit with supplier evidence.' },
      {
        ...clientAccess,
        userId: 'issuer-1',
        roles: ['INITIATOR'],
      },
    );

    expect(extension.status).toBe(ExtensionRequestStatus.REJECTED);
    expect(finding.targetDateTime).toBe(currentTarget);
  });

  it('denies an Approver who did not raise the finding from deciding its extension', async () => {
    const { service, txManager } = createService();
    txManager.findOne.mockResolvedValueOnce({
      id: 'finding-uuid',
      observerId: 'issuer-1',
      status: FindingStatus.AWAITING_RESPONSE,
    });

    await expect(
      service.decideExtension(
        'finding-uuid',
        'extension-1',
        { approved: true, comment: 'Approved.' },
        { ...clientAccess, userId: 'approver-1', roles: ['APPROVER'] },
      ),
    ).rejects.toThrow('Only the original Issuer');

    expect(txManager.findOne).toHaveBeenCalledTimes(1);
    expect(txManager.save).not.toHaveBeenCalled();
  });

  it('creates a corrected draft linked to rejected finding with fresh record number and incremented revisionNumber', async () => {
    const { service, findingsRepo } = createService();
    findingsRepo.query.mockResolvedValue([{ seq: 2 }]);
    findingsRepo.findOne
      .mockResolvedValueOnce({
        id: 'rejected-id',
        recordNumber: 'HSE-FR-00001',
        revisionNumber: 0,
        status: FindingStatus.REJECTED,
        organizationId: 'org-1',
        projectId: 'proj-1',
      })
      .mockResolvedValueOnce({
        id: 'finding-uuid',
        recordNumber: 'HSE-FR-00002',
        lineageParentId: 'rejected-id',
        revisionNumber: 1,
        status: FindingStatus.DRAFT,
        createdAt: new Date(),
      });

    const correction = await service.createCorrection(
      'rejected-id',
      clientAccess,
    );

    expect(correction.recordNumber).toBe('HSE-FR-00002');
    expect(correction.lineageParentId).toBe('rejected-id');
    expect(correction.revisionNumber).toBe(1);
    expect(correction.status).toBe(FindingStatus.DRAFT);
  });

  it('denies contractors from creating or approving findings', async () => {
    const { service } = createService();

    await expect(
      service.approve(
        'finding-uuid',
        { approverSignature: 'Sig' },
        contractorAccess,
      ),
    ).rejects.toThrow('Contractors are not permitted');
  });

  it('attaches evidence uploaded after the finding was created', async () => {
    const { service, findingsRepo, attachmentRepo, filesService } =
      createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.SUBMITTED,
      observerId: 'user-1',
      contractorId: 'contractor-org-1',
      createdAt: new Date(),
    });

    await service.addAttachments(
      'finding-uuid',
      [{ key: 'evidence/photo.png' } as never],
      clientAccess,
    );

    expect(filesService.uploadFile).toHaveBeenCalledTimes(1);
    expect(attachmentRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        findingId: 'finding-uuid',
        purpose: 'INITIAL_EVIDENCE',
        uploadedById: 'user-1',
      }),
    );
  });

  it('refuses evidence from a participant who does not own the finding', async () => {
    const { service, findingsRepo, attachmentRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.SUBMITTED,
      observerId: 'another-user',
      contractorId: 'contractor-org-1',
      createdAt: new Date(),
    });

    await expect(
      service.addAttachments(
        'finding-uuid',
        [{ key: 'evidence/photo.png' } as never],
        clientAccess,
      ),
    ).rejects.toThrow('Only the initiator');
    expect(attachmentRepo.save).not.toHaveBeenCalled();
  });

  it('refuses evidence on a terminal finding', async () => {
    const { service, findingsRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.CLOSED,
      observerId: 'user-1',
      createdAt: new Date(),
    });

    await expect(
      service.addAttachments(
        'finding-uuid',
        [{ key: 'evidence/photo.png' } as never],
        clientAccess,
      ),
    ).rejects.toThrow('terminal');
  });

  it('stores the annotation strokes with the attachment', async () => {
    const { service, findingsRepo, attachmentRepo } = createService();
    findingsRepo.findOne.mockResolvedValue({
      id: 'finding-uuid',
      status: FindingStatus.SUBMITTED,
      contractorId: 'contractor-org-1',
      createdAt: new Date(),
    });
    attachmentRepo.findOne.mockResolvedValue({
      id: 'attachment-uuid',
      findingId: 'finding-uuid',
      annotations: null,
    });

    const saved = await service.updateAnnotations(
      'finding-uuid',
      'attachment-uuid',
      {
        strokes: [
          {
            points: [
              { x: 1, y: 2 },
              { x: 3, y: 4 },
            ],
            color: '#dc2626',
            width: 3,
          },
        ],
      },
      clientAccess,
    );

    expect(attachmentRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'attachment-uuid',
        annotations: {
          strokes: [
            {
              points: [
                { x: 1, y: 2 },
                { x: 3, y: 4 },
              ],
              color: '#dc2626',
              width: 3,
            },
          ],
        },
      }),
    );
    expect(saved.annotations).toEqual(
      expect.objectContaining({ strokes: expect.any(Array) }),
    );
  });

  describe('the closure authority', () => {
    const closureDto = {
      preventiveCompletionTime: '2026-12-10T06:00:00.000Z',
      comment: 'The barrier was inspected and signed off.',
      verifierSignature: 'V. Verifier',
    };

    const submittedFinding = {
      id: 'finding-uuid',
      status: FindingStatus.RESPONSE_SUBMITTED,
      observerId: 'user-1',
      superApproverId: null,
      contractorId: 'contractor-org-1',
      organizationId: 'org-1',
      createdAt: new Date(),
    };

    it('lets the initiator of the record close the finding', async () => {
      const { service, txManager } = createService();
      txManager.findOne.mockResolvedValue({ ...submittedFinding });

      await service.close('finding-uuid', closureDto, clientAccess);

      expect(txManager.save).toHaveBeenCalled();
    });

    it('refuses a client user without the explicit verification authority', async () => {
      const { service, txManager } = createService();
      txManager.findOne.mockResolvedValue({ ...submittedFinding });

      const otherClientUser = {
        ...clientAccess,
        userId: 'user-2',
        roles: ['APPROVER'],
      };

      await expect(
        service.close('finding-uuid', closureDto, otherClientUser),
      ).rejects.toThrow('explicitly assigned Super Approver');
      expect(txManager.save).not.toHaveBeenCalled();
    });

    it('lets the explicitly assigned Super Approver close the finding', async () => {
      const { service, txManager } = createService();
      txManager.findOne.mockResolvedValue({
        ...submittedFinding,
        superApproverId: 'user-2',
      });

      const assignedSuperApprover = {
        ...clientAccess,
        userId: 'user-2',
        roles: ['SUPERADMIN'],
      };

      await service.close('finding-uuid', closureDto, assignedSuperApprover);

      expect(txManager.save).toHaveBeenCalled();
    });

    it('lets an explicitly assigned Approver close the finding as its Super Approver', async () => {
      const { service, txManager } = createService();
      txManager.findOne.mockResolvedValue({
        ...submittedFinding,
        superApproverId: 'user-2',
      });

      const assignedApprover = {
        ...clientAccess,
        userId: 'user-2',
        roles: ['APPROVER'],
      };

      await service.close('finding-uuid', closureDto, assignedApprover);

      expect(txManager.save).toHaveBeenCalled();
    });

    it('refuses the verification of a client user without the authority', async () => {
      const { service, txManager } = createService();
      txManager.findOne.mockResolvedValue({ ...submittedFinding });

      const otherClientUser = {
        ...clientAccess,
        userId: 'user-2',
        roles: ['APPROVER'],
      };

      await expect(
        service.returnToContractor(
          'finding-uuid',
          { reason: 'The photograph does not show the completed guardrail.' },
          otherClientUser,
        ),
      ).rejects.toThrow('explicitly assigned Super Approver');
    });

    it('records the handover of the verification authority', async () => {
      const { service, txManager } = createService();
      txManager.findOne
        .mockResolvedValueOnce({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        })
        .mockResolvedValueOnce({ id: 'user-2', name: 'Second Super Admin' })
        .mockResolvedValue({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        });
      txManager.getRepository.mockReturnValue({
        findOne: vi.fn().mockResolvedValue({
          userId: 'user-2',
          organizationId: 'org-1',
          role: 'SUPERADMIN',
        }),
      });

      await service.assignSuperApprover(
        'finding-uuid',
        {
          superApproverId: 'user-2',
          comment: 'V. Verifier takes the closure.',
        },
        clientAccess,
      );

      expect(txManager.save).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ superApproverId: 'user-2' }),
      );
      expect(txManager.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ action: 'ASSIGN_SUPER_APPROVER' }),
      );
    });

    it('accepts an Approver as the Super Approver of the client organization', async () => {
      const { service, txManager } = createService();
      txManager.findOne
        .mockResolvedValueOnce({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        })
        .mockResolvedValueOnce({ id: 'user-2', name: 'Plain Approver' })
        .mockResolvedValue({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        });
      txManager.getRepository.mockReturnValue({
        findOne: vi.fn().mockResolvedValue({
          userId: 'user-2',
          organizationId: 'org-1',
          role: 'APPROVER',
        }),
      });

      await service.assignSuperApprover(
        'finding-uuid',
        { superApproverId: 'user-2' },
        clientAccess,
      );

      expect(txManager.save).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ superApproverId: 'user-2' }),
      );
    });

    it('refuses a Super Approver that is not an Approver of the client organization', async () => {
      const { service, txManager } = createService();
      txManager.findOne
        .mockResolvedValueOnce({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        })
        .mockResolvedValueOnce({ id: 'user-2', name: 'Plain Initiator' })
        .mockResolvedValue({
          ...submittedFinding,
          status: FindingStatus.SUBMITTED,
        });
      txManager.getRepository.mockReturnValue({
        findOne: vi.fn().mockResolvedValue({
          userId: 'user-2',
          organizationId: 'org-1',
          role: 'INITIATOR',
        }),
      });

      await expect(
        service.assignSuperApprover(
          'finding-uuid',
          { superApproverId: 'user-2' },
          clientAccess,
        ),
      ).rejects.toThrow('Approver of the client organization');
    });
  });

  describe('the notification hooks', () => {
    it('tells the approvers that a decision waits for them', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.DRAFT,
        observerId: 'user-1',
        organizationId: 'org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      await service.submit('finding-uuid', {}, clientAccess);

      expect(findingNotifications.notifyPendingApproval).toHaveBeenCalledTimes(
        1,
      );
    });

    it('tells the contractor that the finding waits for a response', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.SUBMITTED,
        observerId: 'user-1',
        organizationId: 'org-1',
        contractorId: 'contractor-org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      await service.approve(
        'finding-uuid',
        { approverSignature: 'A. Approver' },
        clientAccess,
      );

      expect(
        findingNotifications.notifyAssignedToContractor,
      ).toHaveBeenCalledTimes(1);
    });

    it('does not let the original Issuer approve their internal finding', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        classification: FindingClassification.INTERNAL,
        status: FindingStatus.SUBMITTED,
        observerId: clientAccess.userId,
      });

      await expect(
        service.approve(
          'finding-uuid',
          { approverSignature: 'Issuer signature' },
          clientAccess,
        ),
      ).rejects.toThrow('You cannot approve your own finding.');

      expect(
        findingNotifications.notifyAssignedToContractor,
      ).not.toHaveBeenCalled();
    });

    it('does not let the original Issuer submit a response to their internal finding', async () => {
      const { service, findingsRepo, lifecycleRepo } = createService();
      findingsRepo.findOne.mockResolvedValue({
        id: 'finding-uuid',
        classification: FindingClassification.INTERNAL,
        status: FindingStatus.AWAITING_RESPONSE,
        observerId: clientAccess.userId,
        contractorId: null,
        investigationRequired: false,
      });

      await expect(
        service.submitResponse(
          'finding-uuid',
          {
            correctiveAction: 'Corrective action',
            preventiveAction: 'Preventive action',
            completionTime: new Date().toISOString(),
            supervisorSignature: 'Issuer signature',
          },
          clientAccess,
        ),
      ).rejects.toThrow(
        'The finding Issuer cannot submit a response to their own internal finding.',
      );

      expect(findingsRepo.save).not.toHaveBeenCalled();
      expect(lifecycleRepo.save).not.toHaveBeenCalled();
    });

    it('tells the contractor that the response has to be revised', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.RESPONSE_SUBMITTED,
        observerId: 'user-1',
        superApproverId: null,
        organizationId: 'org-1',
        contractorId: 'contractor-org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      await service.returnToContractor(
        'finding-uuid',
        { reason: 'The photograph does not show the completed guardrail.' },
        clientAccess,
      );

      expect(findingNotifications.notifyReturned).toHaveBeenCalledTimes(1);
    });

    it('tells the contractor that the finding is closed', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.RESPONSE_SUBMITTED,
        observerId: 'user-1',
        superApproverId: null,
        organizationId: 'org-1',
        contractorId: 'contractor-org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      await service.close(
        'finding-uuid',
        {
          preventiveCompletionTime: '2026-12-10T06:00:00.000Z',
          comment: 'The barrier was inspected and signed off.',
          verifierSignature: 'V. Verifier',
        },
        clientAccess,
      );

      expect(findingNotifications.notifyClosed).toHaveBeenCalledTimes(1);
    });

    it('tells the contractor that the finding was withdrawn', async () => {
      const { service, txManager, findingNotifications } = createService();
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.SUBMITTED,
        observerId: 'user-1',
        organizationId: 'org-1',
        contractorId: 'contractor-org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      await service.withdraw(
        'finding-uuid',
        { reason: 'The finding was raised against the wrong plant.' },
        clientAccess,
      );

      expect(findingNotifications.notifyWithdrawn).toHaveBeenCalledTimes(1);
    });

    it('never lets a failing notification break the transition', async () => {
      const { service, txManager, findingNotifications } = createService();
      findingNotifications.notifyAssignedToContractor.mockRejectedValue(
        new Error('The notification service is unavailable.'),
      );
      txManager.findOne.mockResolvedValue({
        id: 'finding-uuid',
        status: FindingStatus.SUBMITTED,
        observerId: 'user-1',
        organizationId: 'org-1',
        contractorId: 'contractor-org-1',
        recordNumber: 'HSE-FR-00001',
        description: 'Missing guardrail',
        targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
        createdAt: new Date(),
      });

      const approved = await service.approve(
        'finding-uuid',
        { approverSignature: 'A. Approver' },
        clientAccess,
      );

      expect(approved.status).toBe(FindingStatus.AWAITING_RESPONSE);
    });
  });
});
