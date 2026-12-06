import { z } from 'zod'

export type AiConfig = {
  apiKey: string
  baseUrl: string
  model: string
  timeoutMs: number
  maxInputChars: number
  maxOutputTokens: number
  providerName: string
}

export type AiUsage = {
  inputTokens: number | null
  outputTokens: number | null
}

export type AiJsonResult<T> = {
  data: T
  usage: AiUsage
  provider: string
  model: string
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super(
      'AI is not configured. Set AI_API_KEY, or set AI_BASE_URL to a keyless OpenAI-compatible endpoint (for example an open-source model server).',
    )
    this.name = 'AiNotConfiguredError'
  }
}

export class AiProviderError extends Error {
  readonly status: number | null
  readonly retryable: boolean

  constructor(message: string, status: number | null, retryable: boolean) {
    super(message)
    this.name = 'AiProviderError'
    this.status = status
    this.retryable = retryable
  }
}

export class AiResponseError extends Error {
  readonly issues: string[]

  constructor(message: string, issues: string[] = []) {
    super(message)
    this.name = 'AiResponseError'
    this.issues = issues
  }
}

export class AiInputTooLargeError extends Error {
  constructor() {
    super('The AI request input is too large. Reduce the document or quotation data size.')
    this.name = 'AiInputTooLargeError'
  }
}

function parsePositiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function readAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig | null {
  const apiKey = env.AI_API_KEY?.trim() || ''
  const explicitBaseUrl = env.AI_BASE_URL?.trim()

  // A configuration is usable if it either has an API key (defaults to the
  // OpenAI API) or points at a keyless OpenAI-compatible endpoint such as
  // Pollinations (open-source models) or a local Ollama server.
  if (!apiKey && !explicitBaseUrl) return null

  const baseUrl = (explicitBaseUrl || 'https://api.openai.com/v1').replace(
    /\/+$/,
    '',
  )
  const model =
    env.AI_MODEL?.trim() || (apiKey ? 'gpt-4o-mini' : 'openai-fast')

  return {
    apiKey,
    baseUrl,
    model,
    timeoutMs: parsePositiveInteger(env.AI_TIMEOUT_MS, 45_000),
    maxInputChars: parsePositiveInteger(env.AI_MAX_INPUT_CHARS, 60_000),
    maxOutputTokens: parsePositiveInteger(env.AI_MAX_OUTPUT_TOKENS, 4_096),
    providerName: env.AI_PROVIDER_NAME?.trim() || 'openai-compatible',
  }
}

export function isAiConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return readAiConfig(env) !== null
}

function stripCodeFences(content: string): string {
  const trimmed = content.trim()
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  if (fenced) return fenced[1].trim()

  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1)

  return trimmed
}

function extractOutputText(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const choices = record.choices
  if (!Array.isArray(choices) || choices.length === 0) return null
  const first = choices[0] as Record<string, unknown>
  const message = first.message
  if (!message || typeof message !== 'object') return null
  const content = (message as Record<string, unknown>).content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    const parts = content
      .map((part) => {
        if (!part || typeof part !== 'object') return ''
        const text = (part as Record<string, unknown>).text
        return typeof text === 'string' ? text : ''
      })
      .filter(Boolean)
    return parts.length > 0 ? parts.join('\n') : null
  }
  return null
}

export type AiJsonRequestOptions<T> = {
  system: string
  user: string
  schema: z.ZodType<T>
  maxOutputTokens?: number
  temperature?: number
  fetchImpl?: typeof fetch
}

export async function generateJson<T>(
  config: AiConfig,
  options: AiJsonRequestOptions<T>,
): Promise<AiJsonResult<T>> {
  const inputLength = options.system.length + options.user.length
  if (inputLength > config.maxInputChars) {
    throw new AiInputTooLargeError()
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs)

  let response: Response
  try {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
    }
    if (config.apiKey) {
      headers.authorization = `Bearer ${config.apiKey}`
    }

    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: options.system },
          { role: 'user', content: options.user },
        ],
        temperature: options.temperature ?? 0.1,
        max_tokens: Math.min(
          options.maxOutputTokens ?? 2_400,
          config.maxOutputTokens,
        ),
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new AiProviderError(
        'The AI provider did not respond within the configured timeout.',
        null,
        true,
      )
    }
    throw new AiProviderError(
      'The AI provider could not be reached.',
      null,
      true,
    )
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500
    throw new AiProviderError(
      response.status === 401 || response.status === 403
        ? 'The AI provider rejected the server credentials.'
        : response.status === 429
          ? 'The AI provider rate limit was reached. Try again shortly.'
          : `The AI provider returned an error (${response.status}).`,
      response.status,
      retryable,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new AiResponseError('The AI provider returned a non-JSON response.')
  }

  const content = extractOutputText(payload)
  if (!content) {
    throw new AiResponseError('The AI provider returned an empty response.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(stripCodeFences(content))
  } catch {
    throw new AiResponseError(
      'The AI provider response was not valid JSON.',
    )
  }

  const validation = options.schema.safeParse(parsed)
  if (!validation.success) {
    throw new AiResponseError(
      'The AI provider response did not match the required schema.',
      validation.error.issues
        .slice(0, 8)
        .map((issue) => {
          const path = issue.path.join('.')
          return path ? `${path}: ${issue.message}` : issue.message
        }),
    )
  }

  const record = payload as Record<string, unknown>
  const usageRecord =
    record.usage && typeof record.usage === 'object'
      ? (record.usage as Record<string, unknown>)
      : null

  return {
    data: validation.data,
    usage: {
      inputTokens:
        usageRecord && typeof usageRecord.prompt_tokens === 'number'
          ? usageRecord.prompt_tokens
          : null,
      outputTokens:
        usageRecord && typeof usageRecord.completion_tokens === 'number'
          ? usageRecord.completion_tokens
          : null,
    },
    provider: config.providerName,
    model: config.model,
  }
}
