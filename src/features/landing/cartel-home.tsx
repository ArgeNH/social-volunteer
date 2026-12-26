import { getTranslations } from 'next-intl/server'

import type { Audience } from './audience'
import { HandPicker } from './hand-picker'
import { busiestCause, getLandingData } from './landing-data'

import { Manito3d } from '@/components/manito-3d'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { publicBackend } from '@/lib/backend/public-server'
import { BRAND } from '@/lib/brand'

const h1 =
  'mx-auto text-[min(13.6vw,clamp(54px,9.4vw,124px))] leading-[0.92] font-black tracking-[-0.03em]'
const h2 = 'text-[clamp(36px,5.6vw,70px)] leading-[0.98] font-black tracking-[-0.025em]'
const STEP_COLORS = ['bg-yellow text-plum', 'bg-violet text-white', 'bg-green text-white']

async function Steps({ locale, org }: { locale: Locale; org: boolean }) {
  const t = await getTranslations({ locale, namespace: 'landing' })
  const steps = org
    ? (['orgStep1', 'orgStep2', 'orgStep3'] as const)
    : (['step1', 'step2', 'step3'] as const)
  return (
    <section className="bg-background py-14 md:pt-[84px] md:pb-[90px]">
      <div className="wrap">
        <h2 className={`${h2} mb-10 max-w-[16ch]`}>{t(org ? 'orgStepsTitle' : 'stepsTitle')}</h2>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-[18px]">
          {steps.map((s, i) => (
            <li key={s} className={`leaf p-7 ${STEP_COLORS[i] ?? ''}`}>
              <h3 className="mb-2 text-[28px] leading-[1.05] font-extrabold">{t(`${s}Title`)}</h3>
              <p className="text-lg">{t(`${s}Body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** The home (DESIGN.md › Portada): volunteers pick a cause by its hand; organizations sign up. */
export async function CartelHome({ locale, audience }: { locale: Locale; audience: Audience }) {
  const t = await getTranslations({ locale, namespace: 'landing' })
  const ts = await getTranslations({ locale, namespace: 'search' })
  const tp = await getTranslations({ locale, namespace: 'footer' })
  const org = audience === 'org'
  const data = org ? null : await getLandingData(() => publicBackend(locale))

  return (
    <>
      <main id="top" className="overflow-x-clip">
        {org ? (
          <section className="bg-sky pt-6 pb-16 text-plum md:pb-24">
            <div className="wrap flex flex-col-reverse items-center gap-x-14 gap-y-4 md:flex-row">
              <div className="flex-1">
                <h1 className={h1}>{t('heroTitleOrg')}</h1>
                <p className="mt-6 mb-7 max-w-[44ch] text-xl">{t('heroLeadOrg')}</p>
                <Link href="/organizacion/registro" className="btn btn-plum h-[54px] text-lg">
                  {t('registerOrg')}
                </Link>
              </div>
              <Manito3d
                pose="saluda"
                className="w-[230px] flex-none md:w-[clamp(240px,30vw,400px)]"
              />
            </div>
          </section>
        ) : (
          <div className="bg-pink text-plum">
            <div className="wrap pt-[22px] text-center md:pt-[30px]">
              <h1 className={h1}>{t('heroTitleVol')}</h1>
              <p className="mx-auto mt-[22px] max-w-[44ch] text-xl text-balance">
                {t('heroLeadVol')}
              </p>
            </div>
            <HandPicker data={data} initial={busiestCause(data)} />
          </div>
        )}

        <Steps locale={locale} org={org} />

        {!org && (
          <section className="bg-sky py-14 text-plum">
            <div className="wrap flex flex-wrap items-center gap-x-14 gap-y-5">
              <Manito3d pose="celebra" className="w-[min(300px,70vw)] flex-none" />
              <div className="min-w-0 flex-[1_1_440px]">
                <h2 className={h2}>{t('orgBandTitle')}</h2>
                <p className="mt-3 mb-[22px] max-w-[50ch] text-xl">{t('orgBandBody')}</p>
                <Link href="/organizacion/registro" className="btn btn-plum h-[54px] text-lg">
                  {t('registerOrg')}
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="overflow-hidden bg-pink pt-[60px] pb-[34px] text-plum" id="contact">
        <div className="wrap">
          <p
            aria-hidden
            className="mb-5 font-display text-[clamp(70px,19.6vw,252px)] leading-[0.86] font-black tracking-[-0.05em] whitespace-nowrap"
          >
            {BRAND}
          </p>
          <nav
            aria-label={tp('nav')}
            className="flex flex-wrap gap-x-6 text-[15px] [&>*]:inline-flex [&>*]:min-h-11 [&>*]:items-center [&>a]:underline [&>a]:underline-offset-4"
          >
            <Link href="/buscar">{ts('title')}</Link>
            <Link href="/impacto">{tp('impact')}</Link>
            <Link href="/favoritos">{t('how3Favorites')}</Link>
            <Link href="/privacidad">{tp('privacy')}</Link>
            <Link href="/creditos">{t('credits')}</Link>
            <span>
              {BRAND} · {new Date().getFullYear()}
            </span>
          </nav>
        </div>
      </footer>
    </>
  )
}
