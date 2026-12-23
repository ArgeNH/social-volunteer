import { getTranslations } from 'next-intl/server'

import type { Audience } from './audience'
import { getLandingData, mapPins, stickerCards } from './landing-data'
import { MapExplorer } from './map-explorer'

import { Manito3d } from '@/components/manito-3d'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'
import { CAUSE_COLORS, CAUSES } from '@/lib/causes'

const display = { fontFamily: 'var(--font-display)' }
const h2 = { ...display, fontSize: 'clamp(36px, 5vw, 56px)', lineHeight: 1.04 }
const badge = 'self-start rounded-full px-[9px] py-0.5 text-xs font-semibold'

function SearchIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

/** The home as a poster (DESIGN.md, option C): one page, two audiences. */
export async function CartelHome({ locale, audience }: { locale: Locale; audience: Audience }) {
  const t = await getTranslations({ locale, namespace: 'landing' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const tc = await getTranslations({ locale, namespace: 'causes' })
  const tp = await getTranslations({ locale, namespace: 'footer' })
  const data = await getLandingData(() => publicBackend(locale))
  const cards = stickerCards(data)
  const org = audience === 'org'
  const call = data.publicCalls[0]

  return (
    <>
      <main id="top" className="landing">
        <section
          className={`overflow-x-clip bg-indigo pt-[calc(var(--nav)+88px)] text-white xl:pt-[calc(var(--nav)+72px)] ${cards.length ? 'pb-[200px]' : 'pb-16'}`}
          data-enter
        >
          <div className="wrap flex flex-col gap-9">
            {/* Manito comes second for the reading order and sits above the title on phones. */}
            <div className="flex flex-col-reverse items-center gap-x-6 md:flex-row md:justify-between">
              <h1
                style={{ ...display, lineHeight: 0.98 }}
                className="self-start text-[clamp(38px,12.2vw,72px)] font-extrabold tracking-[-0.03em] md:self-center md:text-[clamp(60px,8.1vw,104px)]"
              >
                {t(org ? 'heroLine1Org' : 'heroLine1Vol')} {t('heroHand')}
                <br />
                {t('heroLine2')}
              </h1>
              <Manito3d
                pose="saluda"
                className="-mt-8 mb-4 w-[230px] flex-none md:-my-10 md:w-[clamp(200px,26.5vw,340px)]"
              />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-8">
              <p className="min-w-0 max-w-[30em] flex-[1_1_420px] text-lg leading-[1.5] text-white/85 md:text-[21px]">
                {t(org ? 'heroLeadOrg' : 'heroLeadVol')}
              </p>
              {org ? (
                <Link href="/organizacion/registro" className="btn btn-sun h-[68px] px-8 text-lg">
                  {t('registerOrg')}
                </Link>
              ) : (
                <form
                  action={`/${locale}/buscar`}
                  role="search"
                  className="flex h-[68px] w-full max-w-[560px] min-w-0 flex-[1_1_460px] items-center gap-2.5 rounded-full bg-white py-0 pr-2 pl-6 text-ink [color-scheme:light] has-[select:focus-visible]:outline-3 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-sun"
                >
                  <label className="sr-only" htmlFor="hero-cause">
                    {t('heroCauseLabel')}
                  </label>
                  <select
                    id="hero-cause"
                    name="cause"
                    className="min-w-0 flex-1 bg-transparent text-lg outline-none"
                  >
                    <option value="">{ts('anyCause')}</option>
                    {CAUSES.map((c) => (
                      <option key={c} value={c}>
                        {tc(c)}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-sun h-[52px] gap-2">
                    <SearchIcon />
                    {t('heroSearch')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {cards.length > 0 && (
          <section aria-label={t('stickersLabel')} className="wrap relative z-[1] -mt-[150px]">
            {/* pt-2: overflow clips vertically too, and the lift on hover would be cut. */}
            <ul className="flex [scroll-snap-type:x_mandatory] gap-5 overflow-x-auto pt-2 pb-5">
              {cards.map((c) => (
                <li
                  key={c.id}
                  className="w-[280px] flex-none [scroll-snap-align:start] md:w-[300px]"
                >
                  <Link
                    href={`/voluntariados/${c.id}`}
                    className="lift flex h-full flex-col overflow-hidden rounded-3xl border-2 border-foreground bg-card text-foreground shadow-[3px_3px_0_var(--foreground)] md:shadow-[6px_6px_0_var(--foreground)]"
                  >
                    <span
                      className="relative flex h-[120px] items-end px-4 py-3.5 text-sm font-semibold"
                      style={{
                        background: `color-mix(in srgb, ${CAUSE_COLORS[c.cause]} 15%, var(--card))`,
                      }}
                    >
                      <span
                        aria-hidden
                        className="absolute top-3.5 right-3.5 grid size-10 place-items-center rounded-xl"
                        style={{ background: CAUSE_COLORS[c.cause] }}
                      >
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                        </svg>
                      </span>
                      {tc(c.cause)}
                    </span>
                    <span className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
                      {c.source_url ? (
                        <span className={`${badge} bg-danger text-white dark:text-ink`}>
                          {ts('publicCall')}
                        </span>
                      ) : (
                        c.is_sample && (
                          <span className={`${badge} bg-sun text-ink`}>{ts('sample')}</span>
                        )
                      )}
                      <span
                        style={display}
                        className="line-clamp-3 text-[21px] leading-[1.18] font-bold tracking-[-0.01em]"
                      >
                        {c.title}
                      </span>
                      <span className="truncate text-sm text-muted">{c.org_name}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="wrap flex flex-wrap gap-14 py-24">
          <h2 style={h2} className="min-w-0 flex-[1_1_520px] font-extrabold tracking-[-0.03em]">
            {t('editorialTitle')}
          </h2>
          <ol className="flex min-w-0 flex-[1_1_380px] flex-col">
            {(['step1', 'step2', 'step3'] as const).map((s) => (
              <li
                key={s}
                className="flex gap-[18px] border-t-2 border-foreground py-5 last:border-b-2"
              >
                <span
                  aria-hidden
                  style={display}
                  className="w-9 flex-none text-[22px] font-extrabold text-indigo dark:text-sun"
                >
                  →
                </span>
                <div>
                  <h3 style={display} className="text-[22px] font-bold tracking-[-0.01em]">
                    {t(`${s}Title`)}
                  </h3>
                  <p className="mt-1.5 leading-[1.6] text-muted">{t(`${s}Body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap pb-14">
          <div className="flex flex-wrap items-center gap-12 rounded-[40px] bg-indigo p-6 pt-10 text-white md:p-14">
            <MapExplorer
              pins={mapPins(data.pins)}
              call={
                call
                  ? { id: call.id, title: call.title, org_name: call.org_name, cause: call.cause }
                  : null
              }
              mascot={<Manito3d pose="senala" />}
            />
          </div>
        </section>

        <section className="wrap pb-24">
          <div className="flex flex-col items-start gap-8 rounded-[36px] border-2 border-ink bg-sun p-8 text-ink shadow-[8px_8px_0_#141833] md:flex-row md:flex-wrap md:items-center md:px-12 md:py-10">
            <Manito3d pose="celebra" className="w-32 flex-none md:w-[170px]" />
            <div className="flex min-w-0 flex-col gap-2.5 md:flex-[1_1_380px]">
              <h2
                style={display}
                className="text-[30px] leading-[1.1] font-extrabold md:text-[38px]"
              >
                {t('orgBandTitle')}
              </h2>
              <p className="text-lg leading-[1.55]">{t('orgBandBody')}</p>
            </div>
            <Link
              href="/organizacion/registro"
              className="btn btn-primary h-[52px] w-full px-[26px] md:w-auto"
            >
              {t('registerOrg')}
            </Link>
          </div>
        </section>
      </main>

      <footer className="closing overflow-hidden bg-indigo py-14 text-white" id="contact">
        <div className="wrap flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <h2 className="max-w-[18em] text-xl font-medium" style={{ fontFamily: 'inherit' }}>
              {t('closeTitle')}
            </h2>
            <Link href="/buscar" className="btn btn-sun h-[52px] px-[26px]">
              {t('primary')}
            </Link>
          </div>
          <p
            aria-hidden
            style={display}
            className="text-[19vw] leading-[0.85] font-bold tracking-[-0.05em] whitespace-nowrap lg:text-[18.5vw] xl:text-[210px]"
          >
            {BRAND}
            <span className="text-sun">.</span>
          </p>
          <nav
            aria-label={tp('nav')}
            className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/20 pt-[18px] text-[15px]"
          >
            <Link href="/buscar" className="underline-offset-4 hover:underline">
              {ts('title')}
            </Link>
            <Link href="/impacto" className="underline-offset-4 hover:underline">
              {tp('impact')}
            </Link>
            <Link href="/favoritos" className="underline-offset-4 hover:underline">
              {t('how3Favorites')}
            </Link>
            <Link href="/privacidad" className="underline-offset-4 hover:underline">
              {tp('privacy')}
            </Link>
            <Link href="/creditos" className="underline-offset-4 hover:underline">
              {t('credits')}
            </Link>
            <span className="opacity-80">
              {BRAND} · {new Date().getFullYear()}
            </span>
          </nav>
        </div>
      </footer>
    </>
  )
}
