'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  Bot,
  Building2,
  ClipboardList,
  Loader2,
  LogIn,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react'
import SiteHeader from '@/components/SiteHeader'
import { useAuth } from '@/components/AuthProvider'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import type {
  Membership,
  Organization,
} from '@/lib/procurement/schemas'
import {
  useAuditLogs,
  useRecentComparisons,
  useRecentQuotations,
  useRequests,
  useSuppliers,
} from './hooks'
import {
  Alert,
  buttonPrimary,
  inputClass,
  labelClass,
  Spinner,
} from './ui'
import OverviewTab from './OverviewTab'
import RequestsTab from './RequestsTab'
import TeamTab from './TeamTab'
import AssistantTab from './AssistantTab'

type OrgSummary = {
  organization: Organization
  membership: Membership
}

type TabId = 'overview' | 'requests' | 'team' | 'assistant'

const tabDefinitions: Array<{
  id: TabId
  label: string
  icon: typeof BarChart3
}> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'requests', label: 'Procurement', icon: ClipboardList },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'assistant', label: 'AI assistant', icon: Bot },
]

function CreateOrganization({
  onCreated,
}: {
  onCreated: () => Promise<void>
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await apiJson<{ organization: Organization; membership: Membership }>(
        '/api/org',
        { method: 'POST', body: JSON.stringify({ name }) },
      )
      setName('')
      await onCreated()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 sm:p-8'>
      <span className='grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary'>
        <Building2 size={22} />
      </span>
      <h1 className='mt-5 text-2xl font-semibold tracking-tight text-foreground'>
        Create your procurement organization
      </h1>
      <p className='mt-2 text-sm leading-6 text-muted'>
        Procurement records, supplier quotations, and AI analyses are isolated
        per organization. You will become the organization administrator.
      </p>
      <form onSubmit={submit} className='mt-6 space-y-4'>
        <div>
          <label className={labelClass} htmlFor='org-name'>
            Organization name
          </label>
          <input
            id='org-name'
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='Acme Retail Group'
            required
            minLength={2}
            maxLength={120}
          />
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <button type='submit' disabled={busy} className={buttonPrimary}>
          {busy ? <Loader2 size={15} className='animate-spin' /> : <Plus size={15} />}
          Create organization
        </button>
      </form>
    </div>
  )
}

export default function ProcurementDashboard() {
  const { user, loading, configured } = useAuth()
  const [orgs, setOrgs] = useState<OrgSummary[]>([])
  const [orgsLoading, setOrgsLoading] = useState(false)
  const [orgsError, setOrgsError] = useState<string | null>(null)
  const [selectedOrgId, setSelectedOrgId] = useState('')
  const [tab, setTab] = useState<TabId>('overview')

  const loadOrgs = useCallback(async () => {
    if (!user) {
      setOrgs([])
      return
    }
    setOrgsLoading(true)
    setOrgsError(null)
    try {
      const data = await apiJson<{ organizations: OrgSummary[] }>('/api/org')
      setOrgs(data.organizations)
      setSelectedOrgId((current) => {
        if (data.organizations.some((item) => item.organization.id === current)) {
          return current
        }
        return data.organizations[0]?.organization.id ?? ''
      })
    } catch (err) {
      setOrgsError(errorMessage(err))
    } finally {
      setOrgsLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadOrgs()
    }
  }, [user, loadOrgs])

  const selected = useMemo(
    () =>
      orgs.find((item) => item.organization.id === selectedOrgId) ?? null,
    [orgs, selectedOrgId],
  )
  const orgId = selected?.organization.id ?? null
  const role = selected?.membership.role

  const requests = useRequests(orgId)
  const suppliers = useSuppliers(orgId)
  const recentQuotations = useRecentQuotations(orgId)
  const recentComparisons = useRecentComparisons(orgId)
  const auditLogs = useAuditLogs(orgId)

  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />
      <main className='flex-1'>
        <section className='border-b border-border bg-surface'>
          <div className='mx-auto flex max-w-7xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-end sm:justify-between'>
            <div>
              <p className='text-xs font-semibold uppercase tracking-[0.2em] text-primary'>
                Procurement workspace
              </p>
              <h1 className='mt-2 text-3xl font-semibold tracking-tight text-foreground'>
                Source, compare, and document supplier decisions.
              </h1>
              <p className='mt-2 max-w-2xl text-sm leading-6 text-muted'>
                Every procurement record below is scoped to your organization.
                AI recommendations are advisory and require human review.
              </p>
            </div>
            {selected ? (
              <div className='flex items-center gap-2'>
                <select
                  value={selectedOrgId}
                  onChange={(event) => setSelectedOrgId(event.target.value)}
                  className={`${inputClass} max-w-xs`}
                  aria-label='Organization'
                >
                  {orgs.map((item) => (
                    <option
                      key={item.organization.id}
                      value={item.organization.id}
                    >
                      {item.organization.name}
                    </option>
                  ))}
                </select>
                <button
                  type='button'
                  onClick={() => void loadOrgs()}
                  className='grid h-10 w-10 place-items-center rounded-full border border-border text-muted transition hover:bg-background hover:text-foreground'
                  aria-label='Refresh organizations'
                >
                  <RefreshCw size={16} className={orgsLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            ) : null}
          </div>
        </section>

        <div className='mx-auto max-w-7xl px-6 py-8'>
          {!configured ? (
            <Alert tone='warning'>
              Firebase is not configured. Add the{' '}
              <code className='font-mono'>NEXT_PUBLIC_FIREBASE_*</code>{' '}
              environment variables and the server Firebase Admin variables to
              enable the procurement workspace.
            </Alert>
          ) : loading ? (
            <div className='rounded-2xl border border-border bg-surface p-6'>
              <Spinner label='Loading your workspace…' />
            </div>
          ) : !user ? (
            <div className='mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 text-center sm:p-8'>
              <span className='mx-auto grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary'>
                <LogIn size={22} />
              </span>
              <h2 className='mt-5 text-2xl font-semibold tracking-tight text-foreground'>
                Sign in to manage procurement
              </h2>
              <p className='mt-2 text-sm leading-6 text-muted'>
                Quotations, supplier records, and AI reports are visible only to
                members of your organization.
              </p>
              <Link
                href='/sign-in?next=/procurement'
                className={`${buttonPrimary} mt-5`}
              >
                Sign in
              </Link>
            </div>
          ) : orgsLoading && orgs.length === 0 ? (
            <div className='rounded-2xl border border-border bg-surface p-6'>
              <Spinner label='Loading organizations…' />
            </div>
          ) : orgsError ? (
            <Alert>
              {orgsError}{' '}
              <button
                type='button'
                onClick={() => void loadOrgs()}
                className='font-semibold underline'
              >
                Retry
              </button>
            </Alert>
          ) : orgs.length === 0 ? (
            <CreateOrganization onCreated={loadOrgs} />
          ) : selected && orgId && role ? (
            <>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <div className='flex flex-wrap gap-1.5 rounded-full border border-border bg-surface p-1'>
                  {tabDefinitions.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type='button'
                      onClick={() => setTab(id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                        tab === id
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground/70 hover:bg-background hover:text-primary'
                      }`}
                    >
                      <Icon size={15} />
                      {label}
                    </button>
                  ))}
                </div>
                <div className='flex items-center gap-2 text-sm text-muted'>
                  <span className='rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold capitalize text-primary'>
                    {role}
                  </span>
                  <span>{selected.organization.name}</span>
                </div>
              </div>

              <div className='mt-6'>
                {tab === 'overview' ? (
                  <OverviewTab
                    requests={requests.data}
                    suppliers={suppliers.data}
                    quotations={recentQuotations.data}
                    comparisons={recentComparisons.data}
                    auditLogs={auditLogs.data}
                    loading={
                      requests.loading ||
                      suppliers.loading ||
                      recentQuotations.loading ||
                      recentComparisons.loading
                    }
                    onOpenRequests={() => setTab('requests')}
                  />
                ) : null}

                {tab === 'requests' ? (
                  <RequestsTab
                    orgId={orgId}
                    role={role}
                    requests={requests}
                    suppliers={suppliers}
                  />
                ) : null}

                {tab === 'team' ? (
                  <TeamTab orgId={orgId} role={role} />
                ) : null}

                {tab === 'assistant' ? (
                  <AssistantTab
                    orgId={orgId}
                    role={role}
                    requests={requests.data}
                  />
                ) : null}
              </div>
            </>
          ) : (
            <Alert tone='warning'>
              Your organization could not be loaded. Refresh the page or ask an
              administrator to confirm your membership.
            </Alert>
          )}
        </div>
      </main>
    </div>
  )
}
