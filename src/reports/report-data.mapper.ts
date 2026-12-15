import type { FindingEntity } from '../findings/entities/finding.entity.js';
import type { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import type { FindingTargetHistoryEntity } from '../findings/entities/finding-target-history.entity.js';
import type { DocumentControlEntity } from '../admin/entities/document-control.entity.js';
import type { User } from '../auth/entities/user.entity.js';
import { daysBetween, reportPlainText } from './report-text.js';
import type {
  FindingsReportRow,
  OfficialFindingReportData,
  ReportSignature,
} from './report-data.types.js';

function personName(user: User | null | undefined, fallback = '—'): string {
  return user?.name || user?.email || fallback;
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function metadataString(
  event: FindingLifecycleEntity | null | undefined,
  key: string,
): string {
  const value = event?.metadata?.[key];
  return typeof value === 'string' ? value : '';
}

function signature(
  event: FindingLifecycleEntity | null | undefined,
  key: string,
): ReportSignature | null {
  const value = metadataString(event, key);
  if (!event || !value) return null;
  return {
    signedBy: personName(event.createdBy),
    value,
    signedAt: iso(event.createdAt),
  };
}

export function toFindingsReportRow(
  finding: FindingEntity,
  approval: FindingLifecycleEntity | undefined,
  generatedAt: Date,
): FindingsReportRow {
  const end = finding.closedAt ?? generatedAt;
  return {
    id: finding.id,
    recordNumber: finding.recordNumber,
    findingDateTime: iso(finding.findingDateTime),
    findingType: finding.findingType,
    category: [finding.category?.name, finding.subcategory?.name]
      .filter(Boolean)
      .join(' / '),
    place: finding.place || finding.area?.name || '—',
    contractor: finding.contractor?.name ?? '—',
    targetDateTime: iso(finding.targetDateTime),
    status: finding.status,
    daysOpen: daysBetween(finding.createdAt, end),
    observer: personName(finding.observer),
    approver: approval ? personName(approval.createdBy) : '—',
    classification: finding.classification,
    assignmentMode: finding.assignmentMode,
    project: finding.project?.name ?? '—',
    description: reportPlainText(finding.description),
    createdAt: iso(finding.createdAt),
    closedAt: iso(finding.closedAt),
    area: finding.area?.name ?? '—',
    investigationRequired: finding.investigationRequired,
  };
}

export function toOfficialFindingReportData(input: {
  finding: FindingEntity;
  lifecycle: FindingLifecycleEntity[];
  targetHistory: FindingTargetHistoryEntity[];
  documentControl: DocumentControlEntity | null;
  generatedAt: Date;
  timeZone: string;
}): OfficialFindingReportData {
  const { finding, lifecycle, targetHistory, documentControl } = input;
  const approvalEvent = lifecycle.find((event) => event.action === 'APPROVE');
  const closureEvent = [...lifecycle]
    .reverse()
    .find((event) => event.action === 'CLOSE');
  const responses = lifecycle.filter(
    (event) =>
      Boolean(event.correctiveAction) ||
      Boolean(event.preventiveAction) ||
      Boolean(event.supervisorSignature),
  );

  return {
    generatedAt: input.generatedAt.toISOString(),
    timeZone: input.timeZone,
    documentControl: documentControl
      ? {
          code: documentControl.code,
          revisionNumber: documentControl.revisionNumber,
          revisionDate: iso(documentControl.revisionDate),
          preparedBy: documentControl.preparedBy,
          verifiedBy: documentControl.verifiedBy,
          approvedBy: documentControl.approvedBy,
        }
      : null,
    record: {
      id: finding.id,
      recordNumber: finding.recordNumber,
      revisionNumber: finding.revisionNumber,
      projectName: finding.project?.name ?? '—',
      organizationName: finding.organization?.name ?? '—',
      classification: finding.classification,
      assignmentMode: finding.assignmentMode,
      status: finding.status,
      findingDateTime: iso(finding.findingDateTime),
      recordedBy: personName(finding.observer),
      superApprover: personName(finding.superApprover),
      area: finding.area?.name ?? '—',
      place: finding.place || finding.area?.name || '—',
      contractor: finding.contractor?.name ?? '—',
      supervisorAvailable: finding.supervisorAvailable,
      safetyOfficerAvailable: finding.safetyOfficerAvailable,
      investigationRequired: finding.investigationRequired,
      targetDateTime: iso(finding.targetDateTime),
      projectPhase: finding.projectPhase,
      findingType: finding.findingType,
      category: finding.category?.name ?? '—',
      subcategory: finding.subcategory?.name ?? '—',
      environmentalCategory: finding.environmentalCategory?.name ?? '',
      potentialConsequence: finding.potentialConsequence,
      consequenceExplanation: finding.consequenceExplanation ?? '',
      activity: finding.activity,
      description: finding.description,
      immediateRectification: finding.immediateRectification ?? '',
    },
    approval: signature(approvalEvent, 'approverSignature'),
    responses: responses.map((event, index) => {
      const attachments = event.attachments ?? [];
      const investigation = attachments.find(
        (attachment) => attachment.purpose === 'INVESTIGATION_REPORT',
      );
      return {
        revisionNumber: index + 1,
        submittedBy: personName(event.createdBy),
        submittedAt: iso(event.createdAt),
        correctiveAction: event.correctiveAction ?? '',
        preventiveAction: event.preventiveAction ?? '',
        completionTime: iso(event.completionTime),
        supervisorSignature: event.supervisorSignature
          ? {
              signedBy: personName(event.createdBy),
              value: event.supervisorSignature,
              signedAt: iso(event.createdAt),
            }
          : null,
        investigationReportName:
          investigation?.file?.originalName ??
          (event.investigationReportFileId
            ? 'Investigation report attached'
            : null),
        evidenceNames: attachments
          .filter((attachment) => attachment.purpose !== 'INVESTIGATION_REPORT')
          .map(
            (attachment) => attachment.file?.originalName ?? attachment.fileId,
          ),
      };
    }),
    closure: closureEvent
      ? {
          closedBy: personName(closureEvent.createdBy),
          closedAt: iso(finding.closedAt ?? closureEvent.createdAt),
          preventiveCompletionTime: metadataString(
            closureEvent,
            'preventiveCompletionTime',
          ),
          comment: closureEvent.comment ?? '',
          signature: signature(closureEvent, 'verifierSignature'),
        }
      : null,
    targetHistory: targetHistory.map((entry) => ({
      requestNumber: entry.requestNumber,
      status: entry.status,
      oldTargetDateTime: iso(entry.oldTargetDateTime),
      newTargetDateTime: iso(entry.newTargetDateTime),
      reason: entry.reason,
      requestedBy: personName(entry.requestedBy),
      requestedAt: iso(entry.createdAt),
      decidedBy: personName(entry.decidedBy),
      decidedAt: iso(entry.decidedAt),
      decisionComment: entry.decisionComment ?? '',
    })),
    initialEvidenceNames: (finding.attachments ?? []).map(
      (attachment) => attachment.file?.originalName ?? attachment.fileId,
    ),
    workflow: lifecycle.map((event) => ({
      action: event.action ?? 'UNKNOWN',
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      actor: personName(event.createdBy),
      comment: event.comment ?? '',
      createdAt: iso(event.createdAt),
    })),
  };
}
