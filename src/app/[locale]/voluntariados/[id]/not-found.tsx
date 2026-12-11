import { useTranslations } from 'next-intl'

import { Manito } from '@/components/manito'
import { PageShell } from '@/components/page-shell'
import { Link } from '@/i18n/navigation'

export default function OpportunityNotFound() {
  const t = useTranslations('opportunity')
  return (
    <PageShell narrow title={t('notFoundTitle')} back={{ href: '/buscar', label: t('back') }}>
      <div className="sticker flex flex-col items-start gap-4 p-6 md:flex-row md:items-center md:p-8">
        <Manito pose="saluda" className="w-32 flex-none" />
        <div className="flex flex-col items-start gap-3">
          <p className="text-lg">{t('notFoundBody')}</p>
          <Link href="/buscar" className="btn btn-primary">
            {t('back')}
          </Link>
        </div>
      </div>
    </PageShell>
  )
}
