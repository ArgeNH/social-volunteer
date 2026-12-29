import type { ReactNode } from 'react'

import { BackLink } from './back-link'

import { Link } from '@/i18n/navigation'

/**
 * Interior page layout (DESIGN.md › PageShell): the title, the ribbon under it, and the
 * content mounted 72px over the ribbon. No server imports, so client views can use it too.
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
  /** `restore`: go back in the history when the page before is the one of `href`. */
  back?: { href: string; label: string; restore?: boolean }
  eyebrow?: ReactNode
  actions?: ReactNode
  band?: ReactNode
  narrow?: boolean
  big?: boolean
  children: ReactNode
}) {
  const Back = back?.restore ? BackLink : Link
  const box = narrow ? 'mx-auto w-full max-w-[816px] px-6' : 'wrap'
  return (
    <div className="flex-1">
      <section className="pt-6 pb-7 md:pt-8">
        <div className={`${box} relative flex flex-col gap-4`}>
          {back && (
            <Back href={back.href} className="self-start text-[15px] font-semibold">
              ← {back.label}
            </Back>
          )}
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex min-w-0 flex-col gap-3">
              {eyebrow}
              <h1
                style={{
                  fontSize: big ? 'clamp(48px, 8vw, 104px)' : 'clamp(40px, 6vw, 72px)',
                  lineHeight: 0.95,
                }}
                className="font-black tracking-[-0.03em] break-words"
              >
                {title}
              </h1>
            </div>
            {actions}
          </div>
          {band}
        </div>
      </section>
      <div aria-hidden="true" className="ribbon" />
      <main className={`${box} relative z-[1] -mt-[72px] pb-16 print:mt-0`}>{children}</main>
    </div>
  )
}
