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
  drafts: number;

  @ApiProperty()
  pendingApproval: number;

  @ApiProperty()
  returnedToInitiator: number;

  @ApiProperty()
  awaitingResponse: number;

  @ApiProperty()
  returnedToContractor: number;

  @ApiProperty()
  pendingVerification: number;

  @ApiProperty()
  extended: number;

  @ApiProperty()
  investigationRequired: number;
}
