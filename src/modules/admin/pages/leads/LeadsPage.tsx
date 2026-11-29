// /leads (admin) — starter set finder leads. 'New' leads saw their
// recommendation but have not ordered yet, that is the follow up list.

import { useMemo, useState } from 'react'
import { Check, Download, Trash2, Undo2, UserPlus } from 'lucide-react'

import { confirm } from '@/components/ui/confirm'
import {
  useAdminLeads,
  useDeleteLead,
  useUpdateLeadStatus,
  type AdminListLeadsParams,
  type LeadCodeFilter,
  type LeadResultCode,
  type LeadStatus,
  type StarterSetLead,
} from '@/lib/network/api/lead.api'
import { cn } from '@/lib/utils'
import {
  AButton,
  ACard,
  ASelect,
  Badge,
  Empty,
  ErrorNote,
  IconButton,
  PageHeader,
  Pagination,
  SearchBox,
  Stat,
  TableSkeleton,
  Tabs,
} from '@/modules/admin/components/ui'
import { useDebounced } from '@/lib/useDebounced'

const STATUS_FILTERS: { id: 'all' | LeadStatus; label: string }[] = [
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'ordered', label: 'Ordered' },
  { id: 'all', label: 'All' },
]

const CODE_FILTERS: { id: 'all' | LeadCodeFilter; label: string }[] = [
  { id: 'all', label: 'Any code' },
  { id: 'unredeemed', label: 'Unredeemed' },
  { id: 'redeemed', label: 'Redeemed' },
  { id: 'expired', label: 'Expired' },
]

const RESULT_LABEL: Record<LeadResultCode, string> = {
  PADS: 'Pack of Pads',
  PANT1: 'Single Pant',
  PANT3: 'Pack of 3 Pants',
  PANT5: 'Pack of 5 Pants',
  PANT1_PADS: 'Single Pant + Pads',
  PANT3_PADS: '3 Pants + Pads',
}

const PAGE_SIZE = 50

export function LeadsPage() {
  const [status, setStatus] = useState<'all' | LeadStatus>('all')
  const [code, setCode] = useState<'all' | LeadCodeFilter>('all')
  const [q, setQ] = useState('')
  // The box updates instantly, the request waits until typing pauses.
  const debouncedQ = useDebounced(q, 300)
  const [page, setPage] = useState(1)

  const params: AdminListLeadsParams = useMemo(
    () => ({
      status: status === 'all' ? undefined : status,
      code: code === 'all' ? undefined : code,
      q: debouncedQ.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [status, code, debouncedQ, page],
  )

  const query = useAdminLeads(params)
  const statusMutation = useUpdateLeadStatus()
  const deleteMutation = useDeleteLead()
  const items: StarterSetLead[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination
  const codeStats = query.data?.data?.codeStats

  const onExportCsv = () => {
    if (items.length === 0) return
    const header =
      'name,email,recommended,status,orderNumber,code,codeIssuedAt,codeExpiresAt,codeRedeemedAt,codeRedeemedOrder,createdAt\n'
    const rows = items
      .map((l: StarterSetLead) =>
        [
          l.name,
          l.email,
          RESULT_LABEL[l.resultCode] ?? l.resultCode,
          l.status,
          l.orderNumber ?? '',
          l.discountCode ?? '',
          l.discountIssuedAt ?? '',
          l.discountExpiresAt ?? '',
          l.discountRedeemedAt ?? '',
          l.discountRedeemedOrderNumber ?? '',
          l.createdAt,
        ]
          .map(csv)
          .join(','),
      )
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mensa-leads-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onDelete = async (lead: StarterSetLead) => {
    const ok = await confirm({
      title: `Remove ${lead.email}?`,
      description: 'The lead and their quiz answers are deleted for good.',
      confirmLabel: 'Remove',
      tone: 'destructive',
    })
    if (!ok) return
    deleteMutation.mutate(lead._id)
  }

  return (
    <>
      <PageHeader
        eyebrow="Audience"
        title="Leads"
        lede="Everyone who completed the starter set finder. New leads have not ordered yet, follow up with them to learn what held them back."
        actions={
          <AButton icon={<Download />} onClick={onExportCsv} disabled={items.length === 0}>
            Export CSV
          </AButton>
        }
      />
      <ErrorNote
        message={query.isError ? 'We could not load leads.' : undefined}
        onRetry={() => query.refetch()}
      />

      {codeStats ? (
        <div className="a-grid a-grid--stats mb-4">
          <Stat label="Codes issued" value={codeStats.issued} />
          <Stat label="Redeemed" value={codeStats.redeemed} />
          <Stat label="Expired unused" value={codeStats.expired} />
          <Stat
            label="Redemption rate"
            value={
              codeStats.issued > 0
                ? `${Math.round((codeStats.redeemed / codeStats.issued) * 100)}%`
                : '—'
            }
          />
        </div>
      ) : null}

      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<'all' | LeadStatus>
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
            placeholder="Search name or email…"
          />
          <ASelect
            value={code}
            onChange={(e) => {
              setCode(e.target.value as 'all' | LeadCodeFilter)
              setPage(1)
            }}
            aria-label="Code"
            className="w-auto"
          >
            {CODE_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </ASelect>
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty icon={<UserPlus />} title="No leads match these filters." />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table min-w-220">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Recommended</th>
                  <th>Status</th>
                  <th>Code</th>
                  <th>Redeemed</th>
                  <th>Submitted</th>
                  <th className="r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((l: StarterSetLead) => (
                  <tr key={l._id}>
                    <td>
                      <div className="a-cell-main">{l.name}</div>
                      <div className="a-cell-sub">{l.email}</div>
                    </td>
                    <td>
                      {RESULT_LABEL[l.resultCode] ?? l.resultCode}
                      {l.retakes > 0 ? (
                        <span className="a-faint a-num ml-2 text-[11px]">{l.retakes + 1}x</span>
                      ) : null}
                    </td>
                    <td>
                      <span title={l.orderNumber ? `Order ${l.orderNumber}` : undefined}>
                        <Badge
                          tone={
                            l.status === 'ordered'
                              ? 'green'
                              : l.status === 'contacted'
                                ? 'grey'
                                : 'rose'
                          }
                        >
                          {l.status === 'ordered'
                            ? 'Ordered'
                            : l.status === 'contacted'
                              ? 'Contacted'
                              : 'New'}
                        </Badge>
                      </span>
                    </td>
                    <td>
                      <CodeCell lead={l} />
                    </td>
                    <td>
                      {l.discountRedeemedAt ? (
                        <>
                          <div className="a-plus font-medium">
                            {formatDate(l.discountRedeemedAt)}
                          </div>
                          {l.discountRedeemedOrderNumber ? (
                            <div className="a-cell-sub a-mono">{l.discountRedeemedOrderNumber}</div>
                          ) : null}
                        </>
                      ) : (
                        <span className="a-faint">—</span>
                      )}
                    </td>
                    <td className="a-muted nowrap">{formatDate(l.createdAt)}</td>
                    <td className="r nowrap">
                      {l.status === 'new' ? (
                        <AButton
                          size="sm"
                          variant="ghost"
                          icon={<Check />}
                          title="Mark as contacted"
                          onClick={() => statusMutation.mutate({ id: l._id, status: 'contacted' })}
                          disabled={statusMutation.isPending}
                        >
                          Contacted
                        </AButton>
                      ) : l.status === 'contacted' ? (
                        <AButton
                          size="sm"
                          variant="ghost"
                          icon={<Undo2 />}
                          title="Move back to new"
                          onClick={() => statusMutation.mutate({ id: l._id, status: 'new' })}
                          disabled={statusMutation.isPending}
                        >
                          Undo
                        </AButton>
                      ) : null}
                      <IconButton
                        label={`Remove ${l.email}`}
                        onClick={() => onDelete(l)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 />
                      </IconButton>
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
            noun="leads"
          />
        ) : null}
      </ACard>
    </>
  )
}

/** The personal code with its state: unredeemed and live, expired unused, or none. */
function CodeCell({ lead }: { lead: StarterSetLead }) {
  if (!lead.discountCode) return <span className="a-faint">No code</span>
  const expired =
    !lead.discountRedeemedAt &&
    !!lead.discountExpiresAt &&
    new Date(lead.discountExpiresAt).getTime() <= Date.now()
  return (
    <div>
      <div className={cn('a-mono a-cell-main', expired && 'a-faint line-through')}>
        {lead.discountCode}
      </div>
      <div className="a-cell-sub">
        {lead.discountRedeemedAt
          ? 'Used'
          : expired
            ? `Expired ${formatDate(lead.discountExpiresAt)}`
            : `Ends ${formatDate(lead.discountExpiresAt)}`}
        {lead.reminderSentAt && !lead.discountRedeemedAt ? ' · reminded' : ''}
      </div>
    </div>
  )
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-NG', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

/** Quote a CSV cell — wrap in double quotes and escape embedded quotes. */
function csv(value: string): string {
  const needsQuote = /[",\n]/.test(value)
  const escaped = value.replace(/"/g, '""')
  return needsQuote ? `"${escaped}"` : escaped
}
