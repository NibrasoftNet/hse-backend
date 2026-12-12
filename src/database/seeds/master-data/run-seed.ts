import 'reflect-metadata';
import { AppDataSource } from '../../data-source.js';
import { seedMasterData } from './master-data-seed.js';

async function run(): Promise<void> {
  await AppDataSource.initialize();
  const result = await seedMasterData(AppDataSource);
  console.log(
    `Master data ready: project ${result.projectId}, ${result.categories} categories, ${result.areas} areas, ${result.masterValues} master values.`,
  );
}

run()
  .then(async () => {
    await AppDataSource.destroy();
  })
  .catch(async (error: unknown) => {
    console.error('Master data seed failed:', error);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exitCode = 1;
  });
