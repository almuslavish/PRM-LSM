import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  AiInputTooLargeError,
  AiProviderError,
  AiResponseError,
  generateJson,
  readAiConfig,
  type AiConfig,
} from './provider'

const schema = z.object({
  answer: z.string(),
  score: z.number(),
})

const config: AiConfig = {
  apiKey: 'test-key',
  baseUrl: 'https://example.test/v1',
  model: 'test-model',
  timeoutMs: 5_000,
  maxInputChars: 1_000,
  providerName: 'test-provider',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('readAiConfig', () => {
  it('returns null without an API key', () => {
    expect(readAiConfig({} as NodeJS.ProcessEnv)).toBeNull()
  })

  it('reads defaults and overrides', () => {
    const parsed = readAiConfig({
      AI_API_KEY: ' key ',
      AI_BASE_URL: 'https://example.test/v1///',
      AI_MODEL: 'custom-model',
      AI_TIMEOUT_MS: '12000',
      AI_MAX_INPUT_CHARS: '5000',
      AI_PROVIDER_NAME: 'custom-provider',
    } as unknown as NodeJS.ProcessEnv)

    expect(parsed).toEqual({
      apiKey: 'key',
      baseUrl: 'https://example.test/v1',
      model: 'custom-model',
      timeoutMs: 12_000,
      maxInputChars: 5_000,
      providerName: 'custom-provider',
    })
  })

  it('falls back when numeric settings are invalid', () => {
    const parsed = readAiConfig({
      AI_API_KEY: 'key',
      AI_TIMEOUT_MS: '-1',
      AI_MAX_INPUT_CHARS: 'nope',
    } as unknown as NodeJS.ProcessEnv)

    expect(parsed?.timeoutMs).toBe(45_000)
    expect(parsed?.maxInputChars).toBe(60_000)
  })
})

describe('generateJson', () => {
  it('sends a JSON-mode request and validates the response', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchImpl: typeof fetch = async (input, init) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        init,
      })
      return jsonResponse({
        choices: [
          {
            message: {
              content:
                '```json\n{"answer":"Use supplier A","score":91}\n```',
            },
          },
        ],
        usage: { prompt_tokens: 120, completion_tokens: 30 },
      })
    }

    const result = await generateJson(config, {
      system: 'System',
      user: 'User',
      schema,
      maxOutputTokens: 500,
      fetchImpl,
    })

    expect(result.data).toEqual({ answer: 'Use supplier A', score: 91 })
    expect(result.usage).toEqual({ inputTokens: 120, outputTokens: 30 })
    expect(result.provider).toBe('test-provider')
    expect(result.model).toBe('test-model')

    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://example.test/v1/chat/completions')
    const headers = new Headers(calls[0].init?.headers)
    expect(headers.get('authorization')).toBe('Bearer test-key')
    const body = JSON.parse(String(calls[0].init?.body)) as Record<
      string,
      unknown
    >
    expect(body.model).toBe('test-model')
    expect(body.response_format).toEqual({ type: 'json_object' })
    expect(body.max_tokens).toBe(500)
  })

  it('rejects responses that do not match the schema', async () => {
    const fetchImpl: typeof fetch = async () =>
      jsonResponse({
        choices: [{ message: { content: '{"answer":"x","score":"high"}' } }],
      })

    await expect(
      generateJson(config, {
        system: 'System',
        user: 'User',
        schema,
        fetchImpl,
      }),
    ).rejects.toBeInstanceOf(AiResponseError)
  })

  it('rejects non-JSON content', async () => {
    const fetchImpl: typeof fetch = async () =>
      jsonResponse({
        choices: [{ message: { content: 'not json' } }],
      })

    await expect(
      generateJson(config, {
        system: 'System',
        user: 'User',
        schema,
        fetchImpl,
      }),
    ).rejects.toThrow(/not valid JSON/i)
  })

  it('maps provider failures to retryable errors', async () => {
    const fetchImpl: typeof fetch = async () => jsonResponse({}, 429)

    await expect(
      generateJson(config, {
        system: 'System',
        user: 'User',
        schema,
        fetchImpl,
      }),
    ).rejects.toMatchObject({
      name: 'AiProviderError',
      status: 429,
      retryable: true,
    } satisfies Partial<AiProviderError>)
  })

  it('rejects oversized input before calling the provider', async () => {
    let called = false
    const fetchImpl: typeof fetch = async () => {
      called = true
      return jsonResponse({})
    }

    await expect(
      generateJson(
        { ...config, maxInputChars: 3 },
        {
          system: 'System',
          user: 'User',
          schema,
          fetchImpl,
        },
      ),
    ).rejects.toBeInstanceOf(AiInputTooLargeError)
    expect(called).toBe(false)
  })
})
