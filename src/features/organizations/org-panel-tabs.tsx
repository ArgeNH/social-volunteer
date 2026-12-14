'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

type Tab = 'applications' | 'opportunities' | 'profile'

export function OrgPanelTabs({
  pendingCount,
  opportunitiesCount,
  defaultTab = 'applications',
  applications,
  opportunities,
  profile,
}: {
  pendingCount: number
  opportunitiesCount: number
  defaultTab?: Tab
  applications: ReactNode
  opportunities: ReactNode
  profile: ReactNode
}) {
  const t = useTranslations('organization')
  const [tab, setTab] = useState<Tab>(defaultTab)

  const tabs: { id: Tab; label: string; count?: number; highlight?: boolean }[] = [
    {
      id: 'applications',
      label: t('tabs.applications'),
      count: pendingCount,
      highlight: pendingCount > 0,
    },
    { id: 'opportunities', label: t('tabs.opportunities'), count: opportunitiesCount },
    { id: 'profile', label: t('tabs.profile') },
  ]

  return (
    <div className="sticker flex flex-col gap-6 p-6 md:p-7">
      <div
        role="tablist"
        aria-label={t('panelTitle')}
        className="flex flex-wrap items-center gap-2 border-b border-foreground/15 pb-4"
      >
        {tabs.map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id)
              }}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
            >
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    active || item.highlight ? 'bg-sun text-ink' : 'bg-soft text-foreground'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div>
        {tab === 'applications' && applications}
        {tab === 'opportunities' && opportunities}
        {tab === 'profile' && profile}
      </div>
    </div>
  )
}
