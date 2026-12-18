import { STATUS_CODES } from 'node:http'

export interface ProblemDetails {
  code: string
  detail: string
  errors?: { message: string; path: string }[]
  instance: string
  status: number
  title: string
  type: string
}

// RFC 9457 body. `code` is our stable machine-readable identifier.
export const toProblem = (input: {
  code: string
  detail: string
  errors?: { message: string; path: string }[]
  instance: string
  status: number
}): ProblemDetails => ({
  code: input.code,
  detail: input.detail,
  ...(input.errors ? { errors: input.errors } : {}),
  instance: input.instance,
  status: input.status,
  title: STATUS_CODES[input.status] ?? 'Error',
  type: 'about:blank',
})
