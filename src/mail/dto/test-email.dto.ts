import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class TestEmailDto {
  @ApiProperty({ example: 'tester@example.com' })
  @IsEmail()
  email: string;
}
