import { AutoMap } from '@automapper/classes';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FileDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  mimeType: string;

  @ApiPropertyOptional({
    description: 'Name of the file as it was uploaded',
    type: String,
    nullable: true,
  })
  @AutoMap(() => String)
  originalName: string | null;

  @ApiPropertyOptional({
    description: 'Size of the file in bytes',
    type: Number,
    nullable: true,
  })
  @AutoMap(() => Number)
  size: number | null;
}
