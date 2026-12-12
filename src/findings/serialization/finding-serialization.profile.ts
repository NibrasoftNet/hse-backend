import { Injectable } from '@nestjs/common';
import {
  createMap,
  forMember,
  mapFrom,
  MappingProfile,
} from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { FindingEntity } from '../entities/finding.entity.js';
import { FindingCommentEntity } from '../entities/finding-comment.entity.js';
import { FindingAttachmentEntity } from '../entities/finding-attachment.entity.js';
import {
  FindingTargetHistoryEntity,
} from '../entities/finding-target-history.entity.js';
import { FindingLifecycleEntity } from '../../findings-lifecycle/entities/finding-lifecycle.entity.js';
import { Organization } from '../../auth/entities/organization.entity.js';
import {
  FindingAttachmentDto,
  FindingCommentDto,
  FindingDto,
  FindingResponseAttachmentDto,
  FindingResponseRevisionDto,
  FindingTargetHistoryDto,
  FindingWorkflowEventDto,
} from '../dto/finding.dto.js';
import { FindingPartyDto } from '../dto/finding-party.dto.js';

@Injectable()
export class FindingSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, FindingCommentEntity, FindingCommentDto);
      createMap(mapper, FindingAttachmentEntity, FindingAttachmentDto);
      createMap(mapper, FindingTargetHistoryEntity, FindingTargetHistoryDto);
      createMap(mapper, Organization, FindingPartyDto);
      createMap(
        mapper,
        FindingLifecycleEntity,
        FindingWorkflowEventDto,
        forMember(
          (destination: FindingWorkflowEventDto) => destination.actorId,
          mapFrom((source: FindingLifecycleEntity) => source.createdById),
        ),
      );

      createMap(
        mapper,
        FindingEntity,
        FindingDto,
        forMember(
          (destination: FindingDto) => destination.daysOpen,
          mapFrom((source: FindingEntity & { daysOpen?: number }) => source.daysOpen ?? 0),
        ),
        forMember(
          (destination: FindingDto) => destination.comments,
          mapFrom(
            (source: FindingEntity & { comments?: FindingCommentDto[] }) =>
              source.comments ?? [],
          ),
        ),
        forMember(
          (destination: FindingDto) => destination.workflowEvents,
          mapFrom(
            (
              source: FindingEntity & {
                workflowEvents?: FindingWorkflowEventDto[];
              },
            ) => source.workflowEvents ?? [],
          ),
        ),
        forMember(
          (destination: FindingDto) => destination.targetHistory,
          mapFrom(
            (
              source: FindingEntity & {
                targetHistory?: FindingTargetHistoryDto[];
              },
            ) => source.targetHistory ?? [],
          ),
        ),
        forMember(
          (destination: FindingDto) => destination.responseAttachments,
          mapFrom(
            (
              source: FindingEntity & {
                responseAttachments?: FindingResponseAttachmentDto[];
              },
            ) => source.responseAttachments ?? [],
          ),
        ),
        forMember(
          (destination: FindingDto) => destination.responseRevisions,
          mapFrom(
            (
              source: FindingEntity & {
                responseRevisions?: FindingResponseRevisionDto[];
              },
            ) => source.responseRevisions ?? [],
          ),
        ),
      );
    };
  }
}
