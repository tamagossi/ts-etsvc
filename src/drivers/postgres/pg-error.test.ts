import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { DatabaseError } from 'pg'

import { AppError } from '../../shared/errors/app-error.js'
import { mapPgError } from './pg-error.js'

const pgError = (code: string, constraint?: string): DatabaseError => {
  const error = new DatabaseError('db failure', 0, 'error')
  error.code = code
  if (constraint) error.constraint = constraint
  return error
}

describe('mapPgError', () => {
  it('maps a name unique violation to 409 name_taken', () => {
    const mapped = mapPgError(pgError('23505', 'accounts_user_name_active_key'))

    assert.ok(mapped instanceof AppError)
    assert.equal(mapped.status, 409)
    assert.equal(mapped.code, 'name_taken')
  })

  it('maps other unique violations to a generic 409 conflict', () => {
    const mapped = mapPgError(pgError('23505', 'accounts_pkey'))

    assert.ok(mapped instanceof AppError)
    assert.equal(mapped.code, 'conflict')
  })

  it('maps a check violation to 422 invariant_violated', () => {
    const mapped = mapPgError(pgError('23514', 'accounts_balance_sign_by_type'))

    assert.ok(mapped instanceof AppError)
    assert.equal(mapped.status, 422)
  })

  it('maps a foreign key violation to 409 resource_in_use', () => {
    const mapped = mapPgError(pgError('23503'))

    assert.ok(mapped instanceof AppError)
    assert.equal(mapped.status, 409)
    assert.equal(mapped.code, 'resource_in_use')
  })

  it('leaves unknown database errors unchanged so they stay 500', () => {
    const original = pgError('08006')

    assert.equal(mapPgError(original), original)
  })

  it('leaves non-database errors unchanged', () => {
    const original = new Error('boom')

    assert.equal(mapPgError(original), original)
  })
})
