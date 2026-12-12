import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { faker } from '@faker-js/faker';
import { FileEntity } from '../../../files/entities/file.entity';
import { UserTenantEntity } from 'src/users-tenant/entities/user-tenant.entity';
import { CompanyEntity } from 'src/company/entities/company.entity';
import { CompanyFactory } from './company.factory';
import { AddressFactory } from '../address/address.factory';
import { CategoryCompanyEntity } from 'src/category-company/entities/category-company.entity';
import { AddressEntity } from 'src/address/entities/address.entity';
import { TenantFactory } from '../tenant/tenant.factory';

@Injectable()
export class CompanySeedService {
  constructor(
    @InjectRepository(CompanyEntity)
    private companyRepository: Repository<CompanyEntity>,
    @InjectRepository(UserTenantEntity)
    private userTenantRepository: Repository<UserTenantEntity>,
    @InjectRepository(FileEntity)
    private fileEntityRepository: Repository<FileEntity>,
    @InjectRepository(CategoryCompanyEntity)
    private categoryRepository: Repository<CategoryCompanyEntity>,
    @InjectRepository(AddressEntity)
    private addressRepository: Repository<AddressEntity>,
    private companyFactory: CompanyFactory,
    private addressFactory: AddressFactory,
    private tenantFactory: TenantFactory,
  ) {}

  async run() {
    const existingCompanies = await this.companyRepository.count();

    // Get all child categories (categories that have a parent)
    const allCategories = await this.categoryRepository.find({
      relations: ['parent'],
    });

    const childCategories = allCategories.filter((cat) => cat.parent !== null);

    if (childCategories.length === 0) {
      console.log(
        'No child categories found. Please run category-company seed first.',
      );
      return;
    }

    if (!existingCompanies) {
      // Case 1: No companies exist. Create companies for existing tenants.
      const tenantUsers = await this.userTenantRepository.find({
        select: ['tenantId'],
      });

      const uniqueTenantIds = [
        ...new Set(tenantUsers.map((user) => user.tenantId)),
      ];

      if (uniqueTenantIds.length === 0) {
        console.log('No tenants found. Please run tenant seed first.');
        return;
      }

      console.log(
        `Found ${uniqueTenantIds.length} tenant IDs. Creating companies...`,
      );

      for (const tenantId of uniqueTenantIds) {
        const savedCompany = await this.createCompany(
          tenantId,
          childCategories,
        );
        console.log(
          `Created company "${savedCompany.name}" for tenant ID: ${tenantId}`,
        );
      }

      console.log(
        `Successfully created ${uniqueTenantIds.length} companies for existing tenants.`,
      );
    } else {
      // Case 2: Companies exist. Add 5 new companies with new tenants.
      console.log(
        'Companies already exist. Adding 5 new companies with new tenants...',
      );

      for (let i = 0; i < 5; i++) {
        // 1. Generate 3 new tenants (Admin, Editor, Viewer)
        const tenantGroup = this.tenantFactory.createTenantGroup();
        const tenantId = tenantGroup[0].tenantId as string;

        // 2. Create Company for this new tenant ID
        const savedCompany = await this.createCompany(
          tenantId,
          childCategories,
        );

        // 3. Save the new tenants and link them to the company
        for (const tenantData of tenantGroup) {
          const tenant = this.userTenantRepository.create({
            ...tenantData,
            company: savedCompany,
          });

          // Create image for tenant
          tenant.image = (await this.fileEntityRepository.save(
            this.fileEntityRepository.create({
              path: faker.image.avatar(),
              mimeType: 'image/png',
            }),
          )) as FileEntity;

          await this.userTenantRepository.save(tenant);
        }

        console.log(
          `Created new company "${savedCompany.name}" with 3 new tenants (Admin, Editor, Viewer).`,
        );
      }

      console.log('Successfully added 5 new companies with tenants.');
    }
  }

  private async createCompany(
    tenantId: string,
    categories: CategoryCompanyEntity[],
  ): Promise<CompanyEntity> {
    // Create company data
    const companyData = this.companyFactory.createCompany(tenantId);

    // Create and save company image
    const companyImage = await this.fileEntityRepository.save(
      this.fileEntityRepository.create({
        path: faker.image.urlLoremFlickr({
          category: 'business,building,construction',
        }),
        mimeType: 'image/jpeg',
      }),
    );

    // Create and save company address
    const addressData = this.addressFactory.generateRandom();
    const companyAddress = await this.addressRepository.save(
      this.addressRepository.create(addressData),
    );

    // Randomly select 1-3 child categories
    const numberOfCategories = faker.number.int({ min: 1, max: 3 });
    const selectedCategories = faker.helpers.arrayElements(
      categories,
      numberOfCategories,
    );

    // Create the company
    const company = this.companyRepository.create({
      ...companyData,
      image: companyImage,
      address: companyAddress,
      categories: selectedCategories,
    });

    const savedCompany = await this.companyRepository.save(company);

    // Update any existing tenants with this tenantId (relevant for Case 1)
    await this.userTenantRepository.update(
      { tenantId },
      { company: savedCompany },
    );

    return savedCompany;
  }
}
