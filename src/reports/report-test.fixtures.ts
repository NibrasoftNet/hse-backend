import type { FindingEntity } from '../findings/entities/finding.entity.js';
import type { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import type { FindingTargetHistoryEntity } from '../findings/entities/finding-target-history.entity.js';
import type { DocumentControlEntity } from '../admin/entities/document-control.entity.js';
import {
  FindingAssignmentMode,
  FindingClassification,
  FindingPotentialConsequence,
  FindingStatus,
} from '../findings/findings.enum.js';
import {
  DEFAULT_FINDINGS_REPORT_COLUMNS,
  FINDINGS_REPORT_COLUMN_LABELS,
  REPORT_TIME_ZONE,
} from './reports.constants.js';
import type { FindingsReportDataset } from './report-data.types.js';
import { toFindingsReportRow } from './report-data.mapper.js';

export function makeFinding(
  overrides: Partial<FindingEntity> = {},
): FindingEntity {
  return {
    id: 'finding-1',
    recordNumber: 'HSE-FR-00001',
    lineageParentId: null,
    revisionNumber: 0,
    organizationId: 'client-1',
    organization: {
      id: 'client-1',
      name: 'QAFCO PT',
    } as FindingEntity['organization'],
    projectId: 'project-1',
    project: {
      id: 'project-1',
      name: 'Urea Revamp',
    } as FindingEntity['project'],
    classification: FindingClassification.EXTERNAL,
    assignmentMode: FindingAssignmentMode.DIRECT_CONTRACTOR,
    status: FindingStatus.CLOSED,
    findingDateTime: new Date('2026-12-01T06:00:00.000Z'),
    observerId: 'issuer-1',
    observer: {
      id: 'issuer-1',
      name: 'Issa Initiator',
      email: 'issuer@example.local',
    } as FindingEntity['observer'],
    areaId: 'area-1',
    area: { id: 'area-1', name: 'QAFCO 1' } as FindingEntity['area'],
    place: 'QatarEnergy Urea Site / QAFCO 1 / Pipe Rack',
    contractorId: 'contractor-1',
    contractor: {
      id: 'contractor-1',
      name: 'Doha Constructors',
    } as FindingEntity['contractor'],
    supervisorAvailable: true,
    safetyOfficerAvailable: false,
    investigationRequired: true,
    targetDateTime: new Date('2026-12-20T06:00:00.000Z'),
    findingType: 'Unsafe Condition',
    categoryId: 'category-1',
    category: {
      id: 'category-1',
      name: 'Environmental Impact',
    } as FindingEntity['category'],
    subcategoryId: 'subcategory-1',
    subcategory: {
      id: 'subcategory-1',
      name: 'Process leaks/Exposure',
    } as FindingEntity['subcategory'],
    potentialConsequence: FindingPotentialConsequence.SERIOUS,
    consequenceExplanation: '<p>Possible release to soil.</p>',
    activity: 'Routine inspection of the pump area.',
    description: '<p>Oil observed below <strong>pump P-101</strong>.</p>',
    immediateRectification: '<p>Area isolated and absorbent pads applied.</p>',
    projectPhase: 'Construction',
    environmentalCategoryId: 'environmental-1',
    environmentalCategory: {
      id: 'environmental-1',
      name: 'Soil Contamination',
    } as FindingEntity['environmentalCategory'],
    submittedAt: new Date('2026-12-01T07:00:00.000Z'),
    closedAt: new Date('2026-12-10T09:00:00.000Z'),
    superApproverId: 'approver-1',
    superApprover: {
      id: 'approver-1',
      name: 'Adam Approver',
      email: 'approver@example.local',
    } as FindingEntity['superApprover'],
    attachments: [
      {
        id: 'attachment-1',
        fileId: 'file-1',
        purpose: 'INITIAL_EVIDENCE',
        file: { id: 'file-1', originalName: 'pump-photo.jpg' },
      },
    ] as FindingEntity['attachments'],
    createdAt: new Date('2026-12-01T06:00:00.000Z'),
    updatedAt: new Date('2026-12-10T09:00:00.000Z'),
    deletedAt: null,
    ...overrides,
  } as FindingEntity;
}

export function makeLifecycle(
  findingId = 'finding-1',
): FindingLifecycleEntity[] {
  return [
    {
      id: 'cycle-approve',
      findingId,
      cycleNumber: 1,
      action: 'APPROVE',
      status: FindingStatus.AWAITING_RESPONSE,
      fromStatus: FindingStatus.SUBMITTED,
      toStatus: FindingStatus.AWAITING_RESPONSE,
      comment: 'Approved.',
      metadata: { approverSignature: 'A. Approver' },
      createdById: 'approver-1',
      createdBy: { id: 'approver-1', name: 'Adam Approver' },
      createdAt: new Date('2026-12-02T06:00:00.000Z'),
      attachments: [],
    },
    {
      id: 'cycle-response',
      findingId,
      cycleNumber: 2,
      action: 'SUBMIT_CYCLE_RESPONSE',
      status: FindingStatus.RESPONSE_SUBMITTED,
      fromStatus: FindingStatus.AWAITING_RESPONSE,
      toStatus: FindingStatus.RESPONSE_SUBMITTED,
      correctiveAction: '<p>Pump seal replaced.</p>',
      preventiveAction: '<p>Weekly seal inspection added.</p>',
      completionTime: new Date('2026-12-08T06:00:00.000Z'),
      supervisorSignature: 'S. Supervisor',
      investigationReportFileId: 'file-investigation',
      comment: 'Response submitted.',
      metadata: {},
      createdById: 'contractor-user-1',
      createdBy: { id: 'contractor-user-1', name: 'Contractor Supervisor' },
      createdAt: new Date('2026-12-08T07:00:00.000Z'),
      attachments: [
        {
          id: 'response-attachment-1',
          purpose: 'INVESTIGATION_REPORT',
          fileId: 'file-investigation',
          file: { id: 'file-investigation', originalName: 'investigation.pdf' },
        },
        {
          id: 'response-attachment-2',
          purpose: 'RESPONSE_EVIDENCE',
          fileId: 'file-repair',
          file: { id: 'file-repair', originalName: 'repair.jpg' },
        },
      ],
    },
    {
      id: 'cycle-close',
      findingId,
      cycleNumber: 3,
      action: 'CLOSE',
      status: FindingStatus.CLOSED,
      fromStatus: FindingStatus.RESPONSE_SUBMITTED,
      toStatus: FindingStatus.CLOSED,
      comment: 'Verified repair and closed.',
      metadata: {
        verifierSignature: 'V. Verifier',
        preventiveCompletionTime: '2026-12-09T06:00:00.000Z',
      },
      createdById: 'issuer-1',
      createdBy: { id: 'issuer-1', name: 'Issa Initiator' },
      createdAt: new Date('2026-12-10T09:00:00.000Z'),
      attachments: [],
    },
  ] as FindingLifecycleEntity[];
}

export function makeTargetHistory(
  findingId = 'finding-1',
): FindingTargetHistoryEntity[] {
  return [
    {
      id: 'extension-1',
      findingId,
      requestNumber: 1,
      status: 'APPROVED',
      oldTargetDateTime: new Date('2026-12-05T06:00:00.000Z'),
      newTargetDateTime: new Date('2026-12-20T06:00:00.000Z'),
      reason: 'Seal delivery delayed.',
      decisionComment: 'Approved with revised plan.',
      requestedById: 'contractor-user-1',
      requestedBy: { id: 'contractor-user-1', name: 'Contractor Supervisor' },
      decidedById: 'issuer-1',
      decidedBy: { id: 'issuer-1', name: 'Issa Initiator' },
      decidedAt: new Date('2026-12-04T06:00:00.000Z'),
      createdAt: new Date('2026-12-03T06:00:00.000Z'),
    },
  ] as FindingTargetHistoryEntity[];
}

export const testDocumentControl = {
  id: 'document-1',
  code: 'QAFCO-HSE-FR-01',
  revisionNumber: '01',
  revisionDate: new Date('2026-01-01T00:00:00.000Z'),
  preparedBy: 'HSE Officer',
  verifiedBy: 'HSE Supervisor',
  approvedBy: 'HSE Manager',
} as DocumentControlEntity;

export function makeDataset(): FindingsReportDataset {
  const generatedAt = new Date('2026-12-15T00:00:00.000Z');
  const finding = makeFinding();
  return {
    kind: 'findings-register',
    generatedAt: generatedAt.toISOString(),
    timeZone: REPORT_TIME_ZONE,
    columns: DEFAULT_FINDINGS_REPORT_COLUMNS.map((key) => ({
      key,
      label: FINDINGS_REPORT_COLUMN_LABELS[key],
    })),
    filters: { status: ['CLOSED'] },
    total: 1,
    rows: [toFindingsReportRow(finding, makeLifecycle()[0], generatedAt)],
  };
}
