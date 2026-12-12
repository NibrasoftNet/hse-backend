import { ConfigService } from '@nestjs/config';
import type {
  DiskHealthIndicator,
  HealthCheckService,
  HttpHealthIndicator,
  MemoryHealthIndicator,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthController } from './health.controller.js';
import type { AllConfigType } from '../config/config.type.js';

function createController() {
  const health = {
    check: vi.fn(async (checks: Array<() => Promise<unknown>>) =>
      Promise.all(checks.map((check) => check())),
    ),
  };
  const http = {
    pingCheck: vi.fn().mockResolvedValue({ rustfs: { status: 'up' } }),
  };
  const database = {
    pingCheck: vi.fn().mockResolvedValue({ postgres: { status: 'up' } }),
  };
  const memory = {
    checkHeap: vi.fn().mockResolvedValue({ memory_heap: { status: 'up' } }),
    checkRSS: vi.fn().mockResolvedValue({ memory_rss: { status: 'up' } }),
  };
  const disk = {
    checkStorage: vi
      .fn()
      .mockResolvedValue({ local_storage: { status: 'up' } }),
  };
  const configService = new ConfigService<AllConfigType>({
    file: {
      awsS3Endpoint: 'http://localhost:9000',
      maxFileSize: 1024,
    },
  });
  const controller = new HealthController(
    health as unknown as HealthCheckService,
    http as unknown as HttpHealthIndicator,
    database as unknown as TypeOrmHealthIndicator,
    memory as unknown as MemoryHealthIndicator,
    disk as unknown as DiskHealthIndicator,
    configService,
  );
  return { controller, health, http, database, memory, disk };
}

describe('HealthController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks PostgreSQL, memory, and RustFS readiness without external internet checks', async () => {
    const { controller, health, http, database, memory, disk } =
      createController();

    await controller.healthCheck();

    expect(health.check).toHaveBeenCalledTimes(1);
    expect(database.pingCheck).toHaveBeenCalledWith('postgres', {});
    expect(memory.checkHeap).toHaveBeenCalled();
    expect(memory.checkRSS).toHaveBeenCalled();
    expect(http.pingCheck).toHaveBeenCalledWith(
      'rustfs',
      'http://localhost:9000/health/ready',
    );
    expect(disk.checkStorage).not.toHaveBeenCalled();
  });
});
