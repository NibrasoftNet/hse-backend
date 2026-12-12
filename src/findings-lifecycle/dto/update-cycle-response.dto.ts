import { PartialType } from '@nestjs/swagger';
import { CreateCycleResponseDto } from './create-cycle-response.dto.js';

export class UpdateCycleResponseDto extends PartialType(CreateCycleResponseDto) {}
