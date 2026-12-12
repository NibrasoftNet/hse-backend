import { Inject, Injectable, type LoggerService } from '@nestjs/common';
import { Logger } from 'winston';
import {
  WINSTON_MODULE_NEST_PROVIDER,
  WINSTON_MODULE_PROVIDER,
} from 'nest-winston';

export type LogContext = Record<string, unknown>;

@Injectable()
export class WinstonLoggerService implements LoggerService {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: Logger,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly loggerWithProfile: Logger,
  ) {}

  log(description: string, data?: LogContext): void {
    this.logger.log(description, { data });
  }

  fatal(description: string, data?: LogContext): void {
    this.logger.error(description, { data, level: 'fatal' });
  }

  verbose(description: string, data?: LogContext): void {
    this.logger.verbose(description, { data });
  }

  info(description: string, data?: LogContext): void {
    this.logger.log('📢 ' + description, { data });
  }

  debug(description: string, data?: LogContext): void {
    this.logger.debug('🐞 ' + description, { data });
  }

  warn(description: string, data?: LogContext): void {
    this.logger.warn('⚠️ ' + description, { data });
  }

  error(description: string, data?: LogContext): void {
    this.logger.error('❌ ' + description, { data });
  }

  watch(description: string, data: LogContext): () => void {
    this.loggerWithProfile.profile('⏱️ ' + description, data);

    return () => {
      this.loggerWithProfile.profile('⏱️ ' + description, data);
    };
  }
}
