import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AreaEntity } from '../admin/entities/area.entity.js';
import {
  FindingMasterValueEntity,
  FindingMasterValueType,
} from '../admin/entities/finding-master-value.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { OrganizationType } from '../auth/organization/organization.constants.js';

/**
 * The reference data that the finding forms pick their values from.
 *
 * The data is shared by every organization, so it is read without a scope.
 */
@Injectable()
export class MasterDataService {
  constructor(
    @InjectRepository(AreaEntity)
    private readonly areasRepository: Repository<AreaEntity>,
    @InjectRepository(FindingMasterValueEntity)
    private readonly valuesRepository: Repository<FindingMasterValueEntity>,
    @InjectRepository(Organization)
    private readonly organizationsRepository: Repository<Organization>,
  ) {}

  async listAreas(): Promise<AreaEntity[]> {
    const all = await this.areasRepository.find({
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
    const byId = new Map(all.map((area) => [area.id, area]));
    return all.filter((area) => {
      let current: AreaEntity | undefined = area;
      while (current) {
        if (!current.active) return false;
        current = current.parentId ? byId.get(current.parentId) : undefined;
      }
      return true;
    });
  }

  async listValues(
    type?: FindingMasterValueType,
  ): Promise<FindingMasterValueEntity[]> {
    return this.valuesRepository.find({
      where: { active: true, ...(type ? { type } : {}) },
      order: { sortOrder: 'ASC', value: 'ASC' },
    });
  }

  /**
   * The contractor accounts an external finding can be assigned to.
   *
   * Only the name and the identifier are published so the finding form can
   * offer the configured accounts without exposing the rest of the
   * organization record.
   */
  async listContractors(): Promise<
    Pick<Organization, 'id' | 'name' | 'type'>[]
  > {
    const organizations = await this.organizationsRepository.find({
      where: { type: OrganizationType.CONTRACTOR },
      order: { name: 'ASC' },
    });

    return organizations.map((organization) => ({
      id: organization.id,
      name: organization.name,
      type: organization.type,
    }));
  }
}
