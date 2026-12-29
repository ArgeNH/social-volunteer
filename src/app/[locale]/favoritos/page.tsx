import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'

import { MineTabs } from '@/components/mine-tabs'
import { PageShell } from '@/components/page-shell'
import { FavoritesList } from '@/features/favorites/favorites-list'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

// Amplify answers navigations to a fully static page with its HTML, which reloads the document.
export const revalidate = 300

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/favoritos'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'favorites' })
  return buildPrivateMetadata(t('title'))
}

export default function FavoritesPage() {
  const t = useTranslations('favorites')
  return (
    <PageShell narrow title={t('title')} actions={<MineTabs current="favorites" />}>
      {/* Room for two rows of cards, so the page keeps its height when they load. */}
      <div className="panel min-h-[460px] p-6 md:p-8">
        <FavoritesList />
      </div>
    </PageShell>
  )
}
