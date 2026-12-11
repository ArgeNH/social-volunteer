'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

export function ShareButton({ title }: { title: string }) {
  const t = useTranslations('opportunity')
  const [notice, setNotice] = useState<string | null>(null)

  async function share() {
    const url = window.location.href
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setNotice(t('copied'))
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (e instanceof DOMException && e.name === 'AbortError') return
      setNotice(t('shareFailed'))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => void share()}
        className="btn btn-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
      >
        {t('share')}
      </button>
      <p role="status" className="text-sm">
        {notice}
      </p>
    </div>
  )
}
