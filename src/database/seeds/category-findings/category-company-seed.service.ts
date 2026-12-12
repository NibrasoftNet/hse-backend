import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoryCompanyEntity } from 'src/category-company/entities/category-company.entity';
import { CategoryCompanyFactory } from './category-company.factory';

@Injectable()
export class CategoryCompanySeedService {
  constructor(
    @InjectRepository(CategoryCompanyEntity)
    private repository: Repository<CategoryCompanyEntity>,
    private categoryCompanyFactory: CategoryCompanyFactory,
  ) {}

  async run() {
    const existingCategories = await this.repository.count();

    if (!existingCategories) {
      const categoryHierarchy =
        this.categoryCompanyFactory.getCategoryHierarchy();

      for (const parentData of categoryHierarchy) {
        // Create and save the parent category first
        const parentCategory = this.repository.create({
          label: parentData.label,
          value: parentData.value,
          parent: null,
        });

        const savedParent = await this.repository.save(parentCategory);
        console.log(`Created parent category: ${parentData.label.en}`);

        // Create and save children categories
        for (const childData of parentData.children) {
          const childCategory = this.repository.create({
            label: childData.label,
            value: childData.value,
            parent: savedParent,
          });

          await this.repository.save(childCategory);
          console.log(`  - Created child category: ${childData.label.en}`);
        }
      }

      console.log(
        `Successfully created ${categoryHierarchy.length} parent categories with their children`,
      );
    } else {
      console.log('Categories already exist, skipping seed');
    }
  }
}
