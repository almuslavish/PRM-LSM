import { describe, expect, it } from 'vitest'
import {
  deliverRfq,
  handleRfqRequest,
  isRfqRequest,
  type RfqRequest,
} from './rfq'

type FetchCall = { url: string; init?: RequestInit }

function createFetch(response: Response) {
  const calls: FetchCall[] = []
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({
      url: input instanceof Request ? input.url : String(input),
      init,
    })
    return response
  }
  return { fetchImpl, calls }
}

const validRequest: RfqRequest = {
  supplierId: 'novapack-solutions',
  fullName: 'Jordan Lee',
  email: 'jordan@acmeretail.com',
  company: 'Acme Retail Co.',
  product: 'Custom mailer boxes',
  quantity: '5000',
  targetUnitPrice: '0.85',
  targetLeadTime: '21',
  destination: 'United States',
  message: 'Recycled board preferred. Please include samples.',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('deliverRfq', () => {
  it('sends an email through Resend to the selected supplier', async () => {
    const { fetchImpl, calls } = createFetch(jsonResponse({ id: 'email_123' }))

    const result = await deliverRfq(validRequest, {
      resendApiKey: 're_test',
      fromEmail: 'rfq@sourcely.app',
      fetchImpl,
    })

    expect(result).toEqual({
      delivered: true,
      provider: 'resend',
      id: 'email_123',
    })
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://api.resend.com/emails')

    const body = JSON.parse(String(calls[0].init?.body))
    expect(body.from).toBe('rfq@sourcely.app')
    expect(body.to).toEqual(['sales@novapack.example.com'])
    expect(body.reply_to).toBe('jordan@acmeretail.com')
    expect(body.subject).toContain('Custom mailer boxes')
    expect(body.text).toContain('Acme Retail Co.')
  })

  it('supports a destination override and BCC', async () => {
    const { fetchImpl, calls } = createFetch(jsonResponse({ id: 'email_456' }))

    await deliverRfq(validRequest, {
      resendApiKey: 're_test',
      fromEmail: 'rfq@sourcely.app',
      toEmail: 'inbox@sourcely.app',
      bccEmail: 'log@sourcely.app',
      fetchImpl,
    })

    const body = JSON.parse(String(calls[0].init?.body))
    expect(body.to).toEqual(['inbox@sourcely.app'])
    expect(body.bcc).toEqual(['log@sourcely.app'])
  })

  it('reports provider failures', async () => {
    const { fetchImpl } = createFetch(jsonResponse({ error: 'nope' }, 500))

    const result = await deliverRfq(validRequest, {
      resendApiKey: 're_test',
      fromEmail: 'rfq@sourcely.app',
      fetchImpl,
    })

    expect(result).toEqual({
      delivered: false,
      reason: 'Email provider error (500).',
    })
  })

  it('survives network failures', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new Error('offline')
    }

    const result = await deliverRfq(validRequest, {
      resendApiKey: 're_test',
      fromEmail: 'rfq@sourcely.app',
      fetchImpl,
    })

    expect(result).toEqual({
      delivered: false,
      reason: 'Email provider error (502).',
    })
  })

  it('falls back to a webhook when no email provider is configured', async () => {
    const { fetchImpl, calls } = createFetch(jsonResponse({ ok: true }))

    const result = await deliverRfq(validRequest, {
      webhookUrl: 'https://hooks.example.com/rfq',
      fetchImpl,
    })

    expect(result).toEqual({ delivered: true, provider: 'webhook' })
    expect(calls[0].url).toBe('https://hooks.example.com/rfq')
    const body = JSON.parse(String(calls[0].init?.body))
    expect(body.supplier.id).toBe('novapack-solutions')
    expect(body.request.product).toBe('Custom mailer boxes')
  })

  it('reports when no delivery provider is configured', async () => {
    const result = await deliverRfq(validRequest, {})
    expect(result).toEqual({
      delivered: false,
      reason: 'No RFQ delivery provider is configured.',
    })
  })

  it('rejects unknown suppliers and invalid details', async () => {
    const unknown = await deliverRfq(
      { ...validRequest, supplierId: 'missing-supplier' },
      { webhookUrl: 'https://hooks.example.com/rfq' },
    )
    expect(unknown.delivered).toBe(false)

    const invalid = await deliverRfq(
      { ...validRequest, email: 'not-an-email' },
      { webhookUrl: 'https://hooks.example.com/rfq' },
    )
    expect(invalid.delivered).toBe(false)
  })
})

describe('isRfqRequest', () => {
  it('validates the request shape', () => {
    expect(isRfqRequest(validRequest)).toBe(true)
    expect(isRfqRequest({})).toBe(false)
    expect(isRfqRequest({ ...validRequest, supplierId: 1 })).toBe(false)
    expect(isRfqRequest({ ...validRequest, message: undefined })).toBe(false)
  })
})

describe('handleRfqRequest', () => {
  const config = {
    resendApiKey: 're_test',
    fromEmail: 'rfq@sourcely.app',
    allowedOrigin: 'https://almuslavish.github.io',
  }

  it('answers CORS preflight requests', async () => {
    const response = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq', { method: 'OPTIONS' }),
      config,
    )

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(
      'https://almuslavish.github.io',
    )
  })

  it('rejects unsupported methods', async () => {
    const response = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq'),
      config,
    )
    expect(response.status).toBe(405)
  })

  it('rejects invalid JSON and invalid requests', async () => {
    const badJson = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq', {
        method: 'POST',
        body: '{',
      }),
      config,
    )
    expect(badJson.status).toBe(400)

    const badShape = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq', {
        method: 'POST',
        body: JSON.stringify({ supplierId: 'novapack-solutions' }),
      }),
      config,
    )
    expect(badShape.status).toBe(400)
  })

  it('returns 200 when the RFQ is delivered', async () => {
    const { fetchImpl } = createFetch(jsonResponse({ id: 'email_789' }))

    const response = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(validRequest),
      }),
      { ...config, fetchImpl },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      delivered: true,
      provider: 'resend',
      id: 'email_789',
    })
  })

  it('returns 502 when delivery fails', async () => {
    const { fetchImpl } = createFetch(jsonResponse({ error: 'nope' }, 500))

    const response = await handleRfqRequest(
      new Request('https://rfq.example.com/api/rfq', {
        method: 'POST',
        body: JSON.stringify(validRequest),
      }),
      { ...config, fetchImpl },
    )

    expect(response.status).toBe(502)
  })
})
