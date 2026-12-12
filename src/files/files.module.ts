import { HttpException, HttpStatus, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-node';
import type { MulterModuleOptions } from '@nestjs/platform-node';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AllConfigType } from '../config/config.type.js';
import { FilesController } from './files.controller.js';
import { FileEntity } from './entities/file.entity.js';
import { FilesService } from './files.service.js';
import { FileSerializationProfile } from './serialization/file-serialization.profile.js';
import { IsExist } from '../utils/validators/is-exists.validator.js';
import { AccessModule } from '../access/access.module.js';

/** Extensions the platform accepts; the bytes behind them are checked as well. */
const ALLOWED_EXTENSIONS =
  /\.(jpe?g|png|gif|webp|avif|heic|pdf|xlsx?|docx?|pptx?)$/i;

@Module({
  imports: [
    AccessModule,
    TypeOrmModule.forFeature([FileEntity]),
    MulterModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<AllConfigType>,
      ): MulterModuleOptions => {
        return {
          fileFilter: (_request, file, callback) => {
            if (!ALLOWED_EXTENSIONS.test(file.originalname)) {
              return callback(
                new HttpException(
                  {
                    status: HttpStatus.UNPROCESSABLE_ENTITY,
                    errors: {
                      file: 'cantUploadFileType',
                    },
                  },
                  HttpStatus.UNPROCESSABLE_ENTITY,
                ),
                false,
              );
            }

            callback(null, true);
          },
          limits: {
            fileSize: configService.get('file.maxFileSize', { infer: true }),
          },
        };
      },
    }),
  ],
  controllers: [FilesController],
  providers: [FilesService, FileSerializationProfile, IsExist],
  exports: [FilesService],
})
export class FilesModule {}
