import { Global, Module } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import { WinstonLoggerService } from './winston-logger.service.js';
import { LoggerOptionService } from './logger.options.service.js';
import { LoggerOptionsModule } from './logger.options.module.js';

@Global()
@Module({
  providers: [WinstonLoggerService],
  exports: [WinstonLoggerService],
  controllers: [],
  imports: [
    WinstonModule.forRootAsync({
      inject: [LoggerOptionService],
      imports: [LoggerOptionsModule],
      useFactory: (loggerOptionService: LoggerOptionService) =>
        loggerOptionService.createLogger(),
    }),
  ],
})
export class WinstonLoggerModule {}
