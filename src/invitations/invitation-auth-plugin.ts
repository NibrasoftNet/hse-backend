import type { BetterAuthPlugin } from 'better-auth';

export function invitationAuthPlugin(): BetterAuthPlugin {
  return {
    id: 'project-invitation-schema',
    schema: {
      project_invitation: {
        modelName: 'project_invitation',
        fields: {
          id: { type: 'string', required: true },
          token: { type: 'string', required: true, unique: true },
          email: { type: 'string', required: true },
          organizationId: { type: 'string', required: true },
          role: { type: 'string', required: true },
          projectIds: { type: 'string', required: true },
          status: { type: 'string', required: true },
          expiresAt: { type: 'date', required: true },
          invitedById: { type: 'string', required: true },
          acceptedAt: { type: 'date', required: false },
        },
      },
      project_member: {
        modelName: 'project_member',
        fields: {
          id: { type: 'string', required: true },
          projectId: { type: 'string', required: true },
          userId: { type: 'string', required: true },
        },
      },
    },
  };
}
