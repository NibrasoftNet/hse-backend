import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-node';
import type { StoredUpload } from '@nestjs/storage';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';
import { MemberHasPermission } from '@thallesp/nestjs-better-auth';
import {
  ApiPaginationQuery,
  Paginate,
  type PaginateQuery,
} from 'nestjs-paginate';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import type { AppSession } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { FindingsService } from './findings.service.js';
import { CreateFindingDto } from './dto/create-finding.dto.js';
import { UpdateFindingDto } from './dto/update-finding.dto.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { FindingAttachmentDto, FindingDto } from './dto/finding.dto.js';
import { PaginatedFindingDto } from './dto/paginated-finding.dto.js';
import { FindingEntity } from './entities/finding.entity.js';
import {
  SubmitFindingDto,
  ApproveFindingDto,
  ReturnFindingDto,
  RejectFindingDto,
  WithdrawFindingDto,
  SubmitResponseDto,
  RequestExtensionDto,
  DecideExtensionDto,
  CloseFindingDto,
} from './dto/workflow-transition.dto.js';
import { findingsPaginationConfig } from './config/findings-pagination.config.js';
import { evidenceStorage } from '../files/config/file-upload.config.js';
import { parseMultipartDto } from '../utils/multipart-dto.js';
import { UpdateAnnotationsDto } from './dto/update-annotations.dto.js';
import { AssignSuperApproverDto } from './dto/assign-super-approver.dto.js';
import { SuperApproverDto } from './dto/super-approver.dto.js';

@ApiTags('Findings')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'findings', version: '1' })
export class FindingsController {
  constructor(
    private readonly findingsService: FindingsService,
    @InjectMapper() private readonly mapper: Mapper,
    private readonly accessContext: AccessContextService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new finding or draft with main category and subcategory',
  })
  @ApiCreatedResponse({ type: FindingDto })
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(CreateFindingDto)
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
        data: {
          $ref: getSchemaPath(CreateFindingDto),
        },
      },
    },
  })
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: evidenceStorage,
    }),
  )
  async create(
    @Body('data') data: string,
    @UploadedFiles() files: StoredUpload[] | undefined,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const dto = await parseMultipartDto(CreateFindingDto, data);
    const entity = await this.findingsService.create(dto, access, files);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/correct')
  @ApiOperation({
    summary:
      'Create a corrected Draft linked to a rejected finding with fresh record number and -R{n} tag',
  })
  @ApiCreatedResponse({ type: FindingDto })
  async createCorrection(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.createCorrection(id, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Get()
  @ApiPaginationQuery(findingsPaginationConfig)
  @ApiOperation({
    summary:
      'List finding records in the scoped organization register using nest-paginate',
  })
  @ApiOkResponse({ type: PaginatedFindingDto })
  async findAll(
    @Paginate() query: PaginateQuery,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    const paginated = await this.findingsService.findAll(query, access);
    return {
      ...paginated,
      data: this.mapper.mapArray(paginated.data, FindingEntity, FindingDto),
    };
  }

  @Get('super-approvers')
  @ApiOperation({
    summary: 'List the members that may become the Super Approver of a finding',
  })
  @ApiOkResponse({ type: [SuperApproverDto] })
  async listSuperApprovers(
    @Session() session: AppSession,
  ): Promise<SuperApproverDto[]> {
    const access = await this.accessContext.fromSession(session);
    return this.findingsService.listSuperApprovers(access);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Get finding details with comments, workflow history, target history, and days open',
  })
  @ApiOkResponse({ type: FindingDto })
  async findOne(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.findOne(id, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update an owned finding draft or returned finding record',
  })
  @ApiOkResponse({ type: FindingDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.update(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit finding draft for approval' })
  @ApiOkResponse({ type: FindingDto })
  async submit(
    @Param('id') id: string,
    @Body() dto: SubmitFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.submit(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/approve')
  @ApiOperation({
    summary:
      'Approve submitted finding with electronic signature and route to contractor',
  })
  @ApiOkResponse({ type: FindingDto })
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.approve(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/return')
  @ApiOperation({
    summary: 'Return submitted finding to Initiator with mandatory reason',
  })
  @ApiOkResponse({ type: FindingDto })
  async returnToInitiator(
    @Param('id') id: string,
    @Body() dto: ReturnFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.returnToInitiator(
      id,
      dto,
      access,
    );
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/return-to-contractor')
  @ApiOperation({
    summary:
      'Return contractor response for revision with mandatory verification comments',
  })
  @ApiOkResponse({ type: FindingDto })
  async returnToContractor(
    @Param('id') id: string,
    @Body() dto: ReturnFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.returnToContractor(
      id,
      dto,
      access,
    );
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/reject')
  @ApiOperation({
    summary: 'Reject submitted finding with 20+ character reason',
  })
  @ApiOkResponse({ type: FindingDto })
  async reject(
    @Param('id') id: string,
    @Body() dto: RejectFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.reject(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/response')
  @ApiOperation({
    summary: 'Submit contractor corrective and preventive response',
  })
  @ApiOkResponse({ type: FindingDto })
  async submitResponse(
    @Param('id') id: string,
    @Body() dto: SubmitResponseDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.submitResponse(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/extension')
  @ApiOperation({
    summary:
      'Request target date extension (retains current target until approved)',
  })
  @ApiOkResponse({ type: FindingDto })
  async requestExtension(
    @Param('id') id: string,
    @Body() dto: RequestExtensionDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.requestExtension(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/extension/:extensionId/decide')
  @ApiOperation({
    summary: 'Approve or reject a pending target date extension request',
  })
  @ApiOkResponse({ type: FindingDto })
  async decideExtension(
    @Param('id') id: string,
    @Param('extensionId') extensionId: string,
    @Body() dto: DecideExtensionDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.decideExtension(
      id,
      extensionId,
      dto,
      access,
    );
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/close')
  @ApiOperation({
    summary:
      'Accept response and close finding with verifier signature and completion timestamp',
  })
  @ApiOkResponse({ type: FindingDto })
  async close(
    @Param('id') id: string,
    @Body() dto: CloseFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.close(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/assign-super-approver')
  @ApiOperation({
    summary:
      'Allow the finding Issuer to assign or reassign its finding-specific Super-Approver',
  })
  @ApiOkResponse({ type: FindingDto })
  async assignSuperApprover(
    @Param('id') id: string,
    @Body() dto: AssignSuperApproverDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.assignSuperApprover(
      id,
      dto,
      access,
    );
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/withdraw')
  @ApiOperation({
    summary:
      'Withdraw finding (currently assigned Super-Approver only, requires mandatory reason)',
  })
  @ApiOkResponse({ type: FindingDto })
  async withdraw(
    @Param('id') id: string,
    @Body() dto: WithdrawFindingDto,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.withdraw(id, dto, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Post(':id/comments')
  @ApiOperation({
    summary: 'Add a discussion comment to an accessible finding',
  })
  @ApiCreatedResponse({ type: FindingDto })
  async addComment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    return this.findingsService.addComment(id, dto, access);
  }

  @Post(':id/attachments')
  @ApiOperation({ summary: 'Attach evidence to an existing finding' })
  @ApiOkResponse({ type: FindingDto })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: evidenceStorage,
    }),
  )
  async addAttachments(
    @Param('id') id: string,
    @UploadedFiles() files: StoredUpload[] | undefined,
    @Session() session: AppSession,
  ): Promise<FindingDto> {
    const access = await this.accessContext.fromSession(session);
    const entity = await this.findingsService.addAttachments(id, files, access);
    return this.mapper.map(entity, FindingEntity, FindingDto);
  }

  @Patch(':id/attachments/:attachmentId/annotations')
  @ApiOperation({
    summary: 'Store the freehand annotations drawn over an evidence photograph',
  })
  @ApiOkResponse({ type: FindingAttachmentDto })
  async updateAnnotations(
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
    @Body() dto: UpdateAnnotationsDto,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    return this.findingsService.updateAnnotations(
      id,
      attachmentId,
      dto,
      access,
    );
  }
}
