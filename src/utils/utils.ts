import { HttpException, HttpStatus, ValidationError } from '@nestjs/common';
import { validateOrReject } from 'class-validator';
import type { ClassConstructor } from 'class-transformer';
import { plainToInstance } from 'class-transformer';
import { ObjectLiteral, Repository } from 'typeorm';
import crypto from 'node:crypto';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';

export class Utils {
  static generateErrors(errors: ValidationError[]): Record<string, string> {
    return errors.reduce<Record<string, string>>(
      (accumulator, currentValue) => {
        accumulator[currentValue.property] =
          (currentValue.children?.length ?? 0) > 0
            ? Object.values(
                this.generateErrors(currentValue.children ?? []),
              ).join(', ')
            : Object.values(currentValue.constraints ?? {}).join(', ');

        return accumulator;
      },
      {},
    );
  }

  /**
   * Validates a DTO instance using class-validator and rejects if invalid.
   * @param dtoClass - The DTO class (e.g. CreateUserDto)
   * @param data - The plain object to validate
   * @returns The validated DTO instance
   */
  static async validateDtoOrFail<T extends object>(
    dtoClass: ClassConstructor<T>,
    data: unknown,
  ): Promise<T> {
    const dto = plainToInstance(dtoClass, data);

    try {
      await validateOrReject(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      return dto;
    } catch (errors: unknown) {
      const validationErrors = Array.isArray(errors)
        ? (errors as ValidationError[])
        : [];
      const formattedErrors = Utils.generateErrors(validationErrors);

      throw new HttpException(
        {
          status: HttpStatus.PRECONDITION_FAILED,
          errors: {
            validation: Object.values(formattedErrors).join('. ').trim(),
          },
        },
        HttpStatus.PRECONDITION_FAILED,
      );
    }
  }

  static getKeyByValue<T extends Record<string, string | number>>(
    enumObject: T,
    value: string | number,
  ): keyof T | undefined {
    const entry = Object.entries(enumObject).find(
      ([, enumValue]) => enumValue === value,
    );

    return entry?.[0] as keyof T | undefined;
  }

  static createRepositoryMock<T extends ObjectLiteral>(): Repository<T> {
    return new Proxy({} as Repository<T>, {
      get: () => () => Promise.resolve(undefined),
    });
  }

  static createSessionHash(): string {
    return crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');
  }
}
