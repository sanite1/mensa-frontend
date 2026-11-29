// /partnerships (admin) — top-level partnerships hub.

import { useSearchParams } from 'react-router-dom'
import { PageHeader, Tabs } from '@/modules/admin/components/ui'

import { OrganisationsTab } from './tabs/OrganisationsTab'
import { IndividualsTab } from './tabs/IndividualsTab'
import { PayoutsTab } from './tabs/PayoutsTab'

type Tab = 'organisations' | 'individuals' | 'payouts'

const TABS: { id: Tab; label: string }[] = [
  { id: 'organisations', label: 'Organisations' },
  { id: 'individuals', label: 'Individuals' },
  { id: 'payouts', label: 'Payouts' },
]

export function PartnershipsListPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: Tab = raw === 'individuals' || raw === 'payouts' ? raw : 'organisations'

  const setTab = (next: Tab) => {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next === 'organisations') p.delete('tab')
        else p.set('tab', next)
        return p
      },
      { replace: true },
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="B2B"
        title="Partnerships"
        lede="Organisations apply to work with Mensa at B2B pricing. Individuals apply to earn a commission for orders placed through their referral link. Payouts are settled manually."
      />
      <div className="mb-4">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={TABS.map((t) => ({ value: t.id, label: t.label }))}
        />
      </div>

      {tab === 'organisations' ? <OrganisationsTab /> : null}
      {tab === 'individuals' ? <IndividualsTab /> : null}
      {tab === 'payouts' ? <PayoutsTab /> : null}
    </>
  )
}
