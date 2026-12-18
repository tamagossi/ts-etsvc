// Expected business and request errors. The app turns these into problem+json responses.
// Anything that is not an AppError is an unexpected failure and becomes a 500.
export class AppError extends Error {
  readonly code: string
  readonly status: number

  constructor(status: number, code: string, detail: string, options?: { cause?: unknown }) {
    super(detail, options)
    this.name = 'AppError'
    this.status = status
    this.code = code
  }
}

export const notFound = (detail: string): AppError => new AppError(404, 'not_found', detail)
