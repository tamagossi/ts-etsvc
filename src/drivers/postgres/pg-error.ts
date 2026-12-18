import { DatabaseError } from 'pg'

import { AppError } from '../../shared/errors/app-error.js'

// Maps Postgres constraint violations to HTTP-facing errors. Anything else is returned unchanged
// so it stays an unexpected failure (500).
export const mapPgError = (error: unknown): unknown => {
  if (!(error instanceof DatabaseError)) return error

  switch (error.code) {
    case '23503':
      return new AppError(409, 'resource_in_use', 'The record is still used by other data.', {
        cause: error,
      })
    case '23505':
      // Our unique indexes on names end in `_name_active_key`. Any other unique violation is a generic conflict.
      if (error.constraint?.endsWith('_name_active_key')) {
        return new AppError(409, 'name_taken', 'A record with this name already exists.', {
          cause: error,
        })
      }

      return new AppError(409, 'conflict', 'The record conflicts with existing data.', {
        cause: error,
      })
    case '23514':
      return new AppError(422, 'invariant_violated', 'The change breaks a stored rule.', {
        cause: error,
      })
    default:
      return error
  }
}
