// /invoices (admin) — every invoice with status filters and search.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Receipt, Settings2 } from 'lucide-react'

import {
  AButtonLink,
  ACard,
  Empty,
  ErrorNote,
  Money,
  PageHeader,
  Pagination,
  SearchBox,
  TableSkeleton,
  Tabs,
} from '@/modules/admin/components/ui'
import {
  useAdminInvoices,
  type AdminListInvoicesParams,
  type Invoice,
  type InvoiceStatus,
} from '@/lib/network/api/invoice.api'
import { useDebounced } from '@/lib/useDebounced'
import { InvoiceStatusPill, formatDate } from './invoiceShared'

type Filter = 'all' | InvoiceStatus | 'overdue'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'sent', label: 'Sent' },
  { id: 'viewed', label: 'Viewed' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
  { id: 'void', label: 'Void' },
]

const PAGE_SIZE = 50

export function InvoicesListPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  // The box updates instantly, the request waits until typing pauses.
  const debouncedQ = useDebounced(q, 300)
  const [page, setPage] = useState(1)

  const params: AdminListInvoicesParams = useMemo(
    () => ({
      status: filter === 'all' ? undefined : filter,
      q: debouncedQ.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [filter, debouncedQ, page],
  )

  const query = useAdminInvoices(params)
  const items: Invoice[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination
  const navigate = useNavigate()

  return (
    <>
      <PageHeader
        eyebrow="Sales"
        title="Invoices"
        lede="Bill anyone by link. Sent invoices hold stock until they are paid or voided."
        actions={
          <>
            <AButtonLink to="/invoices/settings" icon={<Settings2 />}>
              Bank details
            </AButtonLink>
            <AButtonLink to="/invoices/new" variant="primary" icon={<Plus />}>
              New invoice
            </AButtonLink>
          </>
        }
      />
      <ErrorNote
        message={query.isError ? 'We could not load invoices.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<Filter>
            value={filter}
            onChange={(v) => {
              setFilter(v)
              setPage(1)
            }}
            tabs={FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          />
        </div>
        <div className="a-toolbar">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v)
              setPage(1)
            }}
            placeholder="Search number, name or email…"
          />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty icon={<Receipt />} title="No invoices match these filters." />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th className="a-hide-sm">Due</th>
                  <th className="a-hide-sm">Created</th>
                  <th className="r">Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((inv) => (
                  <tr
                    key={inv._id}
                    className="is-link"
                    onClick={() => navigate(`/invoices/${inv._id}`)}
                  >
                    <td className="nowrap">
                      <Link
                        to={`/invoices/${inv._id}`}
                        className="a-cell-main a-mono"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td>
                      <div className="a-cell-main">{inv.customer.name}</div>
                      <div className="a-cell-sub">{inv.customer.email}</div>
                    </td>
                    <td>
                      <InvoiceStatusPill invoice={inv} />
                    </td>
                    <td className="a-muted a-hide-sm nowrap">{formatDate(inv.dueDate)}</td>
                    <td className="a-muted a-hide-sm nowrap">{formatDate(inv.createdAt)}</td>
                    <td className="r">
                      <Money kobo={inv.totals.total} className="a-cell-main" />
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
            noun="invoices"
          />
        ) : null}
      </ACard>
    </>
  )
}
