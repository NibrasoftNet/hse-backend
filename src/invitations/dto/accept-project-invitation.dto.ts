import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class AcceptProjectInvitationDto {
  @ApiProperty({ description: 'Token from the invitation email.' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    description:
      'Password for the account. For a new user this creates the account; for an existing user it must match their current password.',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ description: 'Display name for a new account.' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;
}
