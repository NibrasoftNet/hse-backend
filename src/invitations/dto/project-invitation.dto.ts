import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { EntityHelperDto } from '@/utils/dtos/entity-helper.dto.js';
import { ProjectInvitationStatus } from "@/invitations/invitation.enum.js";

export class ProjectInvitationDto extends EntityHelperDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  token: string;

  @ApiProperty()
  @AutoMap()
  email: string;

  @ApiProperty()
  @AutoMap()
  organizationId: string;

  @ApiProperty()
  @AutoMap()
  role: string;

  @ApiProperty({ type: [String] })
  @AutoMap(() => String)
  projectIds: string[];

  @ApiProperty({ enum: ProjectInvitationStatus })
  @AutoMap()
  status: ProjectInvitationStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  @AutoMap()
  expiresAt: Date;

  @ApiProperty()
  @AutoMap()
  invitedById: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @AutoMap(() => Date)
  acceptedAt: Date | null;
}
