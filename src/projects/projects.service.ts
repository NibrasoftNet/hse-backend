import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Organization } from '../auth/entities/organization.entity.js';
import {
  OrganizationRole,
  OrganizationType,
} from '../auth/organization/organization.constants.js';
import type { CreateProjectDto } from './dto/create-project.dto.js';
import type { UpdateProjectDto } from './dto/update-project.dto.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { ProjectEntity } from './entities/project.entity.js';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { projectsPaginationConfig } from './config/projects-pagination.config.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(ProjectEntity)
    private readonly projectsRepository: Repository<ProjectEntity>,
    @InjectRepository(Organization)
    private readonly organizationsRepository: Repository<Organization>,
    private readonly accessContext: AccessContextService,
  ) {}

  async create(dto: CreateProjectDto): Promise<ProjectEntity> {
    const { client, contractor } = await this.validateOrganizations(
      dto.clientId,
      dto.contractorId,
    );

    const project = this.projectsRepository.create({
      name: dto.name,
      description: dto.description ?? null,
      location: dto.location ?? null,
      active: dto.active ?? true,
      clientId: client.id,
      contractorId: contractor.id,
    });

    return this.projectsRepository.save(project);
  }

  findAll(context: RequestAccessContext): Promise<ProjectEntity[]> {
    // A platform Super Admin sees the full project catalogue so it can
    // administer projects across client and contractor organizations.
    if (context.roles.includes(OrganizationRole.SUPERADMIN)) {
      return this.projectsRepository.find({
        relations: { client: true, contractor: true },
        order: { createdAt: 'DESC' },
      });
    }

    return this.projectsRepository.find({
      where: [
        { clientId: context.organizationId },
        { contractorId: context.organizationId },
      ],
      relations: { client: true, contractor: true },
      order: { createdAt: 'DESC' },
    });
  }

  findAllPaginated(
    query: PaginateQuery,
    context: RequestAccessContext,
  ): Promise<Paginated<ProjectEntity>> {
    const where = context.roles.includes(OrganizationRole.SUPERADMIN)
      ? undefined
      : [
          { clientId: context.organizationId },
          { contractorId: context.organizationId },
        ];
    return paginate(query, this.projectsRepository, {
      ...projectsPaginationConfig,
      where,
    });
  }

  async findOne(
    id: string,
    context: RequestAccessContext,
  ): Promise<ProjectEntity> {
    const project = await this.projectsRepository.findOne({
      where: { id },
      relations: { client: true, contractor: true },
    });

    if (!project) {
      throw new NotFoundException(`Project ${id} was not found.`);
    }
    this.accessContext.assertProjectAccess(context, project);
    return project;
  }

  async update(
    id: string,
    dto: UpdateProjectDto,
    context: RequestAccessContext,
  ): Promise<ProjectEntity> {
    const project = await this.findOne(id, context);

    if (dto.clientId !== undefined || dto.contractorId !== undefined) {
      await this.validateOrganizations(
        dto.clientId ?? project.clientId,
        dto.contractorId ?? project.contractorId,
      );
    }

    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    if (dto.location !== undefined) project.location = dto.location;
    if (dto.active !== undefined) project.active = dto.active;
    if (dto.clientId !== undefined) project.clientId = dto.clientId;
    if (dto.contractorId !== undefined) {
      project.contractorId = dto.contractorId;
    }

    return this.projectsRepository.save(project);
  }

  async remove(id: string, context: RequestAccessContext): Promise<void> {
    const project = await this.findOne(id, context);
    await this.projectsRepository.softRemove(project);
  }

  private async validateOrganizations(
    clientId: string,
    contractorId: string,
  ): Promise<{ client: Organization; contractor: Organization }> {
    const [client, contractor] = await Promise.all([
      this.organizationsRepository.findOne({ where: { id: clientId } }),
      this.organizationsRepository.findOne({ where: { id: contractorId } }),
    ]);

    if (!client) {
      throw new NotFoundException(
        `Client organization ${clientId} was not found.`,
      );
    }

    if (!contractor) {
      throw new NotFoundException(
        `Contractor organization ${contractorId} was not found.`,
      );
    }

    if (!client.active || !contractor.active) {
      throw new BadRequestException(
        'Projects require active client and contractor organizations.',
      );
    }

    if (client.type !== OrganizationType.CLIENT) {
      throw new BadRequestException(
        'clientId must reference a client organization.',
      );
    }

    if (contractor.type !== OrganizationType.CONTRACTOR) {
      throw new BadRequestException(
        'contractorId must reference a contractor organization.',
      );
    }

    return { client, contractor };
  }
}
