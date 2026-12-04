import { z } from 'zod'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function badRequest(message: string, details?: unknown): ApiError {
  return new ApiError(400, 'bad_request', message, details)
}

export function unauthorized(message = 'Authentication required.'): ApiError {
  return new ApiError(401, 'unauthorized', message)
}

export function forbidden(message = 'You do not have access to this organization or action.'): ApiError {
  return new ApiError(403, 'forbidden', message)
}

export function notFound(message = 'The requested record was not found.'): ApiError {
  return new ApiError(404, 'not_found', message)
}

export function conflict(message: string): ApiError {
  return new ApiError(409, 'conflict', message)
}

export function serviceUnavailable(message: string): ApiError {
  return new ApiError(503, 'service_unavailable', message)
}

export async function readJsonBody(request: Request): Promise<unknown> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    throw badRequest('The request body must be valid JSON.')
  }
  return body
}

export function parseWithSchema<T extends z.ZodTypeAny>(
  schema: T,
  value: unknown,
): z.infer<T> {
  const result = schema.safeParse(value)
  if (!result.success) {
    const message = result.error.issues
      .slice(0, 6)
      .map((issue) => {
        const path = issue.path.join('.')
        return path ? `${path}: ${issue.message}` : issue.message
      })
      .join('; ')
    throw badRequest(`Invalid request: ${message}`, result.error.issues)
  }
  return result.data
}

function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      {
        error: error.message,
        code: error.code,
        ...(error.details ? { details: error.details } : {}),
      },
      { status: error.status },
    )
  }

  if (error instanceof z.ZodError) {
    return Response.json(
      {
        error: 'The response or request data failed validation.',
        code: 'validation_error',
        details: error.issues.slice(0, 10),
      },
      { status: 400 },
    )
  }

  const name = error instanceof Error ? error.name : ''
  if (name === 'FirebaseAdminNotConfiguredError') {
    return Response.json(
      {
        error:
          'Firebase Admin is not configured on the server. Add the server-side Firebase Admin environment variables.',
        code: 'firebase_admin_not_configured',
      },
      { status: 503 },
    )
  }

  console.error('[api] Unhandled error:', name || 'UnknownError')

  return Response.json(
    {
      error: 'An unexpected server error occurred. No changes were reported as successful.',
      code: 'internal_error',
    },
    { status: 500 },
  )
}

export async function handleApi(
  handler: () => Promise<Response>,
): Promise<Response> {
  try {
    return await handler()
  } catch (error) {
    return errorResponse(error)
  }
}

export function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (!header) return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match ? match[1].trim() : null
}
