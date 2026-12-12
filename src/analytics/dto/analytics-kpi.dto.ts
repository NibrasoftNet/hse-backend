import { ApiProperty } from '@nestjs/swagger';

export class AnalyticsKpiDto {
  @ApiProperty()
  total: number;

  @ApiProperty()
  open: number;

  @ApiProperty()
  overdue: number;

  @ApiProperty()
  closed: number;

  @ApiProperty()
  pendingApproval: number;

  @ApiProperty()
  awaitingResponse: number;

  @ApiProperty()
  pendingVerification: number;

  @ApiProperty()
  extended: number;

  @ApiProperty()
  investigationRequired: number;
}
