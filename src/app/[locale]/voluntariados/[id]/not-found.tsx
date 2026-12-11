import { useTranslations } from 'next-intl'

import { Manito } from '@/components/manito'
import { Link } from '@/i18n/navigation'

export default function OpportunityNotFound() {
  const t = useTranslations('opportunity')
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-8 sm:px-6">
      <Manito pose="saluda" className="w-40" />
      <h1 className="text-2xl font-bold">{t('notFoundTitle')}</h1>
      <p>{t('notFoundBody')}</p>
      <Link href="/buscar" className="self-start underline underline-offset-2">
        {t('back')}
      </Link>
    </main>
  )
}
