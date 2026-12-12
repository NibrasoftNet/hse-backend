import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import winston, { type LoggerOptions } from 'winston';
import { utilities as nestWinstonModuleUtilities } from 'nest-winston';
import { ILoggerOptionService } from './logger.options-service.interface.js';
import type { AllConfigType } from '../config/config.type.js';

@Injectable()
export class LoggerOptionService implements ILoggerOptionService {
  constructor(private configService: ConfigService<AllConfigType>) {}

  createLogger(): LoggerOptions {
    const isDevelopment =
      this.configService.get('app.nodeEnv', { infer: true }) === 'development';
    const format = isDevelopment
      ? nestWinstonModuleUtilities.format.nestLike('HSE API', {
          colors: true,
          prettyPrint: true,
          appName: true,
        })
      : winston.format.json();

    return {
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stacks: true }),
        format,
      ),
      transports: [new winston.transports.Console()],
    };
  }
}
