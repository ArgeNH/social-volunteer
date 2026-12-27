'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

type Tab = 'applications' | 'hours' | 'opportunities' | 'profile'

export function OrgPanelTabs({
  pendingCount,
  hoursCount,
  opportunitiesCount,
  defaultTab = 'applications',
  applications,
  hours,
  opportunities,
  profile,
}: {
  pendingCount: number
  hoursCount: number
  opportunitiesCount: number
  defaultTab?: Tab
  applications: ReactNode
  hours: ReactNode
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
    { id: 'hours', label: t('tabs.hours'), count: hoursCount, highlight: hoursCount > 0 },
    { id: 'opportunities', label: t('tabs.opportunities'), count: opportunitiesCount },
    { id: 'profile', label: t('tabs.profile') },
  ]

  return (
    <div className="panel flex flex-col gap-6 p-6 md:p-7">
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
                  className={`rounded-lg px-2 py-0.5 text-[13px] font-bold ${
                    active || item.highlight ? 'bg-yellow text-plum' : 'bg-soft text-foreground'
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
        {tab === 'hours' && hours}
        {tab === 'opportunities' && opportunities}
        {tab === 'profile' && profile}
      </div>
    </div>
  )
}
