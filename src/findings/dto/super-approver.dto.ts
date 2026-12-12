import { ApiProperty } from '@nestjs/swagger';

/**
 * A member of the client organization that may become the Super Approver of a
 * finding.
 *
 * The workflows only publish the details that the handover dialog needs, so
 * the administration attributes of the user stay inside the administration
 * area.
 */
export class SuperApproverDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}
