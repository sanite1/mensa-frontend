// /customers (admin) — everyone who has bought from Mensa or signed up.
// Built from orders, so guest checkouts count too. Click a row to open.

import { useMemo, useState } from 'react'
import { Download, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import {
  AButton,
  ACard,
  Avatar,
  Badge,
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
  fetchAllCustomers,
  useAdminCustomers,
  type AdminCustomerListItem,
  type CustomerKind,
} from '@/lib/network/api/admin.api'
import { useDebounced } from '@/lib/useDebounced'

const KIND_FILTERS: { id: CustomerKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'account', label: 'With account' },
  { id: 'guest', label: 'Guest checkout' },
]

const PAGE_SIZE = 24

export function CustomersListPage() {
  const [kind, setKind] = useState<CustomerKind | 'all'>('all')
  const [q, setQ] = useState('')
  // The box updates instantly, the request waits until typing pauses.
  const debouncedQ = useDebounced(q, 300)
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const navigate = useNavigate()

  const params = useMemo(
    () => ({
      kind: kind === 'all' ? undefined : kind,
      q: debouncedQ.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [kind, debouncedQ, page],
  )

  const query = useAdminCustomers(params)
  const items: AdminCustomerListItem[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination

  const onExportCsv = async () => {
    setExporting(true)
    try {
      const all = await fetchAllCustomers({ kind: params.kind, q: params.q })
      if (all.length === 0) {
        toast.message('Nothing to export for these filters.')
        return
      }
      const header =
        'name,email,phone,state,account,orders,paidOrders,lifetimeValueNaira,firstOrderAt,lastOrderAt\n'
      const rows = all
        .map((c) =>
          [
            c.name,
            c.email,
            c.phone,
            c.state ?? '',
            c.hasAccount ? 'yes' : 'guest',
            String(c.orderCount),
            String(c.paidOrderCount),
            String(c.lifetimeValueKobo / 100),
            c.firstOrderAt ?? '',
            c.lastOrderAt ?? '',
          ]
            .map(csv)
            .join(','),
        )
        .join('\n')
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `mensa-customers-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported ${all.length} customer${all.length === 1 ? '' : 's'}.`)
    } catch {
      toast.error('Could not export customers. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Audience"
        title="Customers"
        lede="Everyone who has ordered from Mensa or created an account, including guest checkouts. Click a row for their order history."
        actions={
          <AButton
            onClick={onExportCsv}
            disabled={query.isLoading}
            loading={exporting}
            icon={<Download />}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </AButton>
        }
      />
      <ErrorNote
        message={query.isError ? 'We could not load customers.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<CustomerKind | 'all'>
            value={kind}
            onChange={(v) => {
              setKind(v)
              setPage(1)
            }}
            tabs={KIND_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          />
        </div>
        <div className="a-toolbar">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v)
              setPage(1)
            }}
            placeholder="Search name, email, phone…"
          />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty
            icon={<Users />}
            title={q ? 'No customers matched your search.' : 'No customers yet.'}
          />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="a-hide-sm">Phone</th>
                  <th className="a-hide-sm">State</th>
                  <th>Account</th>
                  <th className="r">Orders</th>
                  <th className="r">Lifetime</th>
                  <th className="a-hide-sm">Last order</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr
                    key={c._id}
                    className="is-link"
                    onClick={() => navigate(`/customers/${encodeURIComponent(c._id)}`)}
                  >
                    <td>
                      <div className="a-who">
                        <Avatar name={c.name} size={30} />
                        <div className="min-w-0">
                          <div className="a-cell-main">{c.name}</div>
                          <div className="a-cell-sub">{c.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="a-muted a-hide-sm">{c.phone || '—'}</td>
                    <td className="a-muted a-hide-sm">{c.state ?? '—'}</td>
                    <td>
                      <Badge tone={c.hasAccount ? 'green' : 'grey'}>
                        {c.hasAccount ? 'Account' : 'Guest'}
                      </Badge>
                    </td>
                    <td className="r a-num">
                      {c.orderCount}
                      {c.paidOrderCount !== c.orderCount ? (
                        <span className="a-faint text-[12px]"> ({c.paidOrderCount} paid)</span>
                      ) : null}
                    </td>
                    <td className="r">
                      <Money kobo={c.lifetimeValueKobo} className="a-cell-main" />
                    </td>
                    <td className="a-muted a-hide-sm nowrap">{formatDate(c.lastOrderAt)}</td>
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
            noun="customers"
          />
        ) : null}
      </ACard>
    </>
  )
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-NG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/** Quote a CSV cell, wrap in double quotes and escape embedded quotes. */
function csv(value: string): string {
  const needsQuote = /[",\n]/.test(value)
  const escaped = value.replace(/"/g, '""')
  return needsQuote ? `"${escaped}"` : escaped
}
