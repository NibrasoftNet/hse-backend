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
  // run
  await app.get(RoleSeedService).run();
  await app.get(StatusSeedService).run();
  await app.get(UserSeedService).run();
  await app.get(TenantSeedService).run();
  await app.get(CategoryCompanySeedService).run();
  await app.get(CompanySeedService).run();
  await app.get(CategoryTenderSeedService).run();
  await app.get(CategoryPostOfferSeedService).run();

  await app.close();
};

void runSeed();
