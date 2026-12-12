import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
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
import { FileFieldsInterceptor } from '@nestjs/platform-node';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import type { AppSession } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { FindingsLifecycleService } from './findings-lifecycle.service.js';
import { CreateCycleResponseDto } from './dto/create-cycle-response.dto.js';
import { UpdateCycleResponseDto } from './dto/update-cycle-response.dto.js';
import { FindingLifecycleDto } from './dto/finding-lifecycle.dto.js';
import { FindingLifecycleEntity } from './entities/finding-lifecycle.entity.js';
import { type StoredUpload } from '@nestjs/storage';
import { evidenceStorage } from '../files/config/file-upload.config.js';
import { parseMultipartDto } from '../utils/multipart-dto.js';

@ApiTags('Findings Lifecycle')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'findings/lifecycle', version: '1' })
export class FindingsLifecycleController {
  constructor(
    private readonly lifecycleService: FindingsLifecycleService,
    @InjectMapper() private readonly mapper: Mapper,
    private readonly accessContext: AccessContextService,
  ) {}

  @Post(':id/response')
  @ApiOperation({ summary: 'Create or submit cycle response and proof documents (multipart/form-data)' })
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(CreateCycleResponseDto)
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
        investigationReport: {
          type: 'string',
          format: 'binary',
          description:
            'The investigation report. It is stored separately from the general supporting evidence.',
        },
        data: {
          $ref: getSchemaPath(CreateCycleResponseDto),
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Create new cycle response',
    type: FindingLifecycleDto,
  })
  /**
   * The general evidence and the investigation report travel in one request.
   *
   * A single multipart parser handles both fields: two parsers would each want
   * to read the request stream, and the second one would find it empty.
   */
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'files', maxCount: 10 },
        { name: 'investigationReport', maxCount: 1 },
      ],
      { storage: evidenceStorage },
    ),
  )
  @HttpCode(HttpStatus.CREATED)
  async createResponse(
    @Param('id') findingId: string,
    @Body('data') data: string,
    @UploadedFiles()
    uploaded:
      | {
          files?: StoredUpload[];
          investigationReport?: StoredUpload[];
        }
      | undefined,
    @Session() session: AppSession,
  ): Promise<FindingLifecycleDto> {
    const access = await this.accessContext.fromSession(session);
    const dto = await parseMultipartDto(CreateCycleResponseDto, data);
    const entity = await this.lifecycleService.createCycleResponse(
      findingId,
      dto,
      uploaded?.files,
      access,
      uploaded?.investigationReport?.[0],
    );
    return this.mapper.map(entity!, FindingLifecycleEntity, FindingLifecycleDto);
  }

  @Put(':id/response')
  @ApiOperation({ summary: 'Update cycle response and submit additional proof documents (multipart/form-data)' })
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(UpdateCycleResponseDto)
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
          $ref: getSchemaPath(UpdateCycleResponseDto),
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Update cycle response',
    type: FindingLifecycleDto,
  })
  @UseInterceptors(
    FileFieldsInterceptor([{ name: 'files', maxCount: 10 }], {
      storage: evidenceStorage,
    }),
  )
  @HttpCode(HttpStatus.OK)
  async updateResponse(
    @Param('id') findingId: string,
    @Body('data') data: string,
    @UploadedFiles()
    uploaded: { files?: StoredUpload[] } | undefined,
    @Session() session: AppSession,
  ): Promise<FindingLifecycleDto> {
    const access = await this.accessContext.fromSession(session);
    const dto = await parseMultipartDto(UpdateCycleResponseDto, data);
    const entity = await this.lifecycleService.updateCycleResponse(findingId, dto, uploaded?.files, access);
    return this.mapper.map(entity!, FindingLifecycleEntity, FindingLifecycleDto);
  }
}
