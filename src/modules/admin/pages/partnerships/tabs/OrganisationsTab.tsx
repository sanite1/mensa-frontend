// Organisations sub-view inside /partnerships (admin), lifted out of PartnershipsListPage.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2 } from 'lucide-react'

import { useAdminPartnerships, type AdminPartnershipsListParams } from '@/lib/network/api/b2b.api'
import type { B2BOrg, B2BOrgType, B2BVerificationStatus } from '@/lib/network/types/b2b.types'
import {
  ACard,
  Badge,
  Empty,
  ErrorNote,
  Pagination,
  SearchBox,
  TableSkeleton,
  Tabs,
  type BadgeTone,
} from '@/modules/admin/components/ui'

const STATUS_FILTERS: { id: 'all' | B2BVerificationStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'verified', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

const TYPE_LABEL: Record<B2BOrgType, string> = {
  school: 'School',
  ngo: 'NGO',
  council: 'Council',
  other: 'Other',
}

const PAGE_SIZE = 24

export function OrganisationsTab() {
  const [status, setStatus] = useState<'all' | B2BVerificationStatus>('pending')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const params: AdminPartnershipsListParams = useMemo(
    () => ({
      verificationStatus: status === 'all' ? undefined : status,
      q: q.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [status, q, page],
  )

  const query = useAdminPartnerships(params)
  const items: B2BOrg[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination
  const navigate = useNavigate()

  return (
    <>
      <ErrorNote
        message={query.isError ? 'We could not load partnerships.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<'all' | B2BVerificationStatus>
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
            placeholder="Search name, contact, email…"
          />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={5} />
        ) : items.length === 0 ? (
          <Empty
            icon={<Building2 />}
            title={status === 'pending' ? 'No pending applications.' : 'No matching partnerships.'}
          />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Type</th>
                  <th className="a-hide-sm">Contact</th>
                  <th>Status</th>
                  <th className="a-hide-sm">Applied</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o: B2BOrg) => (
                  <tr
                    key={o._id}
                    className="is-link"
                    onClick={() => navigate(`/partnerships/${o._id}`)}
                  >
                    <td>
                      <Link
                        to={`/partnerships/${o._id}`}
                        className="a-cell-main"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {o.name}
                      </Link>
                      {o.registrationNumber ? (
                        <div className="a-cell-sub a-mono">RC {o.registrationNumber}</div>
                      ) : null}
                    </td>
                    <td className="a-muted">{TYPE_LABEL[o.type]}</td>
                    <td className="a-hide-sm">
                      <div>{o.contactName}</div>
                      <div className="a-cell-sub">{o.contactEmail}</div>
                    </td>
                    <td>
                      <Badge tone={VERIFY_TONE[o.verificationStatus]}>
                        {VERIFY_LABEL[o.verificationStatus]}
                      </Badge>
                    </td>
                    <td className="a-muted a-hide-sm nowrap">
                      {new Date(o.createdAt).toLocaleDateString('en-NG', {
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
            noun="organisations"
          />
        ) : null}
      </ACard>
    </>
  )
}

export const VERIFY_LABEL: Record<B2BVerificationStatus, string> = {
  pending: 'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
}

export const VERIFY_TONE: Record<B2BVerificationStatus, BadgeTone> = {
  pending: 'amber',
  verified: 'green',
  rejected: 'red',
}
