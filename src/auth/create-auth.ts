import { betterAuth } from 'better-auth';
import { Logger } from '@nestjs/common';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { bearer, openAPI, organization } from 'better-auth/plugins';
import { typeormAdapter } from '@hedystia/better-auth-typeorm';
import type { DataSource } from 'typeorm';
import { User } from './entities/user.entity.js';
import { wrapAuthErrorResponses } from './auth-error-response.js';
import type { AuthConfig } from './config/auth-config.type.js';
import { createOrganizationHooks } from './organization/organization.hooks.js';
import {
  organizationAccessControl,
  organizationRoles,
} from './organization/organization.permissions.js';
import {
  assertPublicEmailSignUpAllowed,
  canCreateOrganization,
} from './registration-policy.js';
import { invitationAuthPlugin } from '../invitations/invitation-auth-plugin.js';

export type AuthEmailHandler = (data: {
  user: { email: string; name: string };
  url: string;
  token: string;
}) => Promise<void>;

export type EmailVerificationHandler = AuthEmailHandler;
export type PasswordResetEmailHandler = AuthEmailHandler;

/**
 * Builds the Better Auth instance against the application's TypeORM
 * DataSource. The adapter stores Better Auth's tables through TypeORM.
 * Runtime schema sync is available only for isolated development tests.
 * Deployed environments create and update tables through migrations.
 */
export function createAuth(
  dataSource: DataSource,
  config: AuthConfig,
  options?: {
    sendVerificationEmail?: EmailVerificationHandler;
    sendPasswordResetEmail?: PasswordResetEmailHandler;
  },
) {
  const logger = new Logger('BetterAuth');
  const auth = betterAuth({
    appName: config.appName,
    baseURL: config.baseUrl,
    basePath: '/api/auth',
    secret: config.secret,
    trustedOrigins: config.trustedOrigins,
    advanced: config.cookieDomain
      ? {
          crossSubDomainCookies: {
            enabled: true,
            domain: config.cookieDomain,
          },
        }
      : undefined,
    database: typeormAdapter(dataSource, {
      enableSchemaSync: config.enableSchemaSync,
    }),
    user: {
      additionalFields: {
        active: { type: 'boolean', required: true, defaultValue: true },
        departmentFunction: { type: 'string', required: false },
        areaOfResponsibility: { type: 'string', required: false },
        certificationCompetency: { type: 'string', required: false },
        shiftRoster: { type: 'string', required: false },
        poolIncluded: { type: 'boolean', required: false, defaultValue: false },
        poolExcluded: { type: 'boolean', required: false, defaultValue: false },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await dataSource.getRepository(User).findOne({
              where: { id: session.userId },
            });
            if (user && !user.active) {
              throw new APIError('FORBIDDEN', {
                message: 'This account is deactivated.',
              });
            }
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url, token }) => {
        const account = await dataSource.getRepository(User).findOne({
          where: { id: user.id },
        });
        if (
          !account?.active ||
          !account.emailVerified ||
          !options?.sendPasswordResetEmail
        ) {
          return;
        }

        void options
          .sendPasswordResetEmail({
            user: { email: user.email, name: user.name },
            url,
            token,
          })
          .catch((error: unknown) => {
            logger.error(
              'Unable to send password reset email',
              error instanceof Error ? error.stack : String(error),
            );
          });
      },
    },
    // Registration happens through email invitations, which already prove
    // ownership of the address, so invited users are marked verified by the
    // invitation flow. Verification emails are therefore only sent on demand
    // through /api/auth/send-verification-email, not on sign-up.
    emailVerification: options?.sendVerificationEmail
      ? {
          sendVerificationEmail: options.sendVerificationEmail,
          sendOnSignUp: false,
        }
      : undefined,
    session: {
      expiresIn: 60 * 60 * 12,
      updateAge: 60 * 15,
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/sign-up/email') {
          assertPublicEmailSignUpAllowed(ctx.request);
        }
      }),
    },
    plugins: [
      invitationAuthPlugin(),
      // Exposes the session token for `Authorization: Bearer <token>` clients
      // such as Swagger UI, and returns it in the `set-auth-token` header.
      bearer(),
      // Generates the OpenAPI description of the Better Auth endpoints, which
      // is merged into the Nest Swagger document in `main.ts`.
      openAPI({ disableDefaultReference: true }),
      organization({
        ac: organizationAccessControl,
        roles: organizationRoles,
        allowUserToCreateOrganization: (user) =>
          canCreateOrganization(user, config.bootstrapAdminEmail),
        schema: {
          organization: {
            additionalFields: {
              type: {
                type: 'string',
                required: true,
                input: true,
              },
              active: {
                type: 'boolean',
                required: false,
                defaultValue: true,
                input: false,
              },
            },
          },
        },
        organizationHooks: createOrganizationHooks(dataSource),
      }),
    ],
  });

  // Better Auth writes its own error bodies; normalize them to the project
  // exception format used by the rest of the API.
  return wrapAuthErrorResponses(auth);
}
