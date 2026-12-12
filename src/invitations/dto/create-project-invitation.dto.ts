import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsString,
} from 'class-validator';
import { OrganizationRole } from '../../auth/organization/organization.constants.js';

export class CreateProjectInvitationDto {
  @ApiProperty({ example: 'engineer@contractor.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Organization the invitee will join (client or contractor).',
  })
  @IsString()
  @IsNotEmpty()
  organizationId: string;

  @ApiProperty({
    description:
      'Role assigned in that organization. Client: SUPERADMIN, INITIATOR, APPROVER. Contractor: CONTRACTOR.',
    enum: OrganizationRole,
    example: OrganizationRole.CONTRACTOR,
  })
  @IsString()
  @IsNotEmpty()
  role: OrganizationRole;

  @ApiProperty({
    description: 'Projects the invitee is assigned to (one or more).',
    type: [String],
    example: ['7b1c3f3e-6d2a-4f6a-9d3a-4b8f0f7a2a11'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  projectIds: string[];
}
