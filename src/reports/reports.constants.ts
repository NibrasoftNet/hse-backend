export const REPORT_TIME_ZONE = 'Asia/Qatar';

export enum FindingsReportColumn {
  RECORD_NUMBER = 'recordNumber',
  FINDING_DATE_TIME = 'findingDateTime',
  FINDING_TYPE = 'findingType',
  CATEGORY = 'category',
  PLACE = 'place',
  CONTRACTOR = 'contractor',
  TARGET_DATE_TIME = 'targetDateTime',
  STATUS = 'status',
  DAYS_OPEN = 'daysOpen',
  OBSERVER = 'observer',
  APPROVER = 'approver',
}

export const DEFAULT_FINDINGS_REPORT_COLUMNS = [
  FindingsReportColumn.RECORD_NUMBER,
  FindingsReportColumn.FINDING_DATE_TIME,
  FindingsReportColumn.FINDING_TYPE,
  FindingsReportColumn.CATEGORY,
  FindingsReportColumn.PLACE,
  FindingsReportColumn.CONTRACTOR,
  FindingsReportColumn.TARGET_DATE_TIME,
  FindingsReportColumn.STATUS,
  FindingsReportColumn.DAYS_OPEN,
  FindingsReportColumn.OBSERVER,
  FindingsReportColumn.APPROVER,
] as const;

export const FINDINGS_REPORT_COLUMN_LABELS: Record<
  FindingsReportColumn,
  string
> = {
  [FindingsReportColumn.RECORD_NUMBER]: 'Record No.',
  [FindingsReportColumn.FINDING_DATE_TIME]: 'Date Raised',
  [FindingsReportColumn.FINDING_TYPE]: 'Finding Type',
  [FindingsReportColumn.CATEGORY]: 'Hazard Category',
  [FindingsReportColumn.PLACE]: 'Place of Finding',
  [FindingsReportColumn.CONTRACTOR]: 'Contractor',
  [FindingsReportColumn.TARGET_DATE_TIME]: 'Target Date',
  [FindingsReportColumn.STATUS]: 'Status',
  [FindingsReportColumn.DAYS_OPEN]: 'Days Open',
  [FindingsReportColumn.OBSERVER]: 'Recorded By',
  [FindingsReportColumn.APPROVER]: 'Approver',
};
