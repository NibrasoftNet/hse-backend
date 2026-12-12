import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsString,
  ValidateNested,
} from 'class-validator';

/** A single point of a freehand mark, in canvas coordinates. */
export class AnnotationPointDto {
  @ApiProperty()
  @IsNumber()
  x: number;

  @ApiProperty()
  @IsNumber()
  y: number;
}

/** One freehand mark drawn over an evidence photograph. */
export class AnnotationStrokeDto {
  @ApiProperty({ type: [AnnotationPointDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnnotationPointDto)
  points: AnnotationPointDto[];

  @ApiProperty()
  @IsString()
  color: string;

  @ApiProperty()
  @IsNumber()
  width: number;
}

/**
 * The annotation set stored with an evidence attachment.
 *
 * The strokes are coordinates, never a new image: the original photograph stays
 * untouched and the marks are redrawn on top of it at any size.
 */
export class UpdateAnnotationsDto {
  @ApiProperty({ type: [AnnotationStrokeDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AnnotationStrokeDto)
  strokes: AnnotationStrokeDto[];
}
