import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AuditService } from '../admin/audit.service.js';
import {
  FindingCategoryEntity,
  FindingCategoryType,
} from './entities/finding-category.entity.js';
import type {
  CreateFindingCategoryDto,
} from './dto/create-finding-category.dto.js';
import type {
  UpdateFindingCategoryDto,
} from './dto/update-finding-category.dto.js';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { categoriesPaginationConfig } from './config/categories-pagination.config.js';

@Injectable()
export class FindingsCategoriesService {
  constructor(
    @InjectRepository(FindingCategoryEntity)
    private readonly categoriesRepository: Repository<FindingCategoryEntity>,
    private readonly auditService: AuditService,
  ) {}

  list(): Promise<FindingCategoryEntity[]> {
    return this.categoriesRepository.find({
      relations: { parent: true },
      order: { type: 'ASC', sortOrder: 'ASC', name: 'ASC' },
    });
  }

  listPaginated(query: PaginateQuery): Promise<Paginated<FindingCategoryEntity>> {
    return paginate(query, this.categoriesRepository, categoriesPaginationConfig);
  }

  async findOne(id: string): Promise<FindingCategoryEntity> {
    const category = await this.categoriesRepository.findOne({
      where: { id },
      relations: { parent: true },
    });
    if (!category) {
      throw new NotFoundException('Finding category not found.');
    }
    return category;
  }

  async create(
    dto: CreateFindingCategoryDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<FindingCategoryEntity> {
    const parent = dto.parentId ? await this.findOne(dto.parentId) : null;
    this.assertParent(dto.type, parent);

    const category = await this.categoriesRepository.save(
      this.categoriesRepository.create({
        name: dto.name,
        slug: dto.slug,
        type: dto.type,
        parentId: parent?.id ?? null,
        sortOrder: dto.sortOrder ?? 0,
        active: dto.active ?? true,
      }),
    );

    await this.auditService.record({
      actorUserId,
      action: 'findings_category.created',
      resourceType: 'finding_category',
      resourceId: category.id,
      endpoint,
      payload: { type: category.type, parentId: category.parentId },
    });

    return category;
  }

  async update(
    id: string,
    dto: UpdateFindingCategoryDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<FindingCategoryEntity> {
    const category = await this.findOne(id);
    const previous = {
      name: category.name,
      slug: category.slug,
      type: category.type,
      parentId: category.parentId,
      sortOrder: category.sortOrder,
    };

    const parent = dto.parentId ? await this.findOne(dto.parentId) : null;
    this.assertParent(dto.type ?? category.type, parent);

    Object.assign(category, {
      name: dto.name ?? category.name,
      slug: dto.slug ?? category.slug,
      type: dto.type ?? category.type,
      parentId:
        dto.parentId === undefined ? category.parentId : (parent?.id ?? null),
      sortOrder: dto.sortOrder ?? category.sortOrder,
      active: dto.active ?? category.active,
    });
    await this.categoriesRepository.save(category);

    await this.auditService.record({
      actorUserId,
      action: 'findings_category.updated',
      resourceType: 'finding_category',
      resourceId: id,
      endpoint,
      payload: { previous, current: category },
    });

    return category;
  }

  async setActive(
    id: string,
    active: boolean,
    actorUserId: string,
    endpoint?: string,
  ): Promise<FindingCategoryEntity> {
    const category = await this.findOne(id);
    const previousActive = category.active;
    category.active = active;
    await this.categoriesRepository.save(category);

    await this.auditService.record({
      actorUserId,
      action: active
        ? 'findings_category.activated'
        : 'findings_category.deactivated',
      resourceType: 'finding_category',
      resourceId: id,
      endpoint,
      payload: { previousActive, newActive: active },
    });

    return category;
  }

  private assertParent(
    type: FindingCategoryType,
    parent: FindingCategoryEntity | null,
  ): void {
    if (!parent) {
      return;
    }
    if (parent.type !== type) {
      throw new BadRequestException(
        'Finding category subcategory must share the same type as its parent.',
      );
    }
  }
}
