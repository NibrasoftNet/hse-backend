import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { useContainer } from 'class-validator';
import {
  ClassSerializerInterceptor,
  Logger,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common';
import {
  DocumentBuilder,
  ParameterObject,
  SwaggerModule,
} from '@nestjs/swagger';
import * as fs from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { AllConfigType } from './config/config.type.js';
import validationOptions from './utils/validation-options.js';
import { HttpExceptionFilter } from './utils/exceptions/http-exception.filter.js';
import { ResponseInterceptor } from './utils/interceptors/response.interceptor.js';
import { WinstonLoggerService } from './logger/winston-logger.service.js';
import { mergeBetterAuthOpenApi } from './auth/swagger/better-auth-openapi.js';
import { frontendDomains } from './auth/config/trusted-origins.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import helmet from 'helmet';
import { WorkerService } from 'nestjs-graphile-worker';
import { swaggerBasicAuth } from './utils/swagger-basic-auth.js';

const logger = new Logger('HSEBackend');

type CorsOrigin = boolean | string | RegExp | (string | RegExp)[];

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
    {
      bodyParser: false, // Required for Better Auth
    },
  );
  app.useLogger(app.get(WinstonLoggerService));
  useContainer(app.select(AppModule), {
    fallbackOnErrors: true, // fallbackOnErrors must be true
  });
  const configService = app.get(ConfigService<AllConfigType>);
  app.use(helmet());
  const allowedOrigins = new Set(
    [
      ...frontendDomains(),
      configService.getOrThrow('app.backendDomain', { infer: true }),
    ].filter((origin): origin is string => Boolean(origin)),
  );
  const corsOptions: CorsOptions = {
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
    credentials: true,
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: CorsOrigin) => void,
    ): void => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      logger.warn(`Blocked CORS origin: ${origin}`);
      callback(new Error('Not allowed by CORS'), false);
    },
  };
  app.enableCors(corsOptions);

  app.enableShutdownHooks();
  app.setGlobalPrefix(
    configService.getOrThrow('app.apiPrefix', { infer: true }),
    {
      exclude: ['/'],
    },
  );
  app.enableVersioning({
    type: VersioningType.URI,
  });
  app.useGlobalPipes(new ValidationPipe(validationOptions));
  app.useGlobalFilters(new HttpExceptionFilter(app.get(WinstonLoggerService)));
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
    new ResponseInterceptor(),
  );

  const options = new DocumentBuilder()
    .setTitle('HSE Findings Management API')
    .setDescription('Swagger docs')
    .setVersion('1.0')
    .addGlobalParameters({
      name: configService.getOrThrow('app.headerLanguage', { infer: true }),
      required: true,
      in: 'header',
      example: 'en',
    } as ParameterObject)
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'Session token',
        description:
          'Session token returned by /api/auth/sign-up/email or /api/auth/sign-in/email (also sent as the set-auth-token response header).',
      },
      'bearerAuth',
    )
    .addCookieAuth(
      'better-auth.session_token',
      {
        type: 'apiKey',
        in: 'cookie',
        description: 'Session cookie set by Better Auth on sign-in.',
      },
      'apiKeyCookie',
    )
    .build();

  const document = await mergeBetterAuthOpenApi(
    app,
    SwaggerModule.createDocument(app, options),
  );

  if (
    configService.getOrThrow('app.nodeEnv', { infer: true }) === 'production'
  ) {
    const docsAuth = swaggerBasicAuth(
      configService.getOrThrow('app.swaggerUsername', { infer: true }),
      configService.getOrThrow('app.swaggerPassword', { infer: true }),
    );
    app.use('/hse-docs', docsAuth);
    app.use('/hse-docs.json', docsAuth);
  }
  SwaggerModule.setup('hse-docs', app, document);
  app.use('/hse-docs.json', (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(document));
  });
  if (
    configService.getOrThrow('app.nodeEnv', { infer: true }) !== 'production'
  ) {
    fs.writeFileSync('./openapi.json', JSON.stringify(document, null, 2));
  }
  await app.listen(
    configService.getOrThrow('app.port', { infer: true }),
    configService.getOrThrow('app.host', { infer: true }),
    () => {
      logger.log(
        `${configService.getOrThrow('app.name', {
          infer: true,
        })} Server is listening to port ${configService.getOrThrow('app.port', {
          infer: true,
        })}...`,
      );
    },
  );

  if (process.env.NOTIFICATION_WORKER_ENABLED !== 'false') {
    try {
      await app.get(WorkerService).run();
      logger.log('Graphile Worker started for notification delivery.');
    } catch (error: unknown) {
      logger.error(
        `Graphile Worker failed to start: ${
          error instanceof Error ? error.message : String(error)
        }`,
        '',
        'Bootstrap',
      );
    }
  }
}
void bootstrap().catch((e) => {
  logger.error(`Error starting server, ${e}`, '', 'Bootstrap');
  throw e;
});
