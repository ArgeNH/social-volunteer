'use client'

import { useTranslations } from 'next-intl'

export function PrintButton() {
  const t = useTranslations('certificate')
  return (
    <button
      type="button"
      onClick={() => {
        window.print()
      }}
      className="btn btn-primary print:hidden"
    >
      {t('print')}
    </button>
  )
}
