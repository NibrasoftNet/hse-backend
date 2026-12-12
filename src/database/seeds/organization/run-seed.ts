import 'reflect-metadata';
import { AppDataSource } from '../../data-source.js';
import { auth } from '../../../auth.js';
import { Organization } from '../../../auth/entities/organization.entity.js';
import { User } from '../../../auth/entities/user.entity.js';
import {
  ORGANIZATION_CREATOR_ROLE,
  OrganizationRole,
  OrganizationType,
} from '../../../auth/organization/organization.constants.js';

/**
 * Seeds the two organizations used by the HSE application:
 *
 * - Qatar Fertiliser Company (QAFCO), a client organization whose creator is
 *   also its SUPERADMIN.
 * - Consolidated Contractors Company (CCC), a contractor organization.
 *
 * Run with `pnpm seed:organizations`. The seed is idempotent: existing users
 * and organizations (matched by email/slug) are reused instead of duplicated.
 */

const SUPERADMIN_EMAIL =
  process.env.SEED_SUPERADMIN_EMAIL ?? 'superadmin@qafco.com';
const SUPERADMIN_PASSWORD =
  process.env.SEED_SUPERADMIN_PASSWORD ??
  (process.env.NODE_ENV === 'production' ? undefined : 'ChangeMe123!');

if (!SUPERADMIN_PASSWORD) {
  throw new Error(
    'SEED_SUPERADMIN_PASSWORD is required when running the organization seed in production.',
  );
}
const SUPERADMIN_NAME = process.env.SEED_SUPERADMIN_NAME ?? 'QAFCO Super Admin';

const QAFCO = {
  name: 'Qatar Fertiliser Company (QAFCO)',
  slug: 'qafco',
  type: OrganizationType.CLIENT,
} as const;

const CCC = {
  name: 'Consolidated Contractors Company (CCC)',
  slug: 'ccc',
  type: OrganizationType.CONTRACTOR,
} as const;

function sessionCookies(headers: Headers): { cookie: string } {
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');

  if (!cookie) {
    throw new Error('Better Auth did not return a session cookie.');
  }

  return { cookie };
}

async function signUpOrSignIn(): Promise<{
  userId: string;
  headers: { cookie: string };
}> {
  const existingUser = await AppDataSource.getRepository(User).findOne({
    where: { email: SUPERADMIN_EMAIL },
  });

  if (existingUser) {
    await AppDataSource.getRepository(User).update(existingUser.id, {
      emailVerified: true,
    });
    const signIn = await auth.api.signInEmail({
      body: { email: SUPERADMIN_EMAIL, password: SUPERADMIN_PASSWORD },
      returnHeaders: true,
    });

    return {
      userId: existingUser.id,
      headers: sessionCookies(signIn.headers),
    };
  }

  const signUp = await auth.api.signUpEmail({
    body: {
      email: SUPERADMIN_EMAIL,
      password: SUPERADMIN_PASSWORD,
      name: SUPERADMIN_NAME,
    },
  });

  await AppDataSource.getRepository(User).update(signUp.user.id, {
    emailVerified: true,
  });
  const signIn = await auth.api.signInEmail({
    body: { email: SUPERADMIN_EMAIL, password: SUPERADMIN_PASSWORD },
    returnHeaders: true,
  });

  return {
    userId: signUp.user.id,
    headers: sessionCookies(signIn.headers),
  };
}

async function findOrganization(slug: string): Promise<Organization | null> {
  return AppDataSource.getRepository(Organization).findOne({
    where: { slug },
  });
}

async function promoteCreatorToSuperadmin(
  organizationId: string,
  userId: string,
  headers: { cookie: string },
): Promise<void> {
  const { members } = await auth.api.listMembers({
    query: { organizationId },
    headers,
  });

  const creator = members.find((member) => member.userId === userId);
  if (!creator) {
    throw new Error(
      `User ${userId} is not a member of organization ${organizationId}.`,
    );
  }

  await auth.api.updateMemberRole({
    body: {
      memberId: creator.id,
      organizationId,
      role: `${ORGANIZATION_CREATOR_ROLE},${OrganizationRole.SUPERADMIN}`,
    },
    headers,
  });
}

async function seed(): Promise<void> {
  await AppDataSource.initialize();

  const { userId, headers } = await signUpOrSignIn();
  // Seeded accounts are trusted, so they must be able to sign in while
  // requireEmailVerification is enabled.
  await AppDataSource.getRepository(User).update(userId, {
    emailVerified: true,
  });
  console.log(`Super admin: ${SUPERADMIN_EMAIL} (${userId})`);

  const qafco = await findOrganization(QAFCO.slug);
  if (qafco) {
    console.log(`Organization ${QAFCO.name} already exists (${qafco.id}).`);
    await promoteCreatorToSuperadmin(qafco.id, userId, headers);
    console.log('Ensured the QAFCO creator has the SUPERADMIN role.');
  } else {
    const created = await auth.api.createOrganization({
      body: { name: QAFCO.name, slug: QAFCO.slug, type: QAFCO.type },
      headers,
    });
    await promoteCreatorToSuperadmin(created.id, userId, headers);
    console.log(
      `Created ${QAFCO.name} (${created.id}) with a SUPERADMIN creator.`,
    );
  }

  const ccc = await findOrganization(CCC.slug);
  if (ccc) {
    console.log(`Organization ${CCC.name} already exists (${ccc.id}).`);
  } else {
    const created = await auth.api.createOrganization({
      body: { name: CCC.name, slug: CCC.slug, type: CCC.type },
      headers,
    });
    console.log(`Created ${CCC.name} (${created.id}).`);
  }
}

seed()
  .then(async () => {
    await AppDataSource.destroy();
    console.log('Organization seed completed.');
  })
  .catch(async (error: unknown) => {
    console.error('Organization seed failed:', error);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exitCode = 1;
  });
