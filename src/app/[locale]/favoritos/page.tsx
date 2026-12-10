import { useTranslations } from 'next-intl'

import { FavoritesList } from '@/features/favorites/favorites-list'

export default function FavoritesPage() {
  const t = useTranslations('favorites')
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">{t('title')}</h1>
      <FavoritesList />
    </main>
  )
}
