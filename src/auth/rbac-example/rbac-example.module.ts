import { Module } from '@nestjs/common';
import { RbacExampleController } from './rbac-example.controller.js';

@Module({
  controllers: [RbacExampleController],
})
export class RbacExampleModule {}
