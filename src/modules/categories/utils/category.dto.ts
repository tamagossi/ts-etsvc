import { categoryKinds, type Category } from '../model/category.model.js'

export interface CategoryResponse {
  created_at: string
  id: number
  kind: string
  name: string
  updated_at: string
}

export const toCategoryResponse = (category: Category): CategoryResponse => ({
  created_at: category.createdAt.toISOString(),
  id: category.id,
  kind: category.kind,
  name: category.name,
  updated_at: category.updatedAt.toISOString(),
})

const idParam = {
  properties: { id: { maximum: Number.MAX_SAFE_INTEGER, minimum: 1, type: 'integer' } },
  required: ['id'],
  type: 'object',
} as const

const nameSchema = { maxLength: 100, minLength: 1, pattern: '\\S', type: 'string' } as const
const kindSchema = { enum: categoryKinds, type: 'string' } as const

export const categorySchemas = {
  create: {
    body: {
      additionalProperties: false,
      properties: { kind: kindSchema, name: nameSchema },
      required: ['name', 'kind'],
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
      additionalProperties: false,
      minProperties: 1,
      properties: { kind: kindSchema, name: nameSchema },
      type: 'object',
    },
    params: idParam,
  },
} as const
