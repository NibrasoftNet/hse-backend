import { IsString, IsNotEmpty, IsISO8601, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCycleResponseDto {
  @ApiProperty({ description: 'Corrective action taken explanation' })
  @IsString()
  @IsNotEmpty()
  correctiveAction: string;

  @ApiProperty({ description: 'Preventive action taken explanation' })
  @IsString()
  @IsNotEmpty()
  preventiveAction: string;

  @ApiProperty({ description: 'Completion date and time (ISO 8601)' })
  @IsISO8601()
  completionTime: string;

  @ApiProperty({ description: 'Supervisor signature reference or name' })
  @IsString()
  @IsNotEmpty()
  supervisorSignature: string;

  @ApiPropertyOptional({ description: 'Investigation report file UUID if investigation required' })
  @IsOptional()
  @IsUUID()
  investigationReportFileId?: string;

  @ApiPropertyOptional({ description: 'Additional comments or remarks for this response cycle' })
  @IsOptional()
  @IsString()
  comment?: string;
}
