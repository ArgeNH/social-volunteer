import type { ReactNode } from 'react'

import { Link } from '@/i18n/navigation'

const display = { fontFamily: 'var(--font-display)' }

/**
 * Interior page layout (DESIGN.md › PageShell): an indigo band with the title, and the content
 * mounted 72px over its bottom edge. No server imports, so client views can use it too.
 */
export function PageShell({
  title,
  back,
  eyebrow,
  actions,
  band,
  narrow = false,
  big = false,
  children,
}: {
  title: ReactNode
  back?: { href: string; label: string }
  eyebrow?: ReactNode
  actions?: ReactNode
  band?: ReactNode
  narrow?: boolean
  big?: boolean
  children: ReactNode
}) {
  const box = narrow ? 'mx-auto w-full max-w-[816px] px-6' : 'wrap'
  return (
    <div className="flex-1">
      <section className="bg-indigo pt-10 pb-[112px] text-white">
        <div className={`${box} flex flex-col gap-4`}>
          {back && (
            <Link href={back.href} className="self-start text-[15px] font-semibold">
              ← {back.label}
            </Link>
          )}
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex min-w-0 flex-col gap-3">
              {eyebrow}
              <h1
                style={{
                  ...display,
                  fontSize: big ? 'clamp(48px, 8vw, 104px)' : 'clamp(40px, 6vw, 72px)',
                  lineHeight: big ? 0.95 : 1,
                }}
                className="font-extrabold tracking-[-0.03em] break-words"
              >
                {title}
              </h1>
            </div>
            {actions}
          </div>
          {band}
        </div>
      </section>
      <main className={`${box} relative z-[1] -mt-[72px] pb-16`}>{children}</main>
    </div>
  )
}
