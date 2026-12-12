import { ApiProperty } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';

/**
 * The public details of the party a finding is assigned to.
 *
 * Only the identifier and the name are published so the register can show the
 * contractor without exposing the rest of the organization record.
 */
export class FindingPartyDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  name: string;
}
