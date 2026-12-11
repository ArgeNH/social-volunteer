import { useTranslations } from 'next-intl'

import { MineTabs } from '@/components/mine-tabs'
import { PageShell } from '@/components/page-shell'
import { FavoritesList } from '@/features/favorites/favorites-list'

export default function FavoritesPage() {
  const t = useTranslations('favorites')
  return (
    <PageShell narrow title={t('title')} actions={<MineTabs current="favorites" />}>
      <div className="sticker p-6 md:p-8">
        <FavoritesList />
      </div>
    </PageShell>
  )
}
