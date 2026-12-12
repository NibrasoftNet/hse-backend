import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';
import { OrganizationType } from '../../auth/organization/organization.constants.js';

const ORGANIZATION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class CreateAdminOrganizationDto {
  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @Length(2, 160)
  name: string;

  @ApiProperty({ minLength: 2, maxLength: 100 })
  @IsString()
  @Length(2, 100)
  @Matches(ORGANIZATION_SLUG_PATTERN)
  slug: string;

  @ApiProperty({ enum: OrganizationType })
  @IsEnum(OrganizationType)
  type: OrganizationType;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Organization logo URL or stored file reference.' })
  @IsOptional()
  @IsString()
  logo?: string | null;
}

export class UpdateAdminOrganizationDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 160 })
  @IsOptional()
  @IsString()
  @Length(2, 160)
  name?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  @Matches(ORGANIZATION_SLUG_PATTERN)
  slug?: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Organization logo URL or stored file reference.' })
  @IsOptional()
  @IsString()
  logo?: string | null;
}
