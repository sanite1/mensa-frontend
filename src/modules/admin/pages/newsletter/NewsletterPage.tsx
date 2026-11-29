// /newsletter (admin) — subscriber list.

import { useMemo, useState } from 'react'
import { Download, Mail, Trash2 } from 'lucide-react'

import { confirm } from '@/components/ui/confirm'
import {
  useAdminSubscribers,
  useDeleteSubscriber,
  type AdminListSubscribersParams,
  type NewsletterSource,
  type NewsletterStatus,
  type NewsletterSubscriber,
} from '@/lib/network/api/newsletter.api'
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
  TableSkeleton,
  Tabs,
} from '@/modules/admin/components/ui'
import { useDebounced } from '@/lib/useDebounced'

const STATUS_FILTERS: { id: 'all' | NewsletterStatus; label: string }[] = [
  { id: 'subscribed', label: 'Active' },
  { id: 'unsubscribed', label: 'Unsubscribed' },
  { id: 'all', label: 'All' },
]

const SOURCE_LABEL: Record<NewsletterSource, string> = {
  footer: 'Footer',
  mobile_drawer: 'Drawer',
  partner_apply: 'Partner apply',
  checkout: 'Checkout',
  other: 'Other',
}

const PAGE_SIZE = 50

export function NewsletterPage() {
  const [status, setStatus] = useState<'all' | NewsletterStatus>('subscribed')
  const [source, setSource] = useState<'all' | NewsletterSource>('all')
  const [q, setQ] = useState('')
  // The box updates instantly, the request waits until typing pauses.
  const debouncedQ = useDebounced(q, 300)
  const [page, setPage] = useState(1)

  const params: AdminListSubscribersParams = useMemo(
    () => ({
      status: status === 'all' ? undefined : status,
      source: source === 'all' ? undefined : source,
      q: debouncedQ.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [status, source, debouncedQ, page],
  )

  const query = useAdminSubscribers(params)
  const deleteMutation = useDeleteSubscriber()
  const items: NewsletterSubscriber[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination

  const onExportCsv = () => {
    if (items.length === 0) return
    const header = 'email,source,status,subscribedAt\n'
    const rows = items
      .map(
        (s: NewsletterSubscriber) =>
          `${csv(s.email)},${csv(s.source)},${csv(s.status)},${csv(s.subscribedAt)}`,
      )
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mensa-newsletter-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const onDelete = async (sub: NewsletterSubscriber) => {
    const ok = await confirm({
      title: `Remove ${sub.email}?`,
      description: 'They can resubscribe later if they want.',
      confirmLabel: 'Remove',
      tone: 'destructive',
    })
    if (!ok) return
    deleteMutation.mutate(sub._id)
  }

  const SOURCE_OPTIONS: { value: 'all' | NewsletterSource; label: string }[] = [
    { value: 'all', label: 'All sources' },
    { value: 'footer', label: 'Footer' },
    { value: 'mobile_drawer', label: 'Drawer' },
    { value: 'partner_apply', label: 'Partner apply' },
    { value: 'checkout', label: 'Checkout' },
    { value: 'other', label: 'Other' },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Audience"
        title="Newsletter"
        lede="Everyone who has signed up to hear from us. Export to CSV for now while the Mailerlite sync is pending."
        actions={
          <AButton icon={<Download />} onClick={onExportCsv} disabled={items.length === 0}>
            Export CSV
          </AButton>
        }
      />
      <ErrorNote
        message={query.isError ? 'We could not load subscribers.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<'all' | NewsletterStatus>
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
            placeholder="Search email…"
          />
          <ASelect
            value={source}
            onChange={(e) => {
              setSource(e.target.value as 'all' | NewsletterSource)
              setPage(1)
            }}
            aria-label="Source"
            className="w-auto"
          >
            {SOURCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </ASelect>
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={5} />
        ) : items.length === 0 ? (
          <Empty icon={<Mail />} title="No subscribers match these filters." />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th className="a-hide-sm">Subscribed</th>
                  <th className="a-hide-sm">Unsubscribed</th>
                  <th className="r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s: NewsletterSubscriber) => (
                  <tr key={s._id}>
                    <td className="a-cell-main">{s.email}</td>
                    <td className="a-muted">{SOURCE_LABEL[s.source]}</td>
                    <td>
                      <Badge tone={s.status === 'subscribed' ? 'green' : 'grey'}>
                        {s.status === 'subscribed' ? 'Active' : 'Unsubscribed'}
                      </Badge>
                    </td>
                    <td className="a-muted a-hide-sm nowrap">{formatDate(s.subscribedAt)}</td>
                    <td className="a-muted a-hide-sm nowrap">
                      {s.unsubscribedAt ? formatDate(s.unsubscribedAt) : '—'}
                    </td>
                    <td className="r">
                      <IconButton
                        label={`Remove ${s.email}`}
                        onClick={() => onDelete(s)}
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
            noun="subscribers"
          />
        ) : null}
      </ACard>
    </>
  )
}

function formatDate(iso: string): string {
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
