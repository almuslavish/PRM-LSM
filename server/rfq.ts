import {
  composeRfqMessage,
  hasRfqErrors,
  validateRfq,
  type RfqFormValues,
} from '../lib/rfq'
import { getSupplier } from '../lib/suppliers'

export type RfqRequest = RfqFormValues & {
  supplierId: string
}

export type RfqDeliveryConfig = {
  resendApiKey?: string
  fromEmail?: string
  toEmail?: string
  bccEmail?: string
  webhookUrl?: string
  allowedOrigin?: string
  fetchImpl?: typeof fetch
}

export type RfqDeliveryResult =
  | { delivered: true; provider: 'resend' | 'webhook'; id?: string }
  | { delivered: false; reason: string }

const rfqFields = [
  'fullName',
  'email',
  'company',
  'product',
  'quantity',
  'targetUnitPrice',
  'targetLeadTime',
  'destination',
  'message',
] as const

export function readRfqConfig(
  env: NodeJS.ProcessEnv = process.env,
): RfqDeliveryConfig {
  return {
    resendApiKey: env.RESEND_API_KEY,
    fromEmail: env.RFQ_FROM_EMAIL,
    toEmail: env.RFQ_TO_EMAIL,
    bccEmail: env.RFQ_BCC_EMAIL,
    webhookUrl: env.RFQ_WEBHOOK_URL,
    allowedOrigin: env.RFQ_ALLOWED_ORIGIN,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isRfqRequest(value: unknown): value is RfqRequest {
  if (!isRecord(value)) return false
  if (typeof value.supplierId !== 'string') return false
  return rfqFields.every((field) => typeof value[field] === 'string')
}

function toFormValues(request: RfqRequest): RfqFormValues {
  return {
    fullName: request.fullName,
    email: request.email,
    company: request.company,
    product: request.product,
    quantity: request.quantity,
    targetUnitPrice: request.targetUnitPrice,
    targetLeadTime: request.targetLeadTime,
    destination: request.destination,
    message: request.message,
  }
}

export async function deliverRfq(
  request: RfqRequest,
  config: RfqDeliveryConfig = readRfqConfig(),
): Promise<RfqDeliveryResult> {
  const supplier = getSupplier(request.supplierId)
  if (!supplier) {
    return { delivered: false, reason: 'Unknown supplier.' }
  }

  const values = toFormValues(request)
  if (hasRfqErrors(validateRfq(values))) {
    return { delivered: false, reason: 'Invalid RFQ details.' }
  }

  const message = composeRfqMessage({
    ...values,
    supplierName: supplier.name,
  })
  const fetchImpl = config.fetchImpl ?? fetch
  const send = async (url: string, init: RequestInit) => {
    try {
      return await fetchImpl(url, init)
    } catch {
      return new Response(null, { status: 502 })
    }
  }

  if (config.resendApiKey && config.fromEmail) {
    const to = config.toEmail?.trim() || supplier.email

    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.resendApiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: [to],
        reply_to: values.email.trim(),
        subject: message.subject,
        text: message.body,
        ...(config.bccEmail ? { bcc: [config.bccEmail] } : {}),
      }),
    })

    if (!response.ok) {
      return {
        delivered: false,
        reason: `Email provider error (${response.status}).`,
      }
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string }
    return { delivered: true, provider: 'resend', id: data.id }
  }

  if (config.webhookUrl) {
    const response = await send(config.webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        supplier: {
          id: supplier.id,
          name: supplier.name,
          email: supplier.email,
        },
        subject: message.subject,
        body: message.body,
        request: values,
      }),
    })

    if (!response.ok) {
      return {
        delivered: false,
        reason: `Webhook error (${response.status}).`,
      }
    }

    return { delivered: true, provider: 'webhook' }
  }

  return {
    delivered: false,
    reason: 'No RFQ delivery provider is configured.',
  }
}

function corsHeaders(config: RfqDeliveryConfig): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': config.allowedOrigin?.trim() || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'content-type': 'application/json' },
  })
}

export async function handleRfqRequest(
  request: Request,
  config: RfqDeliveryConfig = readRfqConfig(),
): Promise<Response> {
  const headers = corsHeaders(config)

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, headers)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, headers)
  }

  if (!isRfqRequest(body)) {
    return jsonResponse({ error: 'Invalid RFQ request' }, 400, headers)
  }

  const result = await deliverRfq(body, config)
  return jsonResponse(result, result.delivered ? 200 : 502, headers)
}
