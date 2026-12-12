import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../create-auth.js';

type AppAuth = ReturnType<typeof createAuth>;

/**
 * Merges Better Auth's generated OpenAPI schema into the Nest Swagger
 * document so register, sign-in, and organization endpoints can be exercised
 * from the same Swagger UI as the application routes.
 *
 * Better Auth describes its paths relative to its own base path
 * (`/api/auth`), so they are prefixed when merged.
 */
export async function mergeBetterAuthOpenApi(
  app: INestApplication,
  document: OpenAPIObject,
): Promise<OpenAPIObject> {
  const authService = app.get(AuthService) as AuthService<AppAuth>;
  const authDocument =
    (await authService.api.generateOpenAPISchema()) as unknown as OpenAPIObject;
  const basePath = authService.instance.options.basePath ?? '/api/auth';

  const paths: OpenAPIObject['paths'] = { ...document.paths };
  for (const [path, operations] of Object.entries(authDocument.paths)) {
    paths[`${basePath}${path}`] = operations;
  }

  const tags = [...(document.tags ?? [])];
  const knownTags = new Set(tags.map((tag) => tag.name));
  for (const tag of authDocument.tags ?? []) {
    if (!knownTags.has(tag.name)) {
      tags.push(tag);
      knownTags.add(tag.name);
    }
  }

  return {
    ...document,
    paths,
    tags,
    components: {
      ...document.components,
      schemas: {
        ...document.components?.schemas,
        ...authDocument.components?.schemas,
      },
      securitySchemes: {
        ...document.components?.securitySchemes,
        ...authDocument.components?.securitySchemes,
      },
    },
  };
}
