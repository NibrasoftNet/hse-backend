import type { FindingsReportColumn } from './reports.constants.js';

export type FindingsReportFilters = {
  search?: string;
  status?: string[];
  classification?: string[];
  projectId?: string[];
  areaId?: string[];
  categoryId?: string[];
  contractorId?: string[];
  observerId?: string;
  findingDateFrom?: string;
  findingDateTo?: string;
};

export type FindingsReportRow = {
  id: string;
  recordNumber: string;
  findingDateTime: string | null;
  findingType: string;
  category: string;
  place: string;
  contractor: string;
  targetDateTime: string | null;
  status: string;
  daysOpen: number;
  observer: string;
  approver: string;
  classification: string;
  assignmentMode: string;
  project: string;
  description: string;
  createdAt: string | null;
  closedAt: string | null;
  area: string;
  investigationRequired: boolean;
};

export type FindingsReportDataset = {
  kind: 'findings-register';
  generatedAt: string;
  timeZone: string;
  columns: Array<{ key: FindingsReportColumn; label: string }>;
  filters: FindingsReportFilters;
  total: number;
  rows: FindingsReportRow[];
  previewTruncated?: boolean;
};

export type ReportSignature = {
  signedBy: string;
  value: string;
  signedAt: string | null;
};

export type OfficialResponseRevision = {
  revisionNumber: number;
  submittedBy: string;
  submittedAt: string | null;
  correctiveAction: string;
  preventiveAction: string;
  completionTime: string | null;
  supervisorSignature: ReportSignature | null;
  investigationReportName: string | null;
  evidenceNames: string[];
};

export type OfficialWorkflowEvent = {
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  actor: string;
  comment: string;
  createdAt: string | null;
};

export type OfficialFindingReportData = {
  generatedAt: string;
  timeZone: string;
  documentControl: {
    code: string;
    revisionNumber: string;
    revisionDate: string | null;
    preparedBy: string;
    verifiedBy: string;
    approvedBy: string;
  } | null;
  record: {
    id: string;
    recordNumber: string;
    revisionNumber: number;
    projectName: string;
    organizationName: string;
    classification: string;
    assignmentMode: string;
    status: string;
    findingDateTime: string | null;
    recordedBy: string;
    superApprover: string;
    area: string;
    place: string;
    contractor: string;
    supervisorAvailable: boolean | null;
    safetyOfficerAvailable: boolean | null;
    investigationRequired: boolean;
    targetDateTime: string | null;
    projectPhase: string;
    findingType: string;
    category: string;
    subcategory: string;
    environmentalCategory: string;
    potentialConsequence: string;
    consequenceExplanation: string;
    activity: string;
    description: string;
    immediateRectification: string;
  };
  approval: ReportSignature | null;
  responses: OfficialResponseRevision[];
  closure: {
    closedBy: string;
    closedAt: string | null;
    preventiveCompletionTime: string | null;
    comment: string;
    signature: ReportSignature | null;
  } | null;
  targetHistory: Array<{
    requestNumber: number;
    status: string;
    oldTargetDateTime: string | null;
    newTargetDateTime: string | null;
    reason: string;
    requestedBy: string;
    requestedAt: string | null;
    decidedBy: string;
    decidedAt: string | null;
    decisionComment: string;
  }>;
  initialEvidenceNames: string[];
  workflow: OfficialWorkflowEvent[];
};

export enum ReportInsightKind {
  MANAGEMENT_SUMMARY = 'management-summary',
  EXECUTIVE_DASHBOARD = 'executive-dashboard',
  MONTHLY_HSE = 'monthly-hse',
}

export type ReportInsightKpis = {
  newFindings: number;
  closed: number;
  open: number;
  overdue: number;
  pendingApproval: number;
  awaitingResponse: number;
  pendingVerification: number;
  extended: number;
  investigationRequired: number;
  closureRate: number;
  averageDaysToClose: number;
};

export type ReportBreakdownEntry = {
  label: string;
  count: number;
};

export type ReportQueueEntry = {
  id: string;
  recordNumber: string;
  status: string;
  targetDateTime: string | null;
  daysOpen: number;
  owner: string;
};

export type FindingsInsightsDataset = {
  kind: ReportInsightKind;
  generatedAt: string;
  timeZone: string;
  period: {
    from: string | null;
    to: string | null;
    label: string;
  };
  filters: FindingsReportFilters;
  kpis: ReportInsightKpis;
  breakdowns: {
    status: ReportBreakdownEntry[];
    category: ReportBreakdownEntry[];
    area: ReportBreakdownEntry[];
    contractor: ReportBreakdownEntry[];
  };
  trend: Array<{
    period: string;
    newFindings: number;
    closed: number;
  }>;
  queues: {
    pendingApproval: ReportQueueEntry[];
    awaitingResponse: ReportQueueEntry[];
    pendingVerification: ReportQueueEntry[];
    overdue: ReportQueueEntry[];
  };
  register: FindingsReportDataset;
};
