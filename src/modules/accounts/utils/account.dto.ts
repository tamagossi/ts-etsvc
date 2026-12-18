import { accountTypes, type Account } from '../model/account.model.js'

// Snake_case JSON contract. Never return the Account model or a database row directly.
export interface AccountResponse {
  balance: number
  created_at: string
  currency: string
  currency_exponent: number
  id: number
  name: string
  type: string
  updated_at: string
}

export const toAccountResponse = (account: Account): AccountResponse => ({
  balance: account.balance,
  created_at: account.createdAt.toISOString(),
  currency: account.currency,
  currency_exponent: account.currencyExponent,
  id: account.id,
  name: account.name,
  type: account.type,
  updated_at: account.updatedAt.toISOString(),
})

// Fastify JSON Schema. The handler checks shape; business rules live in the usecase.
const idParam = {
  properties: { id: { maximum: Number.MAX_SAFE_INTEGER, minimum: 1, type: 'integer' } },
  required: ['id'],
  type: 'object',
} as const

const accountBody = {
  additionalProperties: false,
  properties: {
    name: { maxLength: 100, minLength: 1, pattern: '\\S', type: 'string' },
    type: { enum: accountTypes, type: 'string' },
  },
  type: 'object',
} as const

export const accountSchemas = {
  create: {
    body: {
      additionalProperties: false,
      properties: {
        currency: { pattern: '^[A-Z]{3}$', type: 'string' },
        name: accountBody.properties.name,
        opening_balance: {
          maximum: Number.MAX_SAFE_INTEGER,
          minimum: -Number.MAX_SAFE_INTEGER,
          type: 'integer',
        },
        type: accountBody.properties.type,
      },
      required: ['name', 'type'],
      type: 'object',
    },
  },
  get: { params: idParam },
  list: {
    querystring: {
      additionalProperties: false,
      properties: {
        limit: { default: 20, maximum: 100, minimum: 1, type: 'integer' },
        offset: { default: 0, minimum: 0, type: 'integer' },
      },
      type: 'object',
    },
  },
  remove: { params: idParam },
  update: {
    body: {
      ...accountBody,
      minProperties: 1,
    },
    params: idParam,
  },
} as const
