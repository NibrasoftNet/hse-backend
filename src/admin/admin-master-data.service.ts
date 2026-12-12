import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, type Repository } from 'typeorm';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { ProjectEntity } from '../projects/entities/project.entity.js';
import { AuditService } from './audit.service.js';
import { AreaEntity } from './entities/area.entity.js';
import {
  FindingMasterValueEntity,
  FindingMasterValueType,
} from './entities/finding-master-value.entity.js';
import type {
  CreateAreaDto,
  CreateProjectPhaseDto,
  UpdateAreaDto,
  UpdateProjectPhaseDto,
} from './dto/master-data-admin.dto.js';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { areasPaginationConfig } from './config/areas-pagination.config.js';
import { projectPhasesPaginationConfig } from './config/project-phases-pagination.config.js';

@Injectable()
export class AdminMasterDataService {
  constructor(
    @InjectRepository(AreaEntity)
    private readonly areas: Repository<AreaEntity>,
    @InjectRepository(FindingMasterValueEntity)
    private readonly values: Repository<FindingMasterValueEntity>,
    @InjectRepository(FindingEntity)
    private readonly findings: Repository<FindingEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projects: Repository<ProjectEntity>,
    private readonly audit: AuditService,
  ) {}

  listAreas() {
    return this.areas.find({
      relations: { parent: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }
  listAreasPaginated(query: PaginateQuery): Promise<Paginated<AreaEntity>> {
    return paginate(query, this.areas, areasPaginationConfig);
  }
  async getArea(id: string) {
    const area = await this.areas.findOne({
      where: { id },
      relations: { parent: true },
    });
    if (!area) throw new NotFoundException('Area not found.');
    return area;
  }

  async createArea(dto: CreateAreaDto, actor: string, endpoint?: string) {
    if (!dto.name.trim())
      throw new BadRequestException('Area name is required.');
    const project = await this.projects.findOne({
      where: { id: dto.projectId, active: true },
    });
    if (!project) {
      throw new NotFoundException('Active project not found.');
    }
    const parentId = dto.parentId ?? null;
    const parent = parentId ? await this.getArea(parentId) : null;
    if (parent && parent.projectId !== project.id) {
      throw new BadRequestException(
        'An Area and its parent must belong to the same project.',
      );
    }
    if (parent && (!parent.active || (await this.depth(parent)) >= 3))
      throw new BadRequestException(
        'Area hierarchy supports at most three levels and an active parent is required.',
      );
    await this.assertUniqueSibling(dto.name, parentId);
    const area = await this.areas.save(
      this.areas.create({
        name: dto.name.trim(),
        projectId: project.id,
        parentId,
        active: true,
        sortOrder: dto.sortOrder ?? 0,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
      }),
    );
    await this.auditArea(actor, 'created', area, endpoint);
    return area;
  }

  async updateArea(
    id: string,
    dto: UpdateAreaDto,
    actor: string,
    endpoint?: string,
  ) {
    const area = await this.getArea(id);
    const previous = {
      name: area.name,
      parentId: area.parentId,
      projectId: area.projectId,
      sortOrder: area.sortOrder,
      latitude: area.latitude,
      longitude: area.longitude,
    };
    const parentId = dto.parentId === undefined ? area.parentId : dto.parentId;
    if (dto.name !== undefined && !dto.name.trim())
      throw new BadRequestException('Area name is required.');
    if (parentId === id)
      throw new BadRequestException('An Area cannot be its own parent.');
    if (parentId) {
      const parent = await this.getArea(parentId);
      if (parent.projectId !== area.projectId) {
        throw new BadRequestException(
          'An Area and its parent must belong to the same project.',
        );
      }
      const parentChanged =
        dto.parentId !== undefined && parentId !== area.parentId;
      if (
        (parentChanged && !parent.active) ||
        (await this.isDescendant(parentId, id))
      )
        throw new BadRequestException(
          'Select an active parent outside this Area branch.',
        );
      const branchDepth = await this.maxDescendantDepth(id);
      if ((await this.depth(parent)) + branchDepth > 3)
        throw new BadRequestException(
          'Area hierarchy supports at most three levels.',
        );
    } else if ((await this.maxDescendantDepth(id)) > 3)
      throw new BadRequestException(
        'Area hierarchy supports at most three levels.',
      );
    await this.assertUniqueSibling(dto.name ?? area.name, parentId, id);
    Object.assign(area, {
      name: dto.name?.trim() ?? area.name,
      parentId,
      sortOrder: dto.sortOrder ?? area.sortOrder,
      latitude: dto.latitude === undefined ? area.latitude : dto.latitude,
      longitude: dto.longitude === undefined ? area.longitude : dto.longitude,
    });
    await this.areas.save(area);
    await this.audit.record({
      actorUserId: actor,
      action: 'area.updated',
      resourceType: 'area',
      resourceId: id,
      endpoint,
      payload: {
        previous,
        current: {
          name: area.name,
          parentId: area.parentId,
          projectId: area.projectId,
          sortOrder: area.sortOrder,
          latitude: area.latitude,
          longitude: area.longitude,
        },
      },
    });
    return this.getArea(id);
  }

  async deleteArea(id: string, actor: string, endpoint?: string) {
    const area = await this.getArea(id);
    const hasChildren = await this.areas.exists({ where: { parentId: id } });
    const referenced = await this.findings.exists({ where: { areaId: id } });
    if (hasChildren || referenced)
      throw new BadRequestException(
        'This Area has children or finding references. Deactivate it to preserve history.',
      );
    await this.areas.remove(area);
    await this.audit.record({
      actorUserId: actor,
      action: 'area.deleted',
      resourceType: 'area',
      resourceId: id,
      endpoint,
      payload: { name: area.name },
    });
    return { id, deleted: true };
  }

  async setAreaActive(
    id: string,
    active: boolean,
    actor: string,
    endpoint?: string,
  ) {
    const area = await this.getArea(id);
    const ids = await this.descendantIds(id);
    if (active && area.parentId) {
      const parent = await this.getArea(area.parentId);
      if (!parent.active)
        throw new BadRequestException('Activate the parent Area first.');
    }
    const targetIds = active ? [id] : [id, ...ids];
    const targets = await this.areas.findBy({ id: In(targetIds) });
    for (const target of targets) target.active = active;
    await this.areas.save(targets);
    await this.audit.record({
      actorUserId: actor,
      action: active ? 'area.activated' : 'area.deactivated',
      resourceType: 'area',
      resourceId: id,
      endpoint,
      payload: { affectedIds: targetIds },
    });
    return this.getArea(id);
  }

  listProjectPhases() {
    return this.values.find({
      where: { type: FindingMasterValueType.PROJECT_PHASE },
      order: { sortOrder: 'ASC', value: 'ASC' },
    });
  }
  listProjectPhasesPaginated(
    query: PaginateQuery,
  ): Promise<Paginated<FindingMasterValueEntity>> {
    return paginate(query, this.values, {
      ...projectPhasesPaginationConfig,
      where: { type: FindingMasterValueType.PROJECT_PHASE },
    });
  }
  async createProjectPhase(
    dto: CreateProjectPhaseDto,
    actor: string,
    endpoint?: string,
  ) {
    if (!dto.value.trim())
      throw new BadRequestException('Project Phase name is required.');
    await this.assertUniquePhase(dto.value);
    const phase = await this.values.save(
      this.values.create({
        type: FindingMasterValueType.PROJECT_PHASE,
        value: dto.value.trim(),
        sortOrder: dto.sortOrder ?? 0,
        active: true,
      }),
    );
    await this.auditPhase(actor, 'created', phase, endpoint);
    return phase;
  }
  async updateProjectPhase(
    id: string,
    dto: UpdateProjectPhaseDto,
    actor: string,
    endpoint?: string,
  ) {
    const phase = await this.getPhase(id);
    const previous = { value: phase.value, sortOrder: phase.sortOrder };
    if (dto.value !== undefined) {
      if (!dto.value.trim())
        throw new BadRequestException('Project Phase name is required.');
      await this.assertUniquePhase(dto.value, id);
      phase.value = dto.value.trim();
    }
    if (dto.sortOrder !== undefined) phase.sortOrder = dto.sortOrder;
    await this.values.save(phase);
    await this.audit.record({
      actorUserId: actor,
      action: 'project_phase.updated',
      resourceType: 'project_phase',
      resourceId: id,
      endpoint,
      payload: {
        previous,
        current: { value: phase.value, sortOrder: phase.sortOrder },
      },
    });
    return phase;
  }
  async deleteProjectPhase(id: string, actor: string, endpoint?: string) {
    const phase = await this.getPhase(id);
    if (await this.findings.exists({ where: { projectPhase: phase.value } }))
      throw new BadRequestException(
        'This phase is used by findings. Deactivate it to preserve historical records.',
      );
    await this.values.remove(phase);
    await this.audit.record({
      actorUserId: actor,
      action: 'project_phase.deleted',
      resourceType: 'project_phase',
      resourceId: id,
      endpoint,
      payload: { value: phase.value },
    });
    return { id, deleted: true };
  }
  async setProjectPhaseActive(
    id: string,
    active: boolean,
    actor: string,
    endpoint?: string,
  ) {
    const phase = await this.getPhase(id);
    phase.active = active;
    await this.values.save(phase);
    await this.audit.record({
      actorUserId: actor,
      action: active ? 'project_phase.activated' : 'project_phase.deactivated',
      resourceType: 'project_phase',
      resourceId: id,
      endpoint,
      payload: { value: phase.value },
    });
    return phase;
  }

  private async getPhase(id: string) {
    const phase = await this.values.findOne({
      where: { id, type: FindingMasterValueType.PROJECT_PHASE },
    });
    if (!phase) throw new NotFoundException('Project Phase not found.');
    return phase;
  }
  private async assertUniquePhase(value: string, excludeId?: string) {
    const phases = await this.listProjectPhases();
    if (
      phases.some(
        (p) =>
          p.id !== excludeId &&
          p.value.trim().toLowerCase() === value.trim().toLowerCase(),
      )
    )
      throw new BadRequestException('Project Phase names must be unique.');
  }
  private async assertUniqueSibling(
    name: string,
    parentId: string | null,
    excludeId?: string,
  ) {
    const siblings = await this.areas.find({
      where: { parentId: parentId ?? IsNull() },
    });
    if (
      siblings.some(
        (a) =>
          a.id !== excludeId &&
          a.name.trim().toLowerCase() === name.trim().toLowerCase(),
      )
    )
      throw new BadRequestException(
        'Area names must be unique under the same parent.',
      );
  }
  private async depth(area: AreaEntity): Promise<number> {
    let result = 1;
    let current = area;
    while (current.parentId) {
      current = await this.getArea(current.parentId);
      result++;
    }
    return result;
  }
  private async descendantIds(id: string): Promise<string[]> {
    const children = await this.areas.find({ where: { parentId: id } });
    const ids: string[] = [];
    for (const child of children)
      ids.push(child.id, ...(await this.descendantIds(child.id)));
    return ids;
  }
  private async maxDescendantDepth(id: string): Promise<number> {
    const children = await this.areas.find({ where: { parentId: id } });
    if (!children.length) return 1;
    return (
      1 +
      Math.max(
        ...(await Promise.all(
          children.map((child) => this.maxDescendantDepth(child.id)),
        )),
      )
    );
  }
  private async isDescendant(
    candidateId: string,
    ancestorId: string,
  ): Promise<boolean> {
    let current = await this.getArea(candidateId);
    while (current.parentId) {
      if (current.parentId === ancestorId) return true;
      current = await this.getArea(current.parentId);
    }
    return false;
  }
  private auditArea(
    actor: string,
    action: string,
    area: AreaEntity,
    endpoint?: string,
  ) {
    return this.audit.record({
      actorUserId: actor,
      action: `area.${action}`,
      resourceType: 'area',
      resourceId: area.id,
      endpoint,
      payload: {
        name: area.name,
        parentId: area.parentId,
        latitude: area.latitude,
        longitude: area.longitude,
      },
    });
  }
  private auditPhase(
    actor: string,
    action: string,
    phase: FindingMasterValueEntity,
    endpoint?: string,
  ) {
    return this.audit.record({
      actorUserId: actor,
      action: `project_phase.${action}`,
      resourceType: 'project_phase',
      resourceId: phase.id,
      endpoint,
      payload: { value: phase.value },
    });
  }
}
