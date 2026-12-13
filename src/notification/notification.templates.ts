import { NotificationEventType } from './notification.enum.js';

export interface NotificationTemplateData {
  findingNumber?: string;
  findingId?: string;
  description?: string;
  area?: string;
  targetDateTime?: string;
  reason?: string;
  actorName?: string;
  projectName?: string;
  claimStatus?: string;
  internalFinding?: boolean;
  deepLink?: string;
}

export interface NotificationContent {
  title: string;
  body: string;
  deepLink: string | null;
}

type Template = (data: NotificationTemplateData) => NotificationContent;

const findingLink = (data: NotificationTemplateData) =>
  data.deepLink ?? (data.findingId ? `/findings/${data.findingId}` : null);

const findingReference = (data: NotificationTemplateData) =>
  data.findingNumber ? `Finding ${data.findingNumber}` : 'A finding';

const contextLine = (data: NotificationTemplateData) =>
  [
    data.description,
    data.area,
    data.targetDateTime && `Due ${data.targetDateTime}`,
  ]
    .filter((value): value is string => Boolean(value))
    .join(' · ');

export const NOTIFICATION_TEMPLATES: Record<NotificationEventType, Template> = {
  [NotificationEventType.INT_DISPATCH]: (data) => ({
    title: `${findingReference(data)} is ready to claim`,
    body:
      contextLine(data) ||
      'An internal finding is available. Claim and respond before the target date.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_REMINDER_4H]: (data) => ({
    title: `${findingReference(data)} is due in 4 hours`,
    body:
      contextLine(data) ||
      'Claim and respond to the internal finding before the target date.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_ESCALATE_24H]: (data) => ({
    title: `${findingReference(data)} is overdue by 24 hours`,
    body: contextLine(data) || 'The internal response is 24 hours overdue.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_ESCALATE_48H]: (data) => ({
    title: `${findingReference(data)} is overdue by 48 hours`,
    body: contextLine(data) || 'The internal response is 48 hours overdue.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_CLAIMED]: (data) => ({
    title: `${findingReference(data)} was claimed`,
    body: `${data.actorName ?? 'A pool member'} claimed this finding.`,
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_CLAIM_FAILED]: (data) => ({
    title: `${findingReference(data)} could not be claimed`,
    body: data.claimStatus ?? 'Another pool member claimed this finding first.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_RETURNED]: (data) => ({
    title: `${findingReference(data)} was returned`,
    body: data.reason
      ? `Your response was returned: ${data.reason}`
      : 'Your response was returned for revision.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_REOPENED]: (data) => ({
    title: `${findingReference(data)} was reopened`,
    body:
      data.reason ??
      'The internal finding was reopened and can be claimed again.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_REASSIGNED]: (data) => ({
    title: `${findingReference(data)} was reassigned`,
    body: `${data.actorName ?? 'An Initiator'} assigned this finding to you.`,
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_OVERDUE]: (data) => ({
    title: `${findingReference(data)} is overdue`,
    body: contextLine(data) || 'The internal response target date has passed.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.INT_WITHDRAWN]: (data) => ({
    title: `${findingReference(data)} was withdrawn`,
    body: data.reason ?? 'The finding was withdrawn and needs no response.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_CREATED]: (data) => ({
    title: `${findingReference(data)} was assigned to you`,
    body: contextLine(data) || 'A new finding requires your response.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_APPROVED]: (data) => ({
    title: `${findingReference(data)} was approved`,
    body: data.internalFinding
      ? 'The finding is approved and ready for internal action.'
      : 'The finding is approved and now requires a contractor response.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_RETURNED]: (data) => ({
    title: `${findingReference(data)} was returned`,
    body: data.reason
      ? `Your response was returned: ${data.reason}`
      : 'Your response was returned for revision.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_RETURNED_TO_ISSUER]: (data) => ({
    title: `${findingReference(data)} was returned to the Issuer`,
    body: data.reason
      ? `The finding was returned for correction: ${data.reason}`
      : 'The finding was returned to the Issuer for correction.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_PENDING_APPROVAL]: (data) => ({
    title: `${findingReference(data)} is pending approval`,
    body: 'A new finding is waiting for your approval decision.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_APPROVAL_REMINDER_4H]: (data) => ({
    title: `${findingReference(data)} is still pending approval`,
    body: 'No approval action has been recorded within 4 hours.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_APPROVAL_ESCALATION_24H]: (data) => ({
    title: `${findingReference(data)} has awaited approval for 24 hours`,
    body: 'An approval decision is still required.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_APPROVAL_ESCALATION_48H]: (data) => ({
    title: `${findingReference(data)} has awaited approval for 48 hours`,
    body: 'This pending approval has been escalated to the assigned Super-Approver.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_PENDING_VERIFICATION]: (data) => ({
    title: `${findingReference(data)} is pending verification`,
    body: data.internalFinding
      ? 'An internal response is waiting for verification.'
      : 'A contractor response is waiting for verification.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_CONTRACTOR_REMINDER_48H]: (data) => ({
    title: `${findingReference(data)} is due in 48 hours`,
    body: 'Submit a response or request a target-date extension from the Issuer.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_CONTRACTOR_OVERDUE]: (data) => ({
    title: `${findingReference(data)} is overdue`,
    body: 'Submit a response or request a target-date extension from the Issuer.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_CLOSED]: (data) => ({
    title: `${findingReference(data)} was closed`,
    body: 'The finding is closed and no further action is required.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_REOPENED]: (data) => ({
    title: `${findingReference(data)} was reopened`,
    body: data.reason ?? 'The finding was reopened for further action.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_REJECTED]: (data) => ({
    title: `${findingReference(data)} was rejected`,
    body: data.reason
      ? `The finding was rejected: ${data.reason}`
      : 'The finding was rejected and is now terminal.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_WITHDRAWN]: (data) => ({
    title: `${findingReference(data)} was withdrawn`,
    body: data.reason ?? 'The finding was withdrawn and needs no response.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_EXTENSION_REQUESTED]: (data) => ({
    title: `${findingReference(data)} needs a target date decision`,
    body: data.reason
      ? `A target date extension was requested: ${data.reason}`
      : 'A target date extension was requested and waits for a decision.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.FINDING_EXTENSION_DECIDED]: (data) => ({
    title: `${findingReference(data)} extension was decided`,
    body: data.reason
      ? `The target date extension was decided: ${data.reason}`
      : 'The target date extension was decided.',
    deepLink: findingLink(data),
  }),
  [NotificationEventType.ACCOUNT_ACTIVATED]: (data) => ({
    title: 'Your QAFCO HSE account is active',
    body: data.projectName
      ? `You now have access to ${data.projectName}.`
      : 'You can sign in to the QAFCO HSE platform.',
    deepLink: data.deepLink ?? '/sign-in',
  }),
};

export function buildNotificationContent(
  type: NotificationEventType,
  data: NotificationTemplateData,
): NotificationContent {
  const template = NOTIFICATION_TEMPLATES[type];
  if (!template) {
    throw new Error(`Unsupported notification type: ${type}`);
  }
  return template(data);
}
