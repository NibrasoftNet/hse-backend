import { HttpException, HttpStatus } from '@nestjs/common';

export interface HttpError {
  message?: string;
  status?: number;
}

export class HttpResponseException extends HttpException {
  constructor(error: HttpError = {}) {
    super(
      error.message ?? 'Internal Server Error',
      error.status ?? HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
