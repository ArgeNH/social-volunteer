import { useTranslations } from 'next-intl'

import { OTHER_APPROVED } from './schema'

import type { Tables } from '@/lib/backend/types'

export type MyClaim = Pick<Tables<'organization_claims'>, 'id' | 'status' | 'reason'>

/** The state of one's own claim, with the reason when it was rejected. */
export function ClaimStatus({ claim }: { claim: MyClaim }) {
  const t = useTranslations('claims')
  return (
    <div role="status" className="flex flex-col gap-1.5">
      <p className="font-bold">{t(`status.${claim.status}`)}</p>
      <p>
        {claim.status === 'rejected'
          ? t('reason', {
              reason: claim.reason === OTHER_APPROVED ? t('otherApproved') : (claim.reason ?? ''),
            })
          : t(`statusHelp.${claim.status}`)}
      </p>
    </div>
  )
}
