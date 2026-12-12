import { NestFactory } from '@nestjs/core';
import { RoleSeedService } from './role/role-seed.service';
import { SeedModule } from './seed.module';
import { StatusSeedService } from './status/status-seed.service';
import { UserSeedService } from './user/user-seed.service';
import { TenantSeedService } from './tenant/tenant-seed.service';
import { CategoryCompanySeedService } from './category-findings/category-company-seed.service';
import { CompanySeedService } from './projects/company-seed.service';
import { CategoryTenderSeedService } from './category-tender/category-tender-seed.service';
import { CategoryPostOfferSeedService } from './category-post-offer/category-post-offer-seed.service';

const runSeed = async () => {
  const app = await NestFactory.create(SeedModule);

  const seedService = process.argv[2]; // Get the service name from the command-line argument

  if (!seedService) {
    // If no argument is provided, run all seed services
    await app.get(RoleSeedService).run();
    await app.get(StatusSeedService).run();
    await app.get(UserSeedService).run();
    await app.get(TenantSeedService).run();
    await app.get(CategoryCompanySeedService).run();
    await app.get(CompanySeedService).run();
    await app.get(CategoryTenderSeedService).run();
    await app.get(CategoryPostOfferSeedService).run();
    console.log('All seed services have been run.');
  } else {
    // If an argument is provided, run the specific seed service
    switch (seedService) {
      case 'role':
        await app.get(RoleSeedService).run();
        console.log('RoleSeedService has been run.');
        break;
      case 'status':
        await app.get(StatusSeedService).run();
        console.log('StatusSeedService has been run.');
        break;
      case 'user':
        await app.get(UserSeedService).run();
        console.log('UserSeedService has been run.');
        break;
      case 'tenant':
        await app.get(TenantSeedService).run();
        console.log('TenantSeedService has been run.');
        break;
      case 'category-company':
        await app.get(CategoryCompanySeedService).run();
        console.log('CategoryCompanySeedService has been run.');
        break;
      case 'company':
        await app.get(CompanySeedService).run();
        console.log('CompanySeedService has been run.');
        break;
      case 'category-tender':
        await app.get(CategoryTenderSeedService).run();
        console.log('CategoryTenderSeedService has been run.');
        break;
      case 'category-post-offer':
        await app.get(CategoryPostOfferSeedService).run();
        console.log('CategoryPostOfferSeedService has been run.');
        break;
      default:
        console.log('Please specify a valid seed service');
    }
  }

  await app.close();
};

void runSeed();
