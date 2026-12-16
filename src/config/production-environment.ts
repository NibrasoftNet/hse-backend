import { isEmail } from 'class-validator';

const requiredProductionVariables = [
  'APP_NAME',
  'APP_HOST',
  'APP_PORT',
  'API_PREFIX',
  'FRONTEND_DOMAIN',
  'CLIENT_FRONTEND_URL',
  'CONTRACTOR_FRONTEND_URL',
  'BACKEND_DOMAIN',
  'BETTER_AUTH_URL',
  'AUTH_COOKIE_DOMAIN',
  'SEED_SUPERADMIN_EMAIL',
  'SEED_SUPERADMIN_NAME',
  'SEED_SUPERADMIN_PASSWORD',
  'SEED_PROJECT_CONTRACTOR_SLUG',
  'SWAGGER_USERNAME',
  'SWAGGER_PASSWORD',
  'DATABASE_TYPE',
  'DATABASE_HOST',
  'DATABASE_PORT',
  'DATABASE_USERNAME',
  'DATABASE_PASSWORD',
  'DATABASE_NAME',
  'DATABASE_SYNCHRONIZE',
  'ACCESS_KEY_ID',
  'SECRET_ACCESS_KEY',
  'AWS_DEFAULT_S3_BUCKET',
  'AWS_S3_REGION',
  'AWS_S3_ENDPOINT',
  'MAIL_TRANSPORT',
  'MAIL_HOST',
  'MAIL_PORT',
  'MAIL_USER',
  'MAIL_PASSWORD',
  'MAIL_SECURE',
  'MAIL_REQUIRE_TLS',
  'MAIL_FROM',
] as const;

const placeholderPattern =
  /replace[-_ ]with|change[-_ ]me|example\.(com|net|org|local)/i;

export function assertProductionEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (env.NODE_ENV !== 'production') {
    return;
  }

  const missingOrPlaceholder: string[] = requiredProductionVariables.filter(
    (name) => {
      const value = env[name]?.trim();
      return !value || placeholderPattern.test(value);
    },
  );

  const authSecret = env.BETTER_AUTH_SECRET ?? env.AUTH_JWT_SECRET;
  if (!authSecret?.trim() || placeholderPattern.test(authSecret)) {
    missingOrPlaceholder.push('BETTER_AUTH_SECRET or AUTH_JWT_SECRET');
  }

  if (missingOrPlaceholder.length > 0) {
    throw new Error(
      `Production environment variables must be set to real values: ${missingOrPlaceholder.join(', ')}.`,
    );
  }

  if (!authSecret || authSecret.length < 32) {
    throw new Error(
      'BETTER_AUTH_SECRET or AUTH_JWT_SECRET must be at least 32 characters in production.',
    );
  }
  if (env.SWAGGER_PASSWORD!.length < 16) {
    throw new Error(
      'SWAGGER_PASSWORD must be at least 16 characters in production.',
    );
  }
  if (env.APP_HOST !== '0.0.0.0') {
    throw new Error('APP_HOST must be 0.0.0.0 for the production container.');
  }
  if (env.DATABASE_TYPE !== 'postgres') {
    throw new Error('DATABASE_TYPE must be postgres in production.');
  }
  const databasePort = Number(env.DATABASE_PORT);
  if (
    !Number.isInteger(databasePort) ||
    databasePort < 1 ||
    databasePort > 65535
  ) {
    throw new Error('DATABASE_PORT must be an integer between 1 and 65535.');
  }
  if (env.DATABASE_SYNCHRONIZE !== 'false') {
    throw new Error('DATABASE_SYNCHRONIZE must be false in production.');
  }
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(env.DATABASE_HOST!)) {
    throw new Error('DATABASE_HOST must not point to localhost in production.');
  }
  if (env.MAIL_TRANSPORT !== 'smtp') {
    throw new Error('MAIL_TRANSPORT must be smtp in production.');
  }
  if (env.MAIL_HOST!.toLowerCase() !== 'smtp.gmail.com') {
    throw new Error(
      'MAIL_HOST must be smtp.gmail.com for the configured Gmail SMTP transport.',
    );
  }
  const fromAddress = env.MAIL_FROM!.match(/<([^<>]+)>/)?.[1] ?? env.MAIL_FROM!;
  if (!isEmail(env.MAIL_USER!) || !isEmail(fromAddress)) {
    throw new Error(
      'MAIL_USER and MAIL_FROM must contain valid email addresses.',
    );
  }
  if (!isEmail(env.SEED_SUPERADMIN_EMAIL!)) {
    throw new Error('SEED_SUPERADMIN_EMAIL must be a valid email address.');
  }
  if (env.SEED_SUPERADMIN_PASSWORD!.length < 12) {
    throw new Error(
      'SEED_SUPERADMIN_PASSWORD must be at least 12 characters in production.',
    );
  }

  const mailPort = env.MAIL_PORT;
  const mailTlsIsValid =
    (mailPort === '587' &&
      env.MAIL_SECURE === 'false' &&
      env.MAIL_REQUIRE_TLS === 'true') ||
    (mailPort === '465' && env.MAIL_SECURE === 'true');
  if (!mailTlsIsValid) {
    throw new Error(
      'Gmail SMTP must use port 587 with required STARTTLS or port 465 with implicit TLS.',
    );
  }

  const frontendOrigins = env
    .FRONTEND_DOMAIN!.split(',')
    .map((origin) => origin.trim());
  for (const origin of frontendOrigins) {
    const parsedOrigin = parseHttpsUrl(origin, 'FRONTEND_DOMAIN');
    if (parsedOrigin.origin !== origin) {
      throw new Error(
        'FRONTEND_DOMAIN must contain HTTPS origins without paths.',
      );
    }
  }

  const backendDomain = parseHttpsUrl(env.BACKEND_DOMAIN!, 'BACKEND_DOMAIN');
  if (backendDomain.origin !== env.BACKEND_DOMAIN) {
    throw new Error('BACKEND_DOMAIN must be an HTTPS origin without a path.');
  }

  const authUrl = parseHttpsUrl(env.BETTER_AUTH_URL!, 'BETTER_AUTH_URL');
  if (authUrl.origin !== backendDomain.origin) {
    throw new Error('BETTER_AUTH_URL must use the BACKEND_DOMAIN origin.');
  }

  const cookieDomain = env.AUTH_COOKIE_DOMAIN!.toLowerCase();
  if (
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(
      cookieDomain,
    )
  ) {
    throw new Error('AUTH_COOKIE_DOMAIN must be a valid parent domain.');
  }

  const applicationHosts = [
    backendDomain.hostname,
    ...frontendOrigins.map((origin) => new URL(origin).hostname),
    new URL(env.CLIENT_FRONTEND_URL!).hostname,
    new URL(env.CONTRACTOR_FRONTEND_URL!).hostname,
  ];
  if (
    applicationHosts.some(
      (hostname) =>
        hostname !== cookieDomain && !hostname.endsWith(`.${cookieDomain}`),
    )
  ) {
    throw new Error(
      'AUTH_COOKIE_DOMAIN must be a parent domain of BACKEND_DOMAIN and all frontend domains.',
    );
  }

  parseHttpsUrl(env.CLIENT_FRONTEND_URL!, 'CLIENT_FRONTEND_URL');
  parseHttpsUrl(env.CONTRACTOR_FRONTEND_URL!, 'CONTRACTOR_FRONTEND_URL');

  const storageEndpoint = parseHttpsUrl(
    env.AWS_S3_ENDPOINT!,
    'AWS_S3_ENDPOINT',
  );
  if (
    storageEndpoint.username ||
    storageEndpoint.password ||
    storageEndpoint.search ||
    storageEndpoint.hash
  ) {
    throw new Error(
      'AWS_S3_ENDPOINT must not include credentials, a query, or a fragment.',
    );
  }
}

function parseHttpsUrl(value: string, name: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid HTTPS URL.`);
  }

  if (url.protocol !== 'https:') {
    throw new Error(`${name} must use HTTPS in production.`);
  }

  return url;
}
