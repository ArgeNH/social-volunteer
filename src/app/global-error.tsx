'use client'

import type { CSSProperties } from 'react'

import { BRAND } from '@/lib/brand'

import './globals.css'

// Inline because this replaces the root layout: no next-intl provider, and importing
// messages/*.json here would ship both catalogs with every page.
const COPY = {
  es: {
    title: 'No pudimos cargar la página',
    body: 'Algo falló de nuestro lado. Inténtalo de nuevo en unos segundos.',
    retry: 'Reintentar',
  },
  en: {
    title: "We couldn't load this page",
    body: 'Something went wrong on our side. Try again in a few seconds.',
    retry: 'Try again',
  },
}

// The layout's fonts are gone too, and an undefined variable would fall back to a serif.
const fonts = { '--font-body': 'system-ui', '--font-display': 'system-ui' } as CSSProperties

export default function GlobalError() {
  const locale =
    typeof window !== 'undefined' && /^\/en(\/|$)/.test(window.location.pathname) ? 'en' : 'es'
  const t = COPY[locale]
  return (
    <html lang={locale} style={fonts} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>{`${t.title} · ${BRAND}`}</title>
        <main className="mx-auto flex w-full max-w-[816px] flex-1 flex-col justify-center gap-6 px-6 py-10">
          <p className="text-xl font-bold">
            {BRAND}
            <span className="text-indigo dark:text-sun">.</span>
          </p>
          <div role="alert" className="sticker flex flex-col items-start gap-4 p-6 md:p-8">
            <h1 className="text-[32px] font-extrabold">{t.title}</h1>
            <p className="text-lg">{t.body}</p>
            {/* A full reload, not `retry`: it also recovers when the client code itself broke. */}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                window.location.reload()
              }}
            >
              {t.retry}
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
