import type { FieldErrors } from '@/lib/validation';

/** An expected problem. `code` has a sentence in both dictionaries under `api`. */
export class AppError extends Error {
  constructor(public code: string, public status = 400, public fields?: FieldErrors) {
    super(code);
  }
}
export const invalid = (fields: FieldErrors) => new AppError('validation', 422, fields);
