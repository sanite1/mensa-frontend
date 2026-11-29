// /content (admin).

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FileText, Plus } from 'lucide-react'

import { useAdminContent, type ContentListParams } from '@/lib/network/api/content.api'
import type { ContentKind, ContentPost, ContentCategory } from '@/lib/network/types/content.types'
import {
  AButtonLink,
  ACard,
  ASelect,
  Badge,
  Empty,
  ErrorNote,
  PageHeader,
  Pagination,
  TableSkeleton,
  Tabs,
  SearchBox,
} from '@/modules/admin/components/ui'

const KIND_FILTERS: { id: ContentKind | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'journal', label: 'Journal' },
  { id: 'education', label: 'Education' },
]

const STATUS_FILTERS: { id: 'all' | 'draft' | 'published'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
]

const CATEGORY_LABEL: Record<ContentCategory, string> = {
  classroom: 'Classroom',
  product: 'Product',
  community: 'Community',
  policy: 'Policy',
  care: 'Care',
}

const PAGE_SIZE = 24

export function ContentListPage() {
  const [kind, setKind] = useState<ContentKind | 'all'>('all')
  const [status, setStatus] = useState<'all' | 'draft' | 'published'>('all')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()

  const params: ContentListParams = useMemo(
    () => ({
      kind: kind === 'all' ? undefined : kind,
      status: status === 'all' ? undefined : status,
      q: q.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [kind, status, q, page],
  )

  const query = useAdminContent(params)
  const items: ContentPost[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination

  return (
    <>
      <PageHeader
        eyebrow="Editorial"
        title="Content"
        lede="Journal posts and education guides. Drafts stay invisible to the public until you flip them to published."
        actions={
          <AButtonLink to="/content/new" variant="primary" icon={<Plus />}>
            New post
          </AButtonLink>
        }
      />
      <ErrorNote
        message={query.isError ? 'We could not load posts.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<ContentKind | 'all'>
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
            placeholder="Search title or excerpt…"
          />
          <ASelect
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'all' | 'draft' | 'published')
              setPage(1)
            }}
            aria-label="Status"
            className="w-auto"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </ASelect>
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty
            icon={<FileText />}
            title="No posts yet."
            action={
              <AButtonLink to="/content/new" variant="primary">
                Write the first.
              </AButtonLink>
            }
          />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Kind</th>
                  <th className="a-hide-sm">Category</th>
                  <th className="a-hide-sm">Author</th>
                  <th>Status</th>
                  <th className="a-hide-sm">Updated</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p: ContentPost) => (
                  <tr
                    key={p._id}
                    className="is-link"
                    onClick={() => navigate(`/content/${p._id}/edit`)}
                  >
                    <td>
                      <Link
                        to={`/content/${p._id}/edit`}
                        className="a-cell-main"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {p.title}
                      </Link>
                      <div className="a-cell-sub a-mono">{p.slug}</div>
                    </td>
                    <td className="a-muted capitalize">{p.kind}</td>
                    <td className="a-muted a-hide-sm">{CATEGORY_LABEL[p.category]}</td>
                    <td className="a-muted a-hide-sm">{p.authorName}</td>
                    <td>
                      <Badge tone={p.status === 'published' ? 'green' : 'grey'}>
                        {p.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="a-muted a-hide-sm nowrap">
                      {new Date(p.updatedAt).toLocaleDateString('en-NG', {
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
            noun="posts"
          />
        ) : null}
      </ACard>
    </>
  )
}
