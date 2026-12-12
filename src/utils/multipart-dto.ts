import { HttpException, HttpStatus } from '@nestjs/common';
import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate } from 'class-validator';
import { Utils } from './utils.js';

/**
 * Reads a DTO out of a multipart request.
 *
 * A multipart request carries the JSON body in a text field, so the field is parsed
 * and validated here with the same rules the global validation pipe applies to a
 * JSON body.
 */
export async function parseMultipartDto<T extends object>(
  dtoClass: ClassConstructor<T>,
  value: string | Record<string, unknown> | undefined,
): Promise<T> {
  if (value === undefined || value === null || value === '') {
    throw new HttpException(
      {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: { data: 'The request body is required.' },
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }

  let parsed: Record<string, unknown> = {};
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value) as Record<string, unknown>;
    } catch {
      throw new HttpException(
        {
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: { data: 'The request body is not valid JSON.' },
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  } else {
    parsed = value;
  }

  const instance = plainToInstance<T, Record<string, unknown>>(
    dtoClass,
    parsed,
  );
  const errors = await validate(instance, {
    whitelist: true,
    forbidUnknownValues: true,
  });

  if (errors.length > 0) {
    throw new HttpException(
      {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: Utils.generateErrors(errors),
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }

  return instance;
}
