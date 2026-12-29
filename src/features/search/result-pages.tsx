'use client'

import { useTranslations } from 'next-intl'

import { pageSlots } from './pages'

const BUTTON =
  'grid size-11 place-items-center rounded-xl bg-card text-sm font-semibold disabled:opacity-40 aria-[current=page]:bg-foreground aria-[current=page]:text-background'

export function ResultPages({
  page,
  count,
  onOpen,
}: {
  page: number
  count: number
  onOpen: (page: number) => void
}) {
  const t = useTranslations('search')
  const step = (to: number, label: string, path: string) => (
    <li>
      <button
        type="button"
        aria-label={label}
        disabled={to < 1 || to > count}
        onClick={() => {
          onOpen(to)
        }}
        className={BUTTON}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={path} />
        </svg>
      </button>
    </li>
  )
  return (
    <nav aria-label={t('pages')} className="mt-4">
      <ul className="flex flex-wrap justify-center gap-1">
        {step(page - 1, t('previousPage'), 'm15 6-6 6 6 6')}
        {pageSlots(page, count).map((n, i) =>
          n === null ? (
            <li key={`gap-${String(i)}`} aria-hidden className="grid size-11 place-items-center">
              …
            </li>
          ) : (
            <li key={n}>
              <button
                type="button"
                aria-label={t('pageNumber', { page: n })}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => {
                  onOpen(n)
                }}
                className={BUTTON}
              >
                {n}
              </button>
            </li>
          ),
        )}
        {step(page + 1, t('nextPage'), 'm9 6 6 6-6 6')}
      </ul>
    </nav>
  )
}
