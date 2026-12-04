'use client'

import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import { parseDecimalToMicros } from '@/lib/procurement/money'
import type { ProcurementRequest } from '@/lib/procurement/schemas'
import {
  Alert,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from './ui'

type ItemDraft = {
  description: string
  quantity: string
  unit: string
  specifications: string
}

const emptyItem: ItemDraft = {
  description: '',
  quantity: '1',
  unit: 'units',
  specifications: '',
}

export default function RequestForm({
  orgId,
  onCreated,
  onCancel,
}: {
  orgId: string
  onCreated: (request: ProcurementRequest) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [items, setItems] = useState<ItemDraft[]>([{ ...emptyItem }])
  const [currency, setCurrency] = useState('USD')
  const [budget, setBudget] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [evaluationCriteria, setEvaluationCriteria] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateItem = (index: number, patch: Partial<ItemDraft>) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    let parsedItems: Array<{
      description: string
      quantity: number
      unit: string
      specifications: string
    }>
    try {
      parsedItems = items.map((item, index) => {
        const quantity = Number(item.quantity)
        if (!item.description.trim()) {
          throw new Error(`Line ${index + 1}: add a description.`)
        }
        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new Error(`Line ${index + 1}: quantity must be a whole number.`)
        }
        return {
          description: item.description.trim(),
          quantity,
          unit: item.unit.trim() || 'units',
          specifications: item.specifications.trim(),
        }
      })
    } catch (err) {
      setError(errorMessage(err))
      return
    }

    let budgetValue: { amountMicros: number; currency: string } | null = null
    if (budget.trim()) {
      const amountMicros = parseDecimalToMicros(budget)
      if (amountMicros === null || amountMicros <= 0) {
        setError('Budget must be a positive amount.')
        return
      }
      if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
        setError('Currency must be a three-letter code such as USD.')
        return
      }
      budgetValue = {
        amountMicros,
        currency: currency.trim().toUpperCase(),
      }
    }

    setBusy(true)
    try {
      const data = await apiJson<{ request: ProcurementRequest }>(
        '/api/procurement/requests',
        {
          method: 'POST',
          body: JSON.stringify({
            orgId,
            title: title.trim(),
            description: description.trim(),
            items: parsedItems,
            budget: budgetValue,
            requiredDeliveryDate: deliveryDate || null,
            evaluationCriteria: evaluationCriteria.trim(),
          }),
        },
      )
      onCreated(data.request)
    } catch (err) {
      setError(err instanceof Error ? errorMessage(err) : 'Could not save the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className='space-y-5'>
      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='sm:col-span-2'>
          <label className={labelClass} htmlFor='request-title'>
            Request title
          </label>
          <input
            id='request-title'
            className={`${inputClass} mt-1.5`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder='Recycled mailers for Q1 launch'
            required
            minLength={3}
            maxLength={200}
          />
        </div>
        <div className='sm:col-span-2'>
          <label className={labelClass} htmlFor='request-description'>
            Description and business context
          </label>
          <textarea
            id='request-description'
            className={`${inputClass} mt-1.5 min-h-24`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder='Explain the requirement, volumes, quality expectations, and constraints.'
            required
            minLength={10}
            maxLength={8000}
          />
        </div>
      </div>

      <div>
        <div className='flex items-center justify-between'>
          <p className={labelClass}>Products or services</p>
          <button
            type='button'
            onClick={() => setItems((current) => [...current, { ...emptyItem }])}
            className={buttonSecondary}
          >
            <Plus size={14} />
            Add line
          </button>
        </div>
        <div className='mt-2 space-y-3'>
          {items.map((item, index) => (
            <div
              key={index}
              className='rounded-xl border border-border bg-background p-3'
            >
              <div className='grid gap-3 sm:grid-cols-[2fr_0.7fr_0.7fr]'>
                <div>
                  <label className={labelClass} htmlFor={`item-${index}-description`}>
                    Description
                  </label>
                  <input
                    id={`item-${index}-description`}
                    className={`${inputClass} mt-1.5`}
                    value={item.description}
                    onChange={(event) =>
                      updateItem(index, { description: event.target.value })
                    }
                    placeholder='Product or service'
                    required
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`item-${index}-quantity`}>
                    Quantity
                  </label>
                  <input
                    id={`item-${index}-quantity`}
                    className={`${inputClass} mt-1.5`}
                    value={item.quantity}
                    onChange={(event) =>
                      updateItem(index, { quantity: event.target.value })
                    }
                    inputMode='numeric'
                    required
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`item-${index}-unit`}>
                    Unit
                  </label>
                  <input
                    id={`item-${index}-unit`}
                    className={`${inputClass} mt-1.5`}
                    value={item.unit}
                    onChange={(event) =>
                      updateItem(index, { unit: event.target.value })
                    }
                  />
                </div>
              </div>
              <div className='mt-3 grid gap-3 sm:grid-cols-[1fr_auto]'>
                <div>
                  <label className={labelClass} htmlFor={`item-${index}-specs`}>
                    Specifications
                  </label>
                  <input
                    id={`item-${index}-specs`}
                    className={`${inputClass} mt-1.5`}
                    value={item.specifications}
                    onChange={(event) =>
                      updateItem(index, { specifications: event.target.value })
                    }
                    placeholder='Materials, dimensions, certifications, tolerances'
                  />
                </div>
                <div className='flex items-end'>
                  <button
                    type='button'
                    onClick={() =>
                      setItems((current) =>
                        current.length > 1
                          ? current.filter((_, itemIndex) => itemIndex !== index)
                          : current,
                      )
                    }
                    disabled={items.length <= 1}
                    className='inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40'
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className='grid gap-4 sm:grid-cols-3'>
        <div>
          <label className={labelClass} htmlFor='request-currency'>
            Budget currency
          </label>
          <input
            id='request-currency'
            className={`${inputClass} mt-1.5 uppercase`}
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            maxLength={3}
            placeholder='USD'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='request-budget'>
            Budget amount (optional)
          </label>
          <input
            id='request-budget'
            className={`${inputClass} mt-1.5`}
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            inputMode='decimal'
            placeholder='12500.00'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='request-delivery'>
            Required delivery date
          </label>
          <input
            id='request-delivery'
            type='date'
            className={`${inputClass} mt-1.5`}
            value={deliveryDate}
            onChange={(event) => setDeliveryDate(event.target.value)}
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor='request-criteria'>
          Evaluation criteria
        </label>
        <textarea
          id='request-criteria'
          className={`${inputClass} mt-1.5 min-h-20`}
          value={evaluationCriteria}
          onChange={(event) => setEvaluationCriteria(event.target.value)}
          placeholder='Compliance requirements, delivery constraints, warranty expectations, payment terms, quality evidence.'
          maxLength={8000}
        />
      </div>

      {error ? <Alert>{error}</Alert> : null}

      <div className='flex flex-wrap gap-2'>
        <button type='submit' disabled={busy} className={buttonPrimary}>
          {busy ? <Loader2 size={15} className='animate-spin' /> : <Plus size={15} />}
          Create request
        </button>
        <button
          type='button'
          onClick={onCancel}
          disabled={busy}
          className={buttonSecondary}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
