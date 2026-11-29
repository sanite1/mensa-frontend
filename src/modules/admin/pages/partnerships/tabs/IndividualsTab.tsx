// Individuals (partner programme) sub-view inside /partnerships (admin), links each application to its detail page.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Handshake } from 'lucide-react'

import { useAdminPartners, type AdminListPartnersParams } from '@/lib/network/api/partner.api'
import type { PartnerStatus, PartnerSummary } from '@/lib/network/types/partner.types'
import {
  ACard,
  Badge,
  Empty,
  ErrorNote,
  Money,
  Pagination,
  SearchBox,
  TableSkeleton,
  Tabs,
  type BadgeTone,
} from '@/modules/admin/components/ui'

const STATUS_FILTERS: { id: 'all' | PartnerStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

const PAGE_SIZE = 24

export function IndividualsTab() {
  const [status, setStatus] = useState<'all' | PartnerStatus>('pending')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const params: AdminListPartnersParams = useMemo(
    () => ({
      status: status === 'all' ? undefined : status,
      q: q.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [status, q, page],
  )

  const query = useAdminPartners(params)
  const items: PartnerSummary[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination
  const navigate = useNavigate()

  return (
    <>
      <ErrorNote
        message={query.isError ? 'We could not load partners.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<'all' | PartnerStatus>
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            tabs={STATUS_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          />
        </div>
        <div className="a-toolbar">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v)
              setPage(1)
            }}
            placeholder="Search name, email, social handle…"
          />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty
            icon={<Handshake />}
            title={status === 'pending' ? 'No pending applications.' : 'No matching partners.'}
          />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table min-w-200">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th>Code</th>
                  <th className="r">Rate</th>
                  <th className="r">Lifetime</th>
                  <th>Applied</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p: PartnerSummary) => (
                  <tr
                    key={p._id}
                    className="is-link"
                    onClick={() => navigate(`/partnerships/individuals/${p._id}`)}
                  >
                    <td>
                      <Link
                        to={`/partnerships/individuals/${p._id}`}
                        className="a-cell-main"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {p.name}
                      </Link>
                      {p.socialHandle ? <div className="a-cell-sub">{p.socialHandle}</div> : null}
                    </td>
                    <td>
                      <div>{p.email}</div>
                      <div className="a-cell-sub">{p.phone}</div>
                    </td>
                    <td>
                      <Badge tone={PARTNER_STATUS_TONE[p.status]}>
                        {PARTNER_STATUS_LABEL[p.status]}
                      </Badge>
                    </td>
                    <td>
                      {p.referralCode ? (
                        <span className="a-mono">{p.referralCode}</span>
                      ) : (
                        <span className="a-faint">—</span>
                      )}
                    </td>
                    <td className="r a-num">{p.commissionRate}%</td>
                    <td className="r">
                      <Money kobo={p.lifetimeEarnedKobo} className="a-cell-main" />
                    </td>
                    <td className="a-muted nowrap">
                      {new Date(p.createdAt).toLocaleDateString('en-NG', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pagination ? (
          <Pagination
            page={pagination.page}
            pages={pagination.totalPages}
            total={pagination.total}
            onPage={setPage}
            noun="partners"
          />
        ) : null}
      </ACard>
    </>
  )
}

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  active: 'Active',
  suspended: 'Suspended',
  rejected: 'Rejected',
}

export const PARTNER_STATUS_TONE: Record<PartnerStatus, BadgeTone> = {
  pending: 'amber',
  approved: 'rose',
  active: 'green',
  suspended: 'red',
  rejected: 'red',
}
