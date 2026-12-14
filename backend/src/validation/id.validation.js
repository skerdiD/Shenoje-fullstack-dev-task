
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';

const idSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .positive()
      .max(2147483647)
  );

export function validateId(value) {
  const result = idSchema.safeParse(value);

  if (!result.success) {
    throw new AppError(
      400,
      'ID-ja nuk është e vlefshme.'
    );
  }

  return result.data;
}
