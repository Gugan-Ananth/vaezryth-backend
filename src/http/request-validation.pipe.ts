import {
  BadRequestException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
export const requestValidationPipe = new StandardSchemaValidationPipe({
  // Validation errors must never echo task text or rejected speech fields.
  exceptionFactory: () =>
    new BadRequestException({
      error: {
        code: 'INVALID_INPUT',
        message: 'Invalid request fields.',
      },
    }),
});
