import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'QAFCO Plant Expansion' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    example: 'Expansion of the QAFCO production facility.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Mesaieed, Qatar' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ description: 'ID of the client organization.' })
  @IsString()
  @IsNotEmpty()
  clientId: string;

  @ApiProperty({ description: 'ID of the contractor organization.' })
  @IsString()
  @IsNotEmpty()
  contractorId: string;
}
