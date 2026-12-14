'use client'

import { useTranslations } from 'next-intl'
import { useId, useState, useTransition } from 'react'

import { importOpportunityAction } from './actions'
import type { ImportedOpportunity } from './import'
import { OpportunityForm } from './opportunity-form'

// Mirrors IMPORT_MAX_LENGTH on the server, which is the check that counts.
const MAX = 8000

type Notice = 'tooLong' | 'limit' | 'unverified' | 'failed' | 'done'

/** The new Voluntariado form, with "Importar desde texto" for verified organizations. */
export function NewOpportunity({ canImport }: { canImport: boolean }) {
  const t = useTranslations('opportunityForm.import')
  const id = useId()
  const [text, setText] = useState('')
  const [notice, setNotice] = useState<Notice>()
  const [imported, setImported] = useState<{ n: number; value?: ImportedOpportunity }>({ n: 0 })
  const [pending, startImport] = useTransition()
  const tooLong = text.trim().length > MAX

  return (
    <div className="flex flex-col gap-6">
      {canImport && (
        <details className="sticker px-6 py-5 md:px-7">
          <summary className="btn btn-secondary cursor-pointer self-start">{t('open')}</summary>
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (tooLong) {
                setNotice('tooLong')
                return
              }
              startImport(async () => {
                const r = await importOpportunityAction(text).catch(() => ({
                  kind: 'failed' as const,
                }))
                if (r.kind !== 'ok') {
                  setNotice(r.kind)
                  return
                }
                // A new key remounts the form with the imported values as its defaults.
                setImported((p) => ({ n: p.n + 1, value: r.imported }))
                setNotice('done')
              })
            }}
          >
            <label htmlFor={id} className="text-sm font-semibold">
              {t('label')}
            </label>
            <p id={`${id}-hint`} className="text-sm text-muted">
              {t('hint')}
            </p>
            {/* No maxLength: the browser would cut a long paste silently instead of saying so. */}
            <textarea
              id={id}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setNotice(undefined)
              }}
              rows={8}
              required
              aria-invalid={tooLong || undefined}
              aria-describedby={`${id}-hint ${id}-count`}
              className="field-input min-h-40"
            />
            <p id={`${id}-count`} className={`text-sm ${tooLong ? 'text-danger' : 'text-muted'}`}>
              {t('count', { n: text.trim().length, max: MAX })}
            </p>
            {notice && (
              <p
                role={notice === 'done' ? 'status' : 'alert'}
                className={`text-sm ${notice === 'done' ? '' : 'text-danger'}`}
              >
                {t(notice, { max: MAX })}
              </p>
            )}
            <button type="submit" disabled={pending} className="btn btn-primary self-start">
              {pending ? t('pending') : t('submit')}
            </button>
          </form>
        </details>
      )}
      <OpportunityForm key={imported.n} imported={imported.value} />
    </div>
  )
}
