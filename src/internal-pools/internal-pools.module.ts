import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InternalPoolsController } from './internal-pools.controller.js';
import { InternalPoolsService } from './internal-pools.service.js';
import { PoolSnapshotEntity } from './entities/pool-snapshot.entity.js';
import { FindingClaimAttemptEntity } from './entities/finding-claim-attempt.entity.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { AccessModule } from '../access/access.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PoolSnapshotEntity,
      FindingClaimAttemptEntity,
      FindingEntity,
      User,
    ]),
    AccessModule,
  ],
  controllers: [InternalPoolsController],
  providers: [InternalPoolsService],
  exports: [InternalPoolsService],
})
export class InternalPoolsModule {}
