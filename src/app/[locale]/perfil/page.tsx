import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/page-shell'
import { signInHref } from '@/features/auth/next-path'
import { saveProfile } from '@/features/profile/actions'
import { ensureProfile } from '@/features/profile/ensure-profile'
import { ProfileForm } from '@/features/profile/profile-form'
import { getMyProfile } from '@/features/profile/profile-service'
import { redirect } from '@/i18n/navigation'
import { getServerUser, userBackend } from '@/lib/backend/server'
import { buildPrivateMetadata, resolveLocale } from '@/lib/seo'

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/perfil'>): Promise<Metadata> {
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'profile' })
  return buildPrivateMetadata(t('title'))
}

export default async function ProfilePage({ params }: PageProps<'/[locale]/perfil'>) {
  const locale = resolveLocale((await params).locale)
  const [user, client] = await Promise.all([getServerUser(), userBackend(locale)])
  if (!user || !client) return redirect({ href: signInHref('/perfil'), locale })

  const t = await getTranslations({ locale, namespace: 'profile' })
  await ensureProfile(client, user, locale)
  const profile = (await getMyProfile(client, user.id)) ?? {
    display_name: user.name ?? null,
    locale,
    home_city: null,
    home_lat: null,
    home_lng: null,
    favorite_causes: [],
    digest_opt_in: false,
  }

  return (
    <PageShell narrow title={t('title')} eyebrow={<p className="text-white/85">{t('lead')}</p>}>
      <div className="sticker p-6 md:p-8">
        <ProfileForm action={saveProfile} initialProfile={profile} />
      </div>
    </PageShell>
  )
}
