import type { RequestAccessContext } from './access-context.service.js';

/**
 * The scope that decides which findings a caller may read.
 *
 * A client organization reads the findings it owns. A contractor reads the
 * findings assigned to its own organization, whatever organization raised
 * them, because the assignment is what makes the record actionable for the
 * contractor.
 */
export function findingScope(
  access: RequestAccessContext,
  id: string,
): { id: string; organizationId?: string; contractorId?: string } {
  if (access.contractorOrganizationId) {
    return { id, contractorId: access.contractorOrganizationId };
  }

  return { id, organizationId: access.organizationId };
}
