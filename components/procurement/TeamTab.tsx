'use client'

import { useState } from 'react'
import {
  Loader2,
  Mail,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import {
  membershipRoles,
  type Membership,
  type MembershipRole,
  type MemberStatus,
} from '@/lib/procurement/schemas'
import { useMembers } from './hooks'
import {
  Alert,
  buttonPrimary,
  EmptyState,
  inputClass,
  labelClass,
  Spinner,
  StatusBadge,
} from './ui'

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function AddMember({
  orgId,
  onAdded,
}: {
  orgId: string
  onAdded: () => void
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<MembershipRole>('officer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      await apiJson<{ member: Membership }>('/api/org/members', {
        method: 'POST',
        body: JSON.stringify({ orgId, email: email.trim(), role }),
      })
      setEmail('')
      setSuccess('Member added. Activate their status below to grant access.')
      onAdded()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className='rounded-2xl border border-border bg-surface p-5 sm:p-6'
    >
      <h3 className='flex items-center gap-2 text-base font-semibold text-foreground'>
        <UserPlus size={16} className='text-primary' />
        Add a team member
      </h3>
      <p className='mt-1 text-xs leading-5 text-muted'>
        The person must already have a Sourcely account. Adding them does not
        send an email in this build.
      </p>
      <div className='mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end'>
        <div>
          <label className={labelClass} htmlFor='member-email'>
            Work email
          </label>
          <input
            id='member-email'
            type='email'
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='colleague@company.com'
            required
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='member-role'>
            Role
          </label>
          <select
            id='member-role'
            value={role}
            onChange={(event) => setRole(event.target.value as MembershipRole)}
            className={`${inputClass} mt-1.5`}
          >
            {membershipRoles.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <button type='submit' disabled={busy} className={buttonPrimary}>
          {busy ? <Loader2 size={15} className='animate-spin' /> : <UserPlus size={15} />}
          Add member
        </button>
      </div>
      {error ? <div className='mt-3'><Alert>{error}</Alert></div> : null}
      {success ? (
        <div className='mt-3'>
          <Alert tone='success'>{success}</Alert>
        </div>
      ) : null}
    </form>
  )
}

export default function TeamTab({
  orgId,
  role,
}: {
  orgId: string
  role: MembershipRole
}) {
  const members = useMembers(orgId)
  const canManage = role === 'admin'
  const [updatingUid, setUpdatingUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const updateMember = async (
    uid: string,
    patch: { role?: MembershipRole; status?: MemberStatus },
  ) => {
    setUpdatingUid(uid)
    setError(null)
    try {
      await apiJson<{ ok: boolean }>('/api/org/members', {
        method: 'PATCH',
        body: JSON.stringify({ orgId, uid, ...patch }),
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUpdatingUid(null)
    }
  }

  const activeCount = members.data.filter(
    (member) => member.status === 'active',
  ).length

  return (
    <div className='space-y-5'>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <p className='text-xs font-semibold uppercase tracking-[0.2em] text-primary'>
            Organization
          </p>
          <h2 className='mt-1 text-xl font-semibold tracking-tight text-foreground'>
            Team and access control
          </h2>
          <p className='mt-1 max-w-2xl text-sm leading-6 text-muted'>
            Every member is scoped to this organization. Only active members can
            use the procurement workspace, and only administrators can manage
            roles.
          </p>
        </div>
        <div className='flex items-center gap-2 text-xs text-muted'>
          <Users size={14} /> {members.data.length} members · {activeCount} active
        </div>
      </div>

      {!canManage ? (
        <Alert tone='info'>
          You can view the team directory. A user with the administrator role
          must change roles or status.
        </Alert>
      ) : (
        <AddMember orgId={orgId} onAdded={() => undefined} />
      )}

      {members.error ? <Alert>{members.error}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}

      {members.loading && members.data.length === 0 ? (
        <div className='rounded-2xl border border-border bg-surface p-5'>
          <Spinner label='Loading team members…' />
        </div>
      ) : members.data.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title='No team members loaded'
          body='Membership records are stored under this organization. Refresh the page if you expect members to appear.'
        />
      ) : (
        <div className='overflow-x-auto rounded-2xl border border-border bg-surface'>
          <table className='min-w-full text-sm'>
            <thead className='bg-background text-left text-xs uppercase tracking-wide text-muted'>
              <tr>
                <th className='px-4 py-3'>Member</th>
                <th className='px-4 py-3'>Role</th>
                <th className='px-4 py-3'>Status</th>
                <th className='px-4 py-3'>Added</th>
                <th className='px-4 py-3'>Access</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {members.data.map((member) => {
                const busy = updatingUid === member.uid
                return (
                  <tr key={member.uid}>
                    <td className='px-4 py-3'>
                      <p className='font-semibold text-foreground'>
                        {member.displayName || member.email}
                      </p>
                      <p className='mt-0.5 flex items-center gap-1 text-xs text-muted'>
                        <Mail size={11} /> {member.email}
                      </p>
                    </td>
                    <td className='px-4 py-3'>
                      {canManage ? (
                        <select
                          value={member.role}
                          onChange={(event) =>
                            void updateMember(member.uid, {
                              role: event.target.value as MembershipRole,
                            })
                          }
                          disabled={busy}
                          className={inputClass}
                          aria-label={`Role for ${member.email}`}
                        >
                          {membershipRoles.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className='capitalize text-foreground'>
                          {member.role}
                        </span>
                      )}
                    </td>
                    <td className='px-4 py-3'>
                      <StatusBadge status={member.status} />
                    </td>
                    <td className='px-4 py-3 text-xs text-muted'>
                      {formatDate(member.createdAt)}
                    </td>
                    <td className='px-4 py-3'>
                      {canManage ? (
                        <div className='flex items-center gap-2'>
                          <button
                            type='button'
                            onClick={() =>
                              void updateMember(member.uid, {
                                status:
                                  member.status === 'active'
                                    ? 'disabled'
                                    : 'active',
                              })
                            }
                            disabled={busy}
                            className='inline-flex items-center gap-1 text-xs font-semibold text-primary transition hover:underline disabled:opacity-50'
                          >
                            {busy ? (
                              <Loader2 size={12} className='animate-spin' />
                            ) : (
                              <ShieldCheck size={12} />
                            )}
                            {member.status === 'active' ? 'Disable' : 'Activate'}
                          </button>
                          {member.status === 'invited' ? (
                            <span className='text-xs text-muted'>Invited</span>
                          ) : null}
                        </div>
                      ) : (
                        <span className='text-xs text-muted'>
                          {member.status === 'active' ? 'Enabled' : 'Restricted'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className='rounded-2xl border border-border bg-surface p-5 text-xs leading-5 text-muted'>
        <p className='font-semibold text-foreground'>Role capabilities</p>
        <ul className='mt-2 grid gap-1 sm:grid-cols-2'>
          <li><span className='font-medium text-foreground'>admin</span> — full organization and procurement control.</li>
          <li><span className='font-medium text-foreground'>manager</span> — requests, quotations, comparisons, and reviews.</li>
          <li><span className='font-medium text-foreground'>officer</span> — create requests and quotations; cannot close requests.</li>
          <li><span className='font-medium text-foreground'>finance</span> — compare and review; cannot upload quotations.</li>
          <li><span className='font-medium text-foreground'>auditor</span> — read-only access to procurement records.</li>
        </ul>
      </div>
    </div>
  )
}
