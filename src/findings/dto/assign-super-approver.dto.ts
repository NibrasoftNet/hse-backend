import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignSuperApproverDto {
  @ApiProperty({
    description:
      'Identifier of the Approver that becomes the Super Approver of the finding',
  })
  @IsString()
  @IsNotEmpty()
  superApproverId: string;

  @ApiPropertyOptional({
    description: 'Optional comment explaining the handover',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  comment?: string;
}
