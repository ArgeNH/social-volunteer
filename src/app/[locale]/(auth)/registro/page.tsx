import { useTranslations } from 'next-intl'

import { Manito } from '@/components/manito'
import { AuthForm } from '@/features/auth/auth-form'

export default function SignUpPage() {
  const t = useTranslations('auth')
  return (
    <main className="flex-1 bg-indigo text-white">
      <div className="wrap flex flex-wrap items-center gap-12 py-14">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-5">
          <Manito pose="saluda" className="w-28 md:w-40" />
          <h1
            style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(48px, 7vw, 96px)' }}
            className="leading-[0.95] font-extrabold tracking-[-0.03em]"
          >
            {t('signUp.hero')}
          </h1>
          <p className="max-w-[26em] text-xl leading-[1.5] text-white/85">{t('signUp.lead')}</p>
        </div>
        <AuthForm mode="signUp" />
      </div>
    </main>
  )
}
