'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { receiveApplicationsHere } from './actions'

import { Link } from '@/i18n/navigation'

/** For a Public Call in its organization's panel: where applications go now, and how to change it. */
export function ReceiveApplications({ id, sourceUrl }: { id: string; sourceUrl: string }) {
  const t = useTranslations('opportunityForm')
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<Awaited<ReturnType<typeof receiveApplicationsHere>>>()
  const [pending, startTransition] = useTransition()
  const missing = result && 'missing' in result ? result.missing : []

  return (
    <div className="flex flex-col items-start gap-2 rounded-xl bg-soft px-4 py-3 text-sm">
      <p>
        {t.rich('receive.external', {
          link: (chunks) => (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-link underline underline-offset-2"
            >
              {chunks}
            </a>
          ),
        })}
      </p>
      {result && 'error' in result && (
        <p role="alert" className="text-danger">
          {t(`errors.${result.error}`)}
        </p>
      )}
      {missing.length > 0 && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="font-semibold">{t('receive.missingTitle')}</p>
          <ul className="list-disc pl-5">
            {missing.map((m) => (
              <li key={m}>{t(`receive.missing.${m}`)}</li>
            ))}
          </ul>
          <Link
            href={`/organizacion/oportunidades/${id}`}
            className="font-semibold text-link underline underline-offset-2"
          >
            {t('receive.complete')}
          </Link>
        </div>
      )}
      {confirming ? (
        <>
          <p>{t('receive.warning')}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  setResult(await receiveApplicationsHere(id))
                  setConfirming(false)
                })
              }}
              className="btn btn-sm btn-secondary"
            >
              {t('receive.confirm')}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
              }}
              className="btn btn-sm btn-ghost"
            >
              {t('receive.cancel')}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            setResult(undefined)
            setConfirming(true)
          }}
          className="btn btn-sm btn-secondary"
        >
          {t('receive.button')}
        </button>
      )}
    </div>
  )
}
