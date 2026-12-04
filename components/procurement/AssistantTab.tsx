'use client'

import { useState } from 'react'
import {
  Bot,
  Loader2,
  MessageSquareText,
  Send,
  ShieldAlert,
} from 'lucide-react'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import type {
  AssistantResponse,
  MembershipRole,
  ProcurementRequest,
} from '@/lib/procurement/schemas'
import {
  Alert,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
  SectionHeading,
} from './ui'

type AssistantApiResponse = {
  response: AssistantResponse
  provider: string
  model: string
}

const suggestions = [
  'Summarize the key commercial risks in this procurement request.',
  'What information should I request from suppliers before awarding?',
  'Draft a short clarification email asking each supplier to confirm delivery and tax assumptions.',
  'Explain how the calculated quotation totals differ from the quoted totals.',
]

export default function AssistantTab({
  orgId,
  role,
  requests,
}: {
  orgId: string
  role: MembershipRole
  requests: ProcurementRequest[]
}) {
  const [requestId, setRequestId] = useState('')
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AssistantApiResponse | null>(null)

  const selectedRequest =
    requests.find((request) => request.id === requestId) ?? null

  const ask = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const response = await apiJson<AssistantApiResponse>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          orgId,
          question: question.trim(),
          requestId: requestId || null,
        }),
      })
      setResult(response)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='space-y-5'>
      <SectionHeading
        eyebrow='AI assistant'
        title='Ask about procurement context, not hidden data'
        description='The assistant receives the selected request and its saved quotation summaries. It is advisory, cannot award suppliers, and must not invent missing commercial terms.'
        action={
          <span className='rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold capitalize text-primary'>
            {role} access
          </span>
        }
      />

      <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
        <form onSubmit={ask} className='space-y-4'>
          <div>
            <label className={labelClass} htmlFor='assistant-request'>
              Procurement request context
            </label>
            <select
              id='assistant-request'
              value={requestId}
              onChange={(event) => setRequestId(event.target.value)}
              className={`${inputClass} mt-1.5`}
            >
              <option value=''>No request context</option>
              {requests.map((request) => (
                <option key={request.id} value={request.id}>
                  {request.title}
                </option>
              ))}
            </select>
            {selectedRequest ? (
              <p className='mt-1 text-xs text-muted'>
                Includes {selectedRequest.items.length} requirement line(s)
                {selectedRequest.budget
                  ? ` and a budget in ${selectedRequest.budget.currency}`
                  : ' with no budget set'}
                . Saved quotations for this request are included.
              </p>
            ) : null}
          </div>

          <div>
            <label className={labelClass} htmlFor='assistant-question'>
              Question
            </label>
            <textarea
              id='assistant-question'
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              className={`${inputClass} mt-1.5 min-h-28`}
              placeholder='Ask for a risk summary, clarification checklist, or explanation of the calculated comparison.'
              required
              minLength={3}
              maxLength={2000}
            />
          </div>

          <div className='flex flex-wrap gap-2'>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type='button'
                onClick={() => setQuestion(suggestion)}
                disabled={busy}
                className='rounded-full border border-border bg-background px-3 py-1.5 text-left text-xs font-medium text-muted transition hover:border-primary/40 hover:text-foreground disabled:opacity-50'
              >
                {suggestion}
              </button>
            ))}
          </div>

          {error ? <Alert>{error}</Alert> : null}

          <button
            type='submit'
            disabled={busy || question.trim().length < 3}
            className={buttonPrimary}
          >
            {busy ? (
              <Loader2 size={15} className='animate-spin' />
            ) : (
              <Send size={15} />
            )}
            Ask assistant
          </button>
        </form>
      </div>

      {result ? (
        <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h3 className='flex items-center gap-2 text-base font-semibold text-foreground'>
              <Bot size={17} className='text-primary' />
              Assistant response
            </h3>
            <span className='text-xs text-muted'>
              {result.provider}
              {result.model ? ` · ${result.model}` : ''}
            </span>
          </div>

          <p className='mt-3 whitespace-pre-line text-sm leading-7 text-foreground'>
            {result.response.answer}
          </p>

          {result.response.references.length > 0 ? (
            <div className='mt-4 rounded-xl border border-border bg-background p-3'>
              <p className={labelClass}>References</p>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-xs leading-5 text-muted'>
                {result.response.references.map((reference) => (
                  <li key={reference}>{reference}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.response.caveats.length > 0 ? (
            <div className='mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900'>
              <p className='flex items-center gap-1.5 font-semibold'>
                <ShieldAlert size={14} /> Caveats
              </p>
              <ul className='mt-1 list-disc space-y-1 pl-5'>
                {result.response.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.response.followUpQuestions.length > 0 ? (
            <div className='mt-4'>
              <p className={labelClass}>Follow-up questions</p>
              <div className='mt-2 flex flex-wrap gap-2'>
                {result.response.followUpQuestions.map((followUp) => (
                  <button
                    key={followUp}
                    type='button'
                    onClick={() => setQuestion(followUp)}
                    className={buttonSecondary}
                  >
                    <MessageSquareText size={13} />
                    {followUp}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <p className='mt-4 text-xs leading-5 text-muted'>
            AI output can be wrong or incomplete. Verify every material claim
            against the source documents and your organization&apos;s procurement
            policy before acting.
          </p>
        </div>
      ) : null}
    </div>
  )
}
