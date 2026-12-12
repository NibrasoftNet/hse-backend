import { Module } from '@nestjs/common';
import {LoggerOptionService} from "./logger.options.service.js";


@Module({
  providers: [LoggerOptionService],
  exports: [LoggerOptionService],
  imports: [],
})
export class LoggerOptionsModule {}
