/**
 * The origins the API accepts browser requests from.
 *
 * The workspace runs three frontends, each on its own port, so the configured
 * frontend domain may hold a comma-separated list. The first entry stays the
 * canonical frontend used for invitation links.
 */
export function frontendDomains(): string[] {
  return (process.env.FRONTEND_DOMAIN ?? 'http://localhost:4002')
    .split(',')
    .map((domain) => domain.trim())
    .filter(Boolean);
}

/** The canonical frontend, used for the links the API sends out. */
export function primaryFrontendDomain(): string {
  return frontendDomains()[0] ?? 'http://localhost:4002';
}

/** Every origin a browser request may come from. */
export function trustedOrigins(): string[] {
  const backendDomain = process.env.BACKEND_DOMAIN ?? 'http://localhost:5020';

  return [...new Set([...frontendDomains(), backendDomain])];
}
