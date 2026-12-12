import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { OrganizationRole } from '../../auth/organization/organization.constants.js';

class PoolEligibilityDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 160)
  departmentFunction?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 160)
  areaOfResponsibility?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 160)
  certificationCompetency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 160)
  shiftRoster?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  poolIncluded?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  poolExcluded?: boolean;
}

export class CreateAdminUserDto extends PoolEligibilityDto {
  @ApiProperty()
  @IsString()
  @Length(2, 160)
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128)
  password: string;

  @ApiProperty()
  @IsString()
  organizationId: string;

  @ApiProperty({ enum: Object.values(OrganizationRole) })
  @IsIn(Object.values(OrganizationRole))
  role: string;
}

export class UpdateAdminUserDto extends PoolEligibilityDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 160)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  organizationId?: string;

  @ApiPropertyOptional({ enum: Object.values(OrganizationRole) })
  @IsOptional()
  @IsIn(Object.values(OrganizationRole))
  role?: string;
}

export class AdminUserQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  organizationId?: string;
}
