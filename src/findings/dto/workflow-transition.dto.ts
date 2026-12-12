import { IsString, IsNotEmpty, MinLength, IsISO8601, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubmitFindingDto {
  @ApiPropertyOptional({ description: 'Optional submission comment' })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class ApproveFindingDto {
  @ApiProperty({ description: 'Electronic signature reference or name of approving officer' })
  @IsString()
  @IsNotEmpty()
  approverSignature: string;

  @ApiPropertyOptional({ description: 'Optional approval comment' })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class ReturnFindingDto {
  @ApiProperty({ description: 'Mandatory reason for returning finding' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Return reason must be provided.' })
  reason: string;
}

export class RejectFindingDto {
  @ApiProperty({ description: 'Mandatory rejection reason (at least 20 characters)' })
  @IsString()
  @IsNotEmpty()
  @MinLength(20, { message: 'Rejection reason must be at least 20 characters.' })
  reason: string;
}

export class WithdrawFindingDto {
  @ApiProperty({ description: 'Mandatory reason for withdrawal' })
  @IsString()
  @IsNotEmpty()
  @MinLength(10, { message: 'Withdrawal reason must be at least 10 characters.' })
  reason: string;
}

export class SubmitResponseDto {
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
}

export class RequestExtensionDto {
  @ApiProperty({ description: 'Requested new target date and time (ISO 8601)' })
  @IsISO8601()
  newTargetDateTime: string;

  @ApiProperty({ description: 'Reason / justification for extension request' })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  reason: string;
}

export class DecideExtensionDto {
  @ApiProperty({ description: 'Whether the extension is approved (true) or rejected (false)' })
  @IsBoolean()
  approved: boolean;

  @ApiProperty({ description: 'Mandatory comment explaining the extension decision' })
  @IsString()
  @IsNotEmpty()
  comment: string;
}

export class CloseFindingDto {
  @ApiProperty({ description: 'Preventive-action completion date/time (ISO 8601)' })
  @IsISO8601()
  preventiveCompletionTime: string;

  @ApiProperty({ description: 'Closure verification comments' })
  @IsString()
  @IsNotEmpty()
  comment: string;

  @ApiProperty({ description: 'Verifier signature reference or name' })
  @IsString()
  @IsNotEmpty()
  verifierSignature: string;
}
