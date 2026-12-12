import { ApiProperty } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';

/**
 * The public details of a user.
 *
 * The full user record carries pool and roster attributes that stay inside the
 * administration area, so the workflows publish this summary instead.
 */
export class UserSummaryDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  name: string;

  @ApiProperty()
  @AutoMap()
  email: string;
}
