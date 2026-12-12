import { PartialType } from '@nestjs/swagger';
import { CreateFindingCategoryDto } from './create-finding-category.dto.js';

export class UpdateFindingCategoryDto extends PartialType(
  CreateFindingCategoryDto,
) {}
