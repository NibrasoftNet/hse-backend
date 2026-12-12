import {
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';
import type { AppSession } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { InternalPoolsService } from './internal-pools.service.js';

@ApiTags('Internal Responder Pools')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'findings/pools', version: '1' })
export class InternalPoolsController {
  constructor(
    private readonly poolsService: InternalPoolsService,
    private readonly accessContext: AccessContextService,
  ) {}

  @Get('eligible-members')
  @ApiOperation({ summary: 'List currently eligible internal pool members' })
  async getEligibleMembers(@Session() session: AppSession) {
    await this.accessContext.fromSession(session);
    return this.poolsService.getEligiblePoolMembers();
  }

  @Post(':id/claim')
  @ApiOperation({ summary: 'Atomically claim an internal pool finding' })
  async claimFinding(
    @Param('id') findingId: string,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    return this.poolsService.claimFinding(findingId, access);
  }
}
