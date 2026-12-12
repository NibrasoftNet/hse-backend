import { EntityHelperDto } from '@/utils/dtos/entity-helper.dto.js';
import { AutoMap } from '@automapper/classes';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FindingDto } from '@/findings/dto/finding.dto.js';
import { UserSummaryDto } from '@/auth/dto/user-summary.dto.js';
import { FindingLifecycleAttachmentDto } from './finding-lifecycle-attachment.dto.js';

export class FindingLifecycleDto extends EntityHelperDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  findingId: string;

  @ApiProperty({ type: () => FindingDto })
  @AutoMap(() => FindingDto)
  finding: FindingDto;

  @ApiProperty()
  @AutoMap()
  cycleNumber: number;

  @ApiProperty()
  @AutoMap()
  status: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  action: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  fromStatus: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  toStatus: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  correctiveAction: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  preventiveAction: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  @AutoMap(() => Date)
  completionTime: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  supervisorSignature: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  investigationReportFileId: string | null;

  @ApiProperty()
  @AutoMap()
  createdById: string;

  @ApiProperty({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  createdBy: UserSummaryDto;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  comment: string | null;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @AutoMap(() => Object)
  metadata: Record<string, unknown> | null;

  @ApiProperty({ type: () => [FindingLifecycleAttachmentDto] })
  @AutoMap(() => [FindingLifecycleAttachmentDto])
  attachments: FindingLifecycleAttachmentDto[];
}
