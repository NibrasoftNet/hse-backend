import { Controller, Get } from '@nestjs/common';
import {
  DiskHealthIndicator,
  HealthCheck,
  HealthCheckService,
  HttpHealthIndicator,
  MemoryHealthIndicator,
  TypeOrmHealthIndicator,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { SkipThrottle } from '@nestjs/throttler';
import { AllConfigType } from '../config/config.type.js';

@AllowAnonymous()
@SkipThrottle()
@ApiTags('Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: HttpHealthIndicator,
    private database: TypeOrmHealthIndicator,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
    private configService: ConfigService<AllConfigType>,
  ) {}

  @Get()
  @HealthCheck()
  healthCheck() {
    return this.health.check([
      async () => this.database.pingCheck('postgres', {}),
      async () => this.memory.checkHeap('memory_heap', 200 * 1024 * 1024),
      async () => this.memory.checkRSS('memory_rss', 3000 * 1024 * 1024),
      async () => this.checkStorage(),
    ]);
  }

  @Get('info')
  appInfo() {
    return { name: this.configService.get('app.name', { infer: true }) };
  }

  private async checkStorage(): Promise<HealthIndicatorResult> {
    const endpoint = this.configService.getOrThrow('file.awsS3Endpoint', {
      infer: true,
    });
    const healthUrl = new URL('/health/ready', endpoint).toString();
    return this.http.pingCheck('rustfs', healthUrl);
  }
}
