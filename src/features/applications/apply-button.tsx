'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState, useTransition, type SubmitEvent } from 'react'

import { applyToSession, cancelApplication } from './actions'
import type { ApplyErrorKey, CancelErrorKey } from './errors'

import { Manito3d, preloadManito3d } from '@/components/manito-3d'
import { SignInLink } from '@/features/auth/sign-in-link'
import { useSession } from '@/features/auth/use-session'
import { useRouter } from '@/i18n/navigation'
import { backend } from '@/lib/backend/browser'
import type { Tables } from '@/lib/backend/types'
import { buildGoogleCalendarUrl, downloadIcs, type CalendarEvent } from '@/lib/calendar'

type Mine = Pick<Tables<'applications'>, 'id' | 'session_id' | 'status'>

export interface SessionOption {
  id: string
  when: string
  spots: string | null
  /** No spots left: only who already applied keeps their controls. */
  full: boolean
  startsAt: string
  endsAt: string
}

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
  opportunityTitle,
  orgName,
  location,
}: {
  sessions: SessionOption[]
  opportunityTitle: string
  orgName: string
  location?: string
}) {
  const t = useTranslations('apply')
  const ta = useTranslations('applications')
  const { status, user } = useSession()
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
  const [error, setError] = useState<ApplyErrorKey | CancelErrorKey | null>(null)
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
    preloadManito3d()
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
        // It filled up while the dialog was open.
        if (r.error === 'no_spots') refresh()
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
      if (!r.ok) setError(r.error)
      refresh()
    })
  }

  const calendarEventFor = (s: SessionOption): CalendarEvent => ({
    title: opportunityTitle,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    description: `${orgName} — Una Mano`,
    ...(location ? { location } : {}),
  })

  const control = (s: SessionOption, trigger: string) => {
    if (status === 'loading') return null
    if (status === 'signedOut')
      return (
        <SignInLink className={`btn btn-sm ${s.full ? 'btn-ghost' : 'btn-secondary'}`}>
          {t(s.full ? 'loginFull' : 'login')}
        </SignInLink>
      )
    if (!mine) return null
    const app = mine.apps.get(s.id)
    if (app && app.status !== 'cancelled') {
      const pillClass =
        app.status === 'approved'
          ? 'bg-[#1b7f3b] text-white'
          : app.status === 'pending'
            ? 'bg-sun text-ink'
            : 'bg-soft text-foreground'
      const calEvent = calendarEventFor(s)
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${pillClass}`}>
            {t(`status.${app.status}`)}
          </span>
          {app.status === 'approved' && (
            <>
              <a
                href={buildGoogleCalendarUrl(calEvent)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-primary"
              >
                {ta('googleCalendar')}
              </a>
              <button
                type="button"
                onClick={() => {
                  downloadIcs(calEvent, app.id)
                }}
                className="btn btn-sm btn-secondary"
              >
                {ta('downloadIcs')}
              </button>
            </>
          )}
          {app.status !== 'rejected' && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                cancel(app.id)
              }}
              className="btn btn-sm btn-ghost"
            >
              {t('cancel')}
            </button>
          )}
        </div>
      )
    }
    if (s.full) return null
    return (
      <button
        type="button"
        aria-describedby={trigger}
        onClick={(e) => {
          open(s.id, e.currentTarget)
        }}
        className="btn btn-sm btn-primary"
      >
        {t('button')}
      </button>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {sessions.map((s) => (
          <li
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/15 bg-background/60 px-4 py-3"
          >
            <div id={`when-${s.id}`} className="min-w-0">
              <p className="font-semibold">{s.when}</p>
              {s.spots && (
                <p className={`text-sm ${s.full ? 'font-semibold' : 'text-muted'}`}>{s.spots}</p>
              )}
            </div>
            {control(s, `when-${s.id}`)}
          </li>
        ))}
      </ul>
      {sent && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border-2 border-foreground bg-soft px-4 py-3"
        >
          <Manito3d pose="celebra" eager className="w-[120px] flex-none md:w-[170px]" />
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
        className="sticker m-auto w-[calc(100%-32px)] max-w-lg p-6 text-foreground backdrop:bg-ink/60 backdrop:backdrop-blur-[2px]"
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="text-2xl font-extrabold">
              {t('dialogTitle')}
            </h2>
            <button
              type="button"
              aria-label={t('close')}
              onClick={() => dialogRef.current?.close()}
              className="btn btn-sm btn-ghost px-2.5"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          {target && (
            <p className="rounded-xl bg-soft px-3.5 py-2 text-sm font-semibold">
              {sessions.find((s) => s.id === target)?.when}
            </p>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            <span>{t('message')}</span>
            <textarea name="message" maxLength={1000} rows={4} className="field-input min-h-28" />
          </label>
          {mine && !mine.adult && (
            <label className="flex cursor-pointer items-start gap-2.5 text-sm">
              <input type="checkbox" name="adult" required className="mt-1 size-4 accent-indigo" />
              <span>{t('adult')}</span>
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="btn btn-ghost"
            >
              {t('close')}
            </button>
            <button type="submit" disabled={pending} className="btn btn-primary">
              {t('send')}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
