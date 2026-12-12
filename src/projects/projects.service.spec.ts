import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import { Organization } from '../auth/entities/organization.entity.js';
import { OrganizationType } from '../auth/organization/organization.constants.js';
import { ProjectEntity } from './entities/project.entity.js';
import { ProjectsService } from './projects.service.js';
import type { RequestAccessContext } from '../access/access-context.service.js';

const client = {
  id: 'client-id',
  type: OrganizationType.CLIENT,
} as Organization;

const contractor = {
  id: 'contractor-id',
  type: OrganizationType.CONTRACTOR,
} as Organization;

const access: RequestAccessContext = {
  userId: 'user-id',
  organizationId: client.id,
  organizationType: OrganizationType.CLIENT,
  roles: ['INITIATOR'],
  contractorOrganizationId: null,
};

function createProjectsRepository() {
  return {
    create: vi.fn((input: Partial<ProjectEntity>) => input as ProjectEntity),
    save: vi.fn(async (project: ProjectEntity) => project),
    find: vi.fn(),
    findOne: vi.fn(),
    softRemove: vi.fn(async (project: ProjectEntity) => project),
  };
}

function createOrganizationsRepository(
  clientOrganization: Organization | null = client,
  contractorOrganization: Organization | null = contractor,
) {
  return {
    findOne: vi.fn(async ({ where }: { where: { id: string } }) => {
      if (where.id === client.id) return clientOrganization;
      if (where.id === contractor.id) return contractorOrganization;
      return null;
    }),
  };
}

function createService(
  projectsRepository = createProjectsRepository(),
  organizationsRepository = createOrganizationsRepository(),
) {
  const accessContext = {
    assertProjectAccess: vi.fn(),
    assertProjectMutationUnavailable: vi.fn(),
  };
  const service = new ProjectsService(
    projectsRepository as unknown as Repository<ProjectEntity>,
    organizationsRepository as unknown as Repository<Organization>,
    accessContext as never,
  );

  return { service, projectsRepository, organizationsRepository };
}

describe('ProjectsService', () => {
  it('creates a project with active=true by default', async () => {
    const { service, projectsRepository } = createService();

    await service.create({
      name: 'QAFCO Plant Expansion',
      clientId: client.id,
      contractorId: contractor.id,
    });

    expect(projectsRepository.create).toHaveBeenCalledWith({
      name: 'QAFCO Plant Expansion',
      description: null,
      location: null,
      active: true,
      clientId: client.id,
      contractorId: contractor.id,
    });
  });

  it('rejects a non-client organization as the client', async () => {
    const { service } = createService(
      createProjectsRepository(),
      createOrganizationsRepository(contractor, contractor),
    );

    await expect(
      service.create({
        name: 'Invalid project',
        clientId: client.id,
        contractorId: contractor.id,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a non-contractor organization as the contractor', async () => {
    const { service } = createService(
      createProjectsRepository(),
      createOrganizationsRepository(client, client),
    );

    await expect(
      service.create({
        name: 'Invalid project',
        clientId: client.id,
        contractorId: contractor.id,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFoundException when a referenced organization is missing', async () => {
    const { service } = createService(
      createProjectsRepository(),
      createOrganizationsRepository(null, contractor),
    );

    await expect(
      service.create({
        name: 'Invalid project',
        clientId: client.id,
        contractorId: contractor.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates only the supplied fields', async () => {
    const { service, projectsRepository, organizationsRepository } =
      createService();
    const project = {
      id: 'project-id',
      name: 'Old name',
      description: null,
      location: null,
      active: true,
      clientId: client.id,
      contractorId: contractor.id,
    } as ProjectEntity;
    projectsRepository.findOne.mockResolvedValue(project);

    await service.update(
      project.id,
      { name: 'New name', active: false },
      access,
    );

    expect(project.name).toBe('New name');
    expect(project.active).toBe(false);
    expect(project.clientId).toBe(client.id);
    expect(organizationsRepository.findOne).not.toHaveBeenCalled();
  });

  it('throws NotFoundException for an unknown project', async () => {
    const { service, projectsRepository } = createService();
    projectsRepository.findOne.mockResolvedValue(null);

    await expect(service.findOne('missing', access)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('soft-deletes an existing project', async () => {
    const { service, projectsRepository } = createService();
    const project = { id: 'project-id' } as ProjectEntity;
    projectsRepository.findOne.mockResolvedValue(project);

    await service.remove(project.id, access);

    expect(projectsRepository.softRemove).toHaveBeenCalledWith(project);
  });
});
