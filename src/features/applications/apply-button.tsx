'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState, useTransition, type SubmitEvent } from 'react'

import { applyToSession, cancelApplication } from './actions'
import type { ApplyErrorKey } from './errors'

import { Manito } from '@/components/manito'
import { useSession } from '@/features/auth/use-session'
import { Link, usePathname, useRouter } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'

const btn =
  'rounded-full px-3 py-1 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:opacity-60'
const primary = `${btn} bg-indigo text-white`
const secondary = `${btn} border border-current`

type Mine = Pick<Tables<'applications'>, 'id' | 'session_id' | 'status'>

/** The user's applications to these sessions and whether they already confirmed being 18+. */
function useMine(userId: string | undefined, sessionIds: string[], version: number) {
  const locale = useLocale() as 'es' | 'en'
  const [state, setState] = useState<{ apps: Map<string, Mine>; adult: boolean } | null>(null)
  const key = sessionIds.join(',')
  useEffect(() => {
    if (!userId) return
    let active = true
    const client = backend(locale)
    void Promise.all([
      // Members of the organization can read every application to its sessions: keep only ours.
      client
        .from('applications')
        .select('id, session_id, status')
        .eq('volunteer_id', userId)
        .in('session_id', key.split(',')),
      client.from('profiles').select('adult_confirmed_at').maybeSingle(),
    ]).then(([apps, profile]) => {
      if (!active) return
      setState({
        apps: new Map((apps.data ?? []).map((a) => [a.session_id, a])),
        adult: Boolean(profile.data?.adult_confirmed_at),
      })
    })
    return () => {
      active = false
    }
  }, [userId, key, locale, version])
  return userId ? state : null
}

/** Per-session apply controls for the server-rendered opportunity page. */
export function ApplySessions({
  sessions,
}: {
  sessions: { id: string; when: string; spots: string | null }[]
}) {
  const t = useTranslations('apply')
  const { status, user } = useSession()
  const pathname = usePathname()
  const router = useRouter()
  const [version, setVersion] = useState(0)
  const mine = useMine(
    status === 'signedIn' ? user?.id : undefined,
    sessions.map((s) => s.id),
    version,
  )
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const titleId = useId()
  const [target, setTarget] = useState<string | null>(null)
  const [error, setError] = useState<ApplyErrorKey | 'cancel' | null>(null)
  const [pending, startTransition] = useTransition()
  const [sent, setSent] = useState(false)

  const refresh = () => {
    setVersion((v) => v + 1)
    router.refresh() // spots left
  }

  const open = (sessionId: string, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger
    setTarget(sessionId)
    setError(null)
    setSent(false)
    dialogRef.current?.showModal()
  }

  // onSubmit, not action: a form action resets the fields, and a failed try must keep the message.
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!target) return
    const el = e.currentTarget
    const form = new FormData(el)
    const message = form.get('message')
    startTransition(async () => {
      const r = await applyToSession(
        target,
        typeof message === 'string' ? message : '',
        form.get('adult') === 'on',
      )
      if (!r.ok) {
        setError(r.error)
        return
      }
      el.reset()
      dialogRef.current?.close()
      setSent(true)
      refresh()
    })
  }

  const cancel = (id: string) => {
    setError(null)
    setSent(false)
    startTransition(async () => {
      const r = await cancelApplication(id)
      if (!r.ok) setError('cancel')
      refresh()
    })
  }

  const control = (sessionId: string, trigger: string) => {
    if (status === 'loading') return null
    if (status === 'signedOut')
      return (
        <Link href={{ pathname: '/ingresar', query: { next: pathname } }} className={secondary}>
          {t('login')}
        </Link>
      )
    if (!mine) return null
    const app = mine.apps.get(sessionId)
    if (app && app.status !== 'cancelled')
      return (
        <>
          <span className="font-bold">{t(`status.${app.status}`)}</span>
          {app.status !== 'rejected' && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                cancel(app.id)
              }}
              className={secondary}
            >
              {t('cancel')}
            </button>
          )}
        </>
      )
    return (
      <button
        type="button"
        aria-describedby={trigger}
        onClick={(e) => {
          open(sessionId, e.currentTarget)
        }}
        className={primary}
      >
        {t('button')}
      </button>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span id={`when-${s.id}`}>
              {s.when}
              {s.spots && <> · {s.spots}</>}
            </span>
            {control(s.id, `when-${s.id}`)}
          </li>
        ))}
      </ul>
      {sent && (
        <div role="status" className="flex items-center gap-3">
          <Manito pose="celebra" className="w-28 flex-none" />
          <p className="font-semibold">{t('sent')}</p>
        </div>
      )}
      {error && !target && (
        <p role="alert" className="text-sm text-danger">
          {t(`errors.${error}`)}
        </p>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => {
          setTarget(null)
          setError(null)
          triggerRef.current?.focus()
        }}
        className="m-auto w-full max-w-md rounded border border-current/20 bg-background p-6 text-foreground backdrop:bg-ink/50"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <h2 id={titleId} className="text-xl font-bold">
            {t('dialogTitle')}
          </h2>
          {target && <p className="text-sm">{sessions.find((s) => s.id === target)?.when}</p>}
          <label className="flex flex-col gap-1">
            <span>{t('message')}</span>
            <textarea
              name="message"
              maxLength={1000}
              rows={4}
              className="w-full rounded border border-current/40 bg-transparent px-3 py-2 focus-visible:outline-2 focus-visible:outline-link"
            />
          </label>
          {mine && !mine.adult && (
            <label className="flex items-start gap-2">
              <input type="checkbox" name="adult" required className="mt-1" />
              <span>{t('adult')}</span>
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className={secondary}>
              {t('close')}
            </button>
            <button type="submit" disabled={pending} className={primary}>
              {t('send')}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
