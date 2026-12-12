import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { FileDto } from '../../files/dto/file.dto.js';

export class FindingLifecycleAttachmentDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  lifecycleId: string;

  @ApiProperty()
  @AutoMap()
  fileId: string;

  @ApiProperty({ type: () => FileDto })
  @AutoMap(() => FileDto)
  file: FileDto;

  @ApiProperty()
  @AutoMap()
  purpose: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  checksum: string | null;

  @ApiProperty()
  @AutoMap()
  visibility: string;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @AutoMap(() => Object)
  annotations: Record<string, unknown> | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  uploadedById: string | null;

  @ApiProperty()
  @AutoMap(() => Date)
  createdAt: Date;
}
