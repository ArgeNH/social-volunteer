import { useTranslations } from 'next-intl'

import { automaticReason } from './schema'

import type { Tables } from '@/lib/backend/types'

export type MyClaim = Pick<Tables<'organization_claims'>, 'kind' | 'status' | 'reason'>

/** The state of one's own claim, with the reason when it was rejected. */
export function ClaimStatus({ claim }: { claim: MyClaim }) {
  const t = useTranslations('claims')
  const automatic = automaticReason(claim.reason)
  return (
    <div role="status" className="flex flex-col gap-1.5">
      <p className="text-sm text-muted">{t(`kinds.${claim.kind}`)}</p>
      <p className="font-bold">{t(`status.${claim.status}`)}</p>
      <p>
        {claim.status === 'rejected'
          ? t('reason', { reason: automatic ? t(automatic) : (claim.reason ?? '') })
          : claim.status === 'approved' && claim.kind === 'remove'
            ? t('removed')
            : t(`statusHelp.${claim.status}`)}
      </p>
    </div>
  )
}
