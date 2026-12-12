import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { faker } from '@faker-js/faker';
import { TenantFactory } from './tenant.factory';
import { FileEntity } from '../../../files/entities/file.entity';
import { UserTenantEntity } from 'src/users-tenant/entities/user-tenant.entity';

@Injectable()
export class TenantSeedService {
  constructor(
    @InjectRepository(UserTenantEntity)
    private repository: Repository<UserTenantEntity>,
    @InjectRepository(FileEntity)
    private fileEntityRepository: Repository<FileEntity>,
    private tenantFactory: TenantFactory,
  ) {}

  async run() {
    const existingTenants = await this.repository.count();

    if (!existingTenants) {
      // Create 3 tenant groups (3 tenants per group = 9 total tenants)
      const numberOfGroups = 3;

      for (let i = 0; i < numberOfGroups; i++) {
        // Get a group of 3 tenants sharing the same tenant ID
        const tenantGroup = this.tenantFactory.createTenantGroup();

        // Save each tenant in the group
        for (const tenantData of tenantGroup) {
          const tenant = this.repository.create(tenantData);

          // Create and save an image for the tenant
          tenant.image = (await this.fileEntityRepository.save(
            this.fileEntityRepository.create({
              path: faker.image.avatar(),
              mimeType: 'image/png',
            }),
          )) as FileEntity;

          await this.repository.save(tenant);
        }

        console.log(
          `Created tenant group ${i + 1}/${numberOfGroups} with 3 users`,
        );
      }

      console.log('Successfully created 9 tenants across 3 tenant IDs');
    } else {
      console.log('Tenants already exist, skipping seed');
    }
  }
}
