import type { z } from 'zod'
import {
  AiInputTooLargeError,
  AiNotConfiguredError,
  AiProviderError,
  AiResponseError,
  generateJson,
  readAiConfig,
  type AiJsonResult,
} from './provider'
import { assertAiQuota, recordAiUsage } from './usage'
import { checkRateLimit } from '../rate-limit'
import { ApiError, serviceUnavailable } from '../http'

export async function runAiJson<T>(input: {
  orgId: string
  uid: string
  action: string
  monthlyLimit: number
  system: string
  user: string
  schema: z.ZodType<T>
  maxOutputTokens?: number
  fetchImpl?: typeof fetch
}): Promise<AiJsonResult<T>> {
  const config = readAiConfig()
  if (!config) throw new AiNotConfiguredError()

  const limit = checkRateLimit(`${input.orgId}:${input.uid}:${input.action}`, 12)
  if (!limit.ok) {
    throw new ApiError(
      429,
      'rate_limited',
      `Too many AI requests. Try again in ${limit.retryAfterSeconds} seconds.`,
    )
  }

  await assertAiQuota(input.orgId, input.monthlyLimit)

  let result: AiJsonResult<T>
  try {
    result = await generateJson(config, {
      system: input.system,
      user: input.user,
      schema: input.schema,
      maxOutputTokens: input.maxOutputTokens,
      fetchImpl: input.fetchImpl,
    })
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      throw serviceUnavailable(error.message)
    }
    if (error instanceof AiInputTooLargeError) {
      throw new ApiError(413, 'ai_input_too_large', error.message)
    }
    if (error instanceof AiProviderError) {
      throw new ApiError(
        error.status === 429 ? 429 : 502,
        error.status === 429 ? 'ai_rate_limited' : 'ai_provider_error',
        error.message,
        { retryable: error.retryable },
      )
    }
    if (error instanceof AiResponseError) {
      throw new ApiError(502, 'ai_invalid_response', error.message, {
        issues: error.issues,
      })
    }
    throw error
  }

  await recordAiUsage({
    orgId: input.orgId,
    uid: input.uid,
    action: input.action,
    inputTokens: result.usage.inputTokens,
    outputTokens: result.usage.outputTokens,
    model: result.model,
    provider: result.provider,
  })

  return result
}

export function aiConfigAvailable(): boolean {
  return readAiConfig() !== null
}
