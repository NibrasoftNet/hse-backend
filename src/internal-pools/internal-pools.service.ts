import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { PoolSnapshotEntity } from './entities/pool-snapshot.entity.js';
import { FindingClaimAttemptEntity } from './entities/finding-claim-attempt.entity.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingAssignmentMode, FindingStatus } from '../findings/findings.enum.js';
import { User } from '../auth/entities/user.entity.js';
import type { RequestAccessContext } from '../access/access-context.service.js';

@Injectable()
export class InternalPoolsService {
  constructor(
    @InjectRepository(PoolSnapshotEntity)
    private readonly snapshotRepo: Repository<PoolSnapshotEntity>,
    @InjectRepository(FindingClaimAttemptEntity)
    private readonly claimAttemptRepo: Repository<FindingClaimAttemptEntity>,
    @InjectRepository(FindingEntity)
    private readonly findingsRepo: Repository<FindingEntity>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async getEligiblePoolMembers(): Promise<User[]> {
    return this.usersRepo.find({
      where: {
        poolIncluded: true,
        poolExcluded: false,
        active: true,
      },
    });
  }

  async createSnapshot(findingId: string): Promise<PoolSnapshotEntity> {
    const members = await this.getEligiblePoolMembers();
    const eligibleUserIds = members.map((m) => m.id);

    const snapshot = this.snapshotRepo.create({
      findingId,
      eligibleUserIds,
    });
    return this.snapshotRepo.save(snapshot);
  }

  async claimFinding(findingId: string, access: RequestAccessContext) {
    const finding = await this.findingsRepo.findOne({
      where: { id: findingId, organizationId: access.organizationId },
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (finding.assignmentMode !== FindingAssignmentMode.INTERNAL_POOL) {
      throw new BadRequestException('This finding is not assigned to the internal pool.');
    }

    if (finding.status !== FindingStatus.AWAITING_RESPONSE) {
      throw new BadRequestException('Finding is not available for claiming.');
    }

    const snapshot = await this.snapshotRepo.findOne({
      where: { findingId },
    });

    if (!snapshot || !snapshot.eligibleUserIds.includes(access.userId)) {
      await this.claimAttemptRepo.save(
        this.claimAttemptRepo.create({
          findingId,
          userId: access.userId,
          success: false,
          errorReason: 'User not eligible in pool snapshot.',
        }),
      );
      throw new BadRequestException('User is not eligible to claim this finding from the pool snapshot.');
    }

    // Check if already claimed successfully
    const existingSuccess = await this.claimAttemptRepo.findOne({
      where: { findingId, success: true },
    });

    if (existingSuccess) {
      await this.claimAttemptRepo.save(
        this.claimAttemptRepo.create({
          findingId,
          userId: access.userId,
          success: false,
          errorReason: 'Finding already claimed by another user.',
        }),
      );
      throw new BadRequestException('Finding has already been claimed.');
    }

    // Record success attempt
    const attempt = await this.claimAttemptRepo.save(
      this.claimAttemptRepo.create({
        findingId,
        userId: access.userId,
        success: true,
      }),
    );

    return {
      success: true,
      claimAttemptId: attempt.id,
      claimedBy: access.userId,
      message: 'Finding successfully claimed.',
    };
  }
}
