import { APIError } from 'better-auth/api';

export function assertPublicEmailSignUpAllowed(request?: Request): void {
  if (request) {
    throw new APIError('FORBIDDEN', {
      message:
        'Public account registration is disabled. Use a valid invitation instead.',
    });
  }
}

export function canCreateOrganization(
  user: { email?: string | null },
  bootstrapAdminEmail?: string,
): boolean {
  if (!bootstrapAdminEmail || !user.email) {
    return false;
  }

  return user.email.toLowerCase() === bootstrapAdminEmail.toLowerCase();
}
