import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FilesService } from './files.service.js';
import { DeleteResult } from 'typeorm';
import { FileEntity } from './entities/file.entity.js';
import { InjectMapper, MapInterceptor } from '@automapper/nestjs';
import { FileDto } from './dto/file.dto.js';
import type { NullableType } from '../utils/types/nullable.type.js';
import type { PresignedUrlResponseDto } from './dto/presign-url-response.dto.js';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-node';
import { ApiPaginationQuery, Paginate } from 'nestjs-paginate';
import type { PaginateQuery } from 'nestjs-paginate';
import { filePaginationConfig } from './config/files-pagination.config.js';
import {
  AllowAnonymous,
  OrgRoles,
  Session,
} from '@thallesp/nestjs-better-auth';
import { Throttle } from '@nestjs/throttler';
import { AccessContextService } from '../access/access-context.service.js';
import type { AppSession } from '../access/access-context.service.js';
import { ALL_ORGANIZATION_ACCESS_ROLES } from '../auth/organization/organization.constants.js';
import { PaginatedDto } from '../utils/serialization/paginated.dto.js';
import { evidenceStorage } from './config/file-upload.config.js';
import type { StoredUpload } from '@nestjs/storage';
import type { Mapper } from '@automapper/core';

@ApiTags('Files')
@ApiBearerAuth('bearerAuth')
@Controller({
  path: 'files',
  version: '1',
})
export class FilesController {
  constructor(
    private readonly filesService: FilesService,
    @InjectMapper() private readonly mapper: Mapper,
    private readonly accessContext: AccessContextService,
  ) {}

  @AllowAnonymous()
  @ApiOperation({ security: [] })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiCreatedResponse({ type: FileDto })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: evidenceStorage,
    }),
  )
  @UseInterceptors(MapInterceptor(FileEntity, FileDto))
  @HttpCode(HttpStatus.CREATED)
  async uploadFile(
    @UploadedFile() file: StoredUpload | undefined,
    @Session() session: AppSession | undefined,
  ): Promise<FileEntity> {
    const context = session
      ? await this.accessContext.fromSession(session)
      : undefined;
    return this.filesService.uploadFile(file, context);
  }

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
  @ApiCreatedResponse({ type: [FileDto] })
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: evidenceStorage,
    }),
  )
  @UseInterceptors(MapInterceptor(FileEntity, FileDto, { isArray: true }))
  @HttpCode(HttpStatus.CREATED)
  @Post('upload-multiple')
  async uploadMultipleFiles(
    @UploadedFiles() files: StoredUpload[] | undefined,
    @Session() session: AppSession,
  ): Promise<FileEntity[]> {
    const context = await this.accessContext.fromSession(session);
    return this.filesService.uploadMultipleFiles(files, context);
  }

  @ApiBearerAuth('bearerAuth')
  @Get('presigned/:type')
  async getPresignedUrl(
    @Param('type') type: string,
    @Session() session: AppSession,
  ): Promise<PresignedUrlResponseDto> {
    await this.accessContext.fromSession(session);
    return await this.filesService.getPresignedUrl(type);
  }

  @ApiPaginationQuery(filePaginationConfig)
  @OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
  @HttpCode(HttpStatus.OK)
  @Get()
  async findAllPaginated(
    @Paginate() query: PaginateQuery,
    @Session() session: AppSession,
  ): Promise<PaginatedDto<FileEntity, FileDto>> {
    const context = await this.accessContext.fromSession(session);
    const files = await this.filesService.findAllPaginated(query, context);
    return new PaginatedDto<FileEntity, FileDto>(
      this.mapper,
      files,
      FileEntity,
      FileDto,
    );
  }

  @UseInterceptors(MapInterceptor(FileEntity, FileDto))
  @HttpCode(HttpStatus.OK)
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<NullableType<FileEntity>> {
    const context = await this.accessContext.fromSession(session);
    return this.filesService.findOne({ id }, context);
  }

  /**
   * A short-lived link that downloads the file.
   *
   * The caller is authorized before the link is issued; the link expires on its own.
   */
  @ApiOperation({
    summary: 'Create a short-lived download link for a file',
    description:
      'Returns a signed URL that downloads the file for a few minutes without another access check.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        url: { type: 'string' },
        expiresIn: { type: 'number' },
      },
    },
  })
  @HttpCode(HttpStatus.OK)
  @Get(':id/download')
  async getDownloadUrl(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<{ url: string; expiresIn: number }> {
    const context = await this.accessContext.fromSession(session);
    const file = await this.filesService.findOneOrFail({ id }, context);
    return this.filesService.getDownloadUrl(file);
  }

  /**
   * Update a file in storage and database
   * @returns {Promise<FileEntity>} updated file
   * @param id
   * @param file file to update
   * @param session
   */
  @ApiOperation({
    summary: 'Update a file in storage and database',
    description: 'This endpoint update a file in storage and database.',
  })
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: evidenceStorage,
    }),
  )
  @HttpCode(HttpStatus.OK)
  async updateFile(
    @Param('id') id: string,
    @UploadedFile() file: StoredUpload | undefined,
    @Session() session: AppSession,
  ): Promise<FileEntity> {
    const context = await this.accessContext.fromSession(session);
    return this.filesService.updateFile(id, file, context);
  }

  /**
   * Delete a file in storage and database
   * @returns {Promise<DeleteResult>} updated file
   * @param id
   * @param session
   */
  @ApiOperation({
    summary: 'Delete a file in storage and database',
    description: 'This endpoint delete a file from storage and database.',
  })
  @HttpCode(HttpStatus.OK)
  @Delete(':id')
  async deleteFile(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<DeleteResult> {
    const context = await this.accessContext.fromSession(session);
    return await this.filesService.deleteFile(id, context);
  }
}
