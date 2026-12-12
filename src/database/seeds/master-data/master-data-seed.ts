import { type DataSource, type EntityManager } from 'typeorm';
import { Organization } from '../../../auth/entities/organization.entity.js';
import { AreaEntity } from '../../../admin/entities/area.entity.js';
import { DocumentControlEntity } from '../../../admin/entities/document-control.entity.js';
import {
  FindingCategoryEntity,
  FindingCategoryType,
} from '../../../findings-categories/entities/finding-category.entity.js';
import {
  FindingMasterValueEntity,
  FindingMasterValueType,
} from '../../../admin/entities/finding-master-value.entity.js';
import { ProjectEntity } from '../../../projects/entities/project.entity.js';
import {
  CONSEQUENCES,
  DOCUMENT_CONTROL,
  ENVIRONMENTAL_CATEGORIES,
  FINDING_TYPES,
  HAZARD_CATEGORIES,
  PROJECT,
  PROJECT_PHASES,
  PROJECT_AREAS,
} from './master-data.values.js';

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export type MasterDataSeedResult = {
  projectId: string;
  categories: number;
  areas: number;
  masterValues: number;
};

export async function seedMasterData(
  dataSource: DataSource,
): Promise<MasterDataSeedResult> {
  return dataSource.transaction(async (manager) => {
    const contractorSlug =
      process.env.SEED_PROJECT_CONTRACTOR_SLUG ??
      (process.env.NODE_ENV === 'production' ? undefined : 'ccc');
    if (!contractorSlug) {
      throw new Error(
        'SEED_PROJECT_CONTRACTOR_SLUG is required in production. Select an approved existing contractor organization.',
      );
    }

    const organizations = manager.getRepository(Organization);
    const client = await organizations.findOne({ where: { slug: 'qafco' } });
    const contractor = await organizations.findOne({
      where: { slug: contractorSlug },
    });
    if (!client || !contractor) {
      throw new Error(
        'QAFCO and the selected approved contractor organization must exist before master data seeding.',
      );
    }

    const projectId = await seedProject(manager, client.id, contractor.id);
    const areas = await seedAreas(manager);
    const categories = await seedCategories(manager);
    const masterValues = await seedMasterValues(manager);
    await seedDocumentControl(manager);

    return { projectId, categories, areas, masterValues };
  });
}

async function seedProject(
  manager: EntityManager,
  clientId: string,
  contractorId: string,
): Promise<string> {
  const repository = manager.getRepository(ProjectEntity);
  const existingById = await repository.findOne({ where: { id: PROJECT.id } });
  if (existingById) {
    return existingById.id;
  }
  const existingByName = await repository.findOne({
    where: { name: PROJECT.name },
  });
  if (existingByName) {
    throw new Error(
      `Project ${PROJECT.name} exists with ID ${existingByName.id}; expected ${PROJECT.id}. Reconcile the existing project before seeding master data.`,
    );
  }

  const project = await repository.save(
    repository.create({
      id: PROJECT.id,
      name: PROJECT.name,
      description:
        'QatarEnergy Urea Project execution-phase HSE findings management.',
      location: PROJECT.location,
      clientId,
      contractorId,
      active: true,
    }),
  );
  return project.id;
}

async function seedAreas(manager: EntityManager): Promise<number> {
  const repository = manager.getRepository(AreaEntity);
  const [rootValue, ...childValues] = PROJECT_AREAS;
  let root = await repository.findOne({ where: { name: rootValue.name } });
  if (!root) {
    root = await repository.findOne({ where: { id: rootValue.id } });
  }
  if (!root) {
    root = await repository.save(repository.create({
      id: rootValue.id, name: rootValue.name, parentId: null, active: true, sortOrder: 0,
      projectId: rootValue.projectId, latitude: null, longitude: null,
    }));
  } else if (root.parentId) {
    root.parentId = null;
    root.projectId = rootValue.projectId;
    root = await repository.save(root);
  } else if (root.projectId !== rootValue.projectId) {
    root.projectId = rootValue.projectId;
    root = await repository.save(root);
  }
  for (const [index, area] of childValues.entries()) {
    const existing = await repository.findOne({ where: { name: area.name } })
      ?? await repository.findOne({ where: { id: area.id } });
    if (existing) {
      existing.parentId = root.id;
      existing.name = area.name;
      existing.projectId = area.projectId;
      await repository.save(existing);
    } else {
      await repository.save(
        repository.create({
          id: area.id,
          name: area.name,
          parentId: root.id,
          projectId: area.projectId,
          active: true,
          sortOrder: index + 1,
          latitude: null,
          longitude: null,
        }),
      );
    }
  }
  return PROJECT_AREAS.length;
}

async function seedCategories(manager: EntityManager): Promise<number> {
  let count = 0;
  for (const [index, name] of HAZARD_CATEGORIES.entries()) {
    await upsertCategory(manager, {
      name,
      slug: `hazard-${slugify(name)}`,
      type: FindingCategoryType.HAZARD,
      parentId: null,
      sortOrder: index + 1,
    });
    count += 1;
  }

  let parentOrder = 0;
  for (const [parentName, children] of Object.entries(
    ENVIRONMENTAL_CATEGORIES,
  )) {
    parentOrder += 1;
    const parent = await upsertCategory(manager, {
      name: parentName,
      slug: `environmental-${slugify(parentName)}`,
      type: FindingCategoryType.ENVIRONMENTAL,
      parentId: null,
      sortOrder: parentOrder,
    });
    count += 1;

    for (const [index, childName] of children.entries()) {
      await upsertCategory(manager, {
        name: childName,
        slug: `environmental-${slugify(parentName)}-${slugify(childName)}`,
        type: FindingCategoryType.ENVIRONMENTAL,
        parentId: parent.id,
        sortOrder: index + 1,
      });
      count += 1;
    }
  }
  return count;
}

async function upsertCategory(
  manager: EntityManager,
  values: {
    name: string;
    slug: string;
    type: FindingCategoryType;
    parentId: string | null;
    sortOrder: number;
  },
): Promise<FindingCategoryEntity> {
  const repository = manager.getRepository(FindingCategoryEntity);
  const existing = await repository.findOne({
    where: { slug: values.slug },
  });
  if (existing) {
    Object.assign(existing, { ...values, active: true });
    return repository.save(existing);
  }
  return repository.save(repository.create({ ...values, active: true }));
}

async function seedMasterValues(manager: EntityManager): Promise<number> {
  const groups = [
    { type: FindingMasterValueType.FINDING_TYPE, values: FINDING_TYPES },
    { type: FindingMasterValueType.CONSEQUENCE, values: CONSEQUENCES },
    { type: FindingMasterValueType.PROJECT_PHASE, values: PROJECT_PHASES },
  ] as const;
  const repository = manager.getRepository(FindingMasterValueEntity);
  let count = 0;

  for (const group of groups) {
    for (const [index, value] of group.values.entries()) {
      const existing = await repository.findOne({
        where: { type: group.type, value },
      });
      if (existing) {
        if (group.type !== FindingMasterValueType.PROJECT_PHASE) {
          existing.active = true;
          existing.sortOrder = index + 1;
        }
        await repository.save(existing);
      } else {
        await repository.save(
          repository.create({
            type: group.type,
            value,
            sortOrder: index + 1,
            active: true,
          }),
        );
      }
      count += 1;
    }
  }
  return count;
}

async function seedDocumentControl(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(DocumentControlEntity);
  const existing = await repository.findOne({
    where: { code: DOCUMENT_CONTROL.code },
  });
  const values = {
    revisionNumber: DOCUMENT_CONTROL.revisionNumber,
    revisionDate: new Date(`${DOCUMENT_CONTROL.revisionDate}T00:00:00.000Z`),
    preparedBy: DOCUMENT_CONTROL.preparedBy,
    verifiedBy: DOCUMENT_CONTROL.verifiedBy,
    approvedBy: DOCUMENT_CONTROL.approvedBy,
  };
  if (existing) {
    Object.assign(existing, values);
    await repository.save(existing);
  } else {
    await repository.save(
      repository.create({ code: DOCUMENT_CONTROL.code, ...values }),
    );
  }
}
