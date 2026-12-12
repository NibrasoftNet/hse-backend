import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM registration token from the browser or app.' })
  @IsString()
  @MinLength(10)
  @MaxLength(4096)
  token: string;

  @ApiPropertyOptional({ enum: ['WEB', 'ANDROID', 'IOS'], default: 'WEB' })
  @IsOptional()
  @IsIn(['WEB', 'ANDROID', 'IOS'])
  platform?: string;
}
