// /orders (admin) — orders table with spreadsheet style column filters.
// State, Delivery, Payment and Fulfilment headers each open a checklist of
// every value that exists across all orders. Filters are applied server
// side so paging stays correct.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ListFilter, ReceiptText, X } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAdminOrderFacets, useAdminOrders } from '@/lib/network/api/order.api'
import type { FulfilmentStatus, Order, PaymentStatus } from '@/lib/network/types/order.types'
import { shippingLabel } from '@/lib/tracking'
import { cn } from '@/lib/utils'
import {
  AButton,
  ACard,
  ago,
  Avatar,
  Badge,
  Empty,
  ErrorNote,
  Money,
  PageHeader,
  SearchBox,
  TableSkeleton,
  type BadgeTone,
} from '@/modules/admin/components/ui'

const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
  partial_refund: 'Partial refund',
}

const FULFILMENT_LABEL: Record<FulfilmentStatus, string> = {
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const PAYMENT_OPTIONS = (Object.keys(PAYMENT_LABEL) as PaymentStatus[]).map((id) => ({
  id,
  label: PAYMENT_LABEL[id],
}))
const FULFILMENT_OPTIONS = (Object.keys(FULFILMENT_LABEL) as FulfilmentStatus[]).map((id) => ({
  id,
  label: FULFILMENT_LABEL[id],
}))

const PAYMENT_TONE: Record<PaymentStatus, BadgeTone> = {
  pending: 'amber',
  paid: 'green',
  failed: 'red',
  refunded: 'rose',
  partial_refund: 'rose',
}

const FULFILMENT_TONE: Record<FulfilmentStatus, BadgeTone> = {
  pending: 'grey',
  processing: 'blue',
  shipped: 'violet',
  delivered: 'green',
  cancelled: 'grey',
}

export function OrdersListPage() {
  const [search, setSearch] = useState('')
  const [paymentSel, setPaymentSel] = useState<string[]>([])
  const [fulfilmentSel, setFulfilmentSel] = useState<string[]>([])
  const [stateSel, setStateSel] = useState<string[]>([])
  const [deliverySel, setDeliverySel] = useState<string[]>([])

  const facets = useAdminOrderFacets()
  const stateOptions = (facets.data?.data?.states ?? []).map((s) => ({ id: s, label: s }))
  const deliveryOptions = (facets.data?.data?.deliveries ?? []).map((d) => ({ id: d, label: d }))

  const query = useAdminOrders({
    paymentStatuses: paymentSel.join(',') || undefined,
    fulfilmentStatuses: fulfilmentSel.join(',') || undefined,
    states: stateSel.join(',') || undefined,
    deliveries: deliverySel.join(',') || undefined,
    pageSize: 100,
  })
  const orders: Order[] = query.data?.data?.items ?? []

  const visible = useMemo(() => {
    if (!search.trim()) return orders
    const q = search.trim().toLowerCase()
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.address.fullName.toLowerCase().includes(q),
    )
  }, [orders, search])

  const activeFilters =
    paymentSel.length + fulfilmentSel.length + stateSel.length + deliverySel.length
  const clearAll = () => {
    setPaymentSel([])
    setFulfilmentSel([])
    setStateSel([])
    setDeliverySel([])
  }

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Orders"
        lede="Every order placed through Mensa. Search by number, email or name, and use the column headers to filter by state, delivery, payment or fulfilment."
      />
      <ErrorNote
        message={query.isError ? 'We could not load the orders.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search orders" />
          {activeFilters > 0 ? (
            <AButton variant="ghost" size="sm" icon={<X />} onClick={clearAll}>
              Clear {activeFilters} filter{activeFilters === 1 ? '' : 's'}
            </AButton>
          ) : null}
        </div>
        <div className="a-tablewrap">
          <table className="a-table min-w-240">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>
                  <ColumnFilter
                    label="State"
                    options={stateOptions}
                    selected={stateSel}
                    onChange={setStateSel}
                    loading={facets.isLoading}
                  />
                </th>
                <th>
                  <ColumnFilter
                    label="Delivery"
                    options={deliveryOptions}
                    selected={deliverySel}
                    onChange={setDeliverySel}
                    loading={facets.isLoading}
                  />
                </th>
                <th>
                  <ColumnFilter
                    label="Payment"
                    options={PAYMENT_OPTIONS}
                    selected={paymentSel}
                    onChange={setPaymentSel}
                  />
                </th>
                <th>
                  <ColumnFilter
                    label="Fulfilment"
                    options={FULFILMENT_OPTIONS}
                    selected={fulfilmentSel}
                    onChange={setFulfilmentSel}
                  />
                </th>
                <th className="r">Amount</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((order) => (
                <Row key={order._id} order={order} />
              ))}
            </tbody>
          </table>
        </div>
        {query.isLoading ? <TableSkeleton cols={7} /> : null}
        {!query.isLoading && !query.isError && visible.length === 0 ? (
          <Empty
            icon={<ReceiptText />}
            title={search !== '' || activeFilters > 0 ? 'No matches' : 'No orders yet'}
          >
            {search !== '' || activeFilters > 0
              ? 'Nothing matches those filters.'
              : 'Once customers start placing orders, they will show up here.'}
          </Empty>
        ) : null}
      </ACard>
    </>
  )
}

// ─── Column filter (spreadsheet style checklist) ─────────────────

function ColumnFilter({
  label,
  options,
  selected,
  onChange,
  loading,
}: {
  label: string
  options: { id: string; label: string }[]
  selected: string[]
  onChange: (next: string[]) => void
  loading?: boolean
}) {
  const active = selected.length > 0
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            '-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 uppercase tracking-[inherit] transition-colors hover:bg-(--a-sunken) hover:text-(--a-text)',
            active && 'text-(--a-text)',
          )}
        >
          {label}
          <ListFilter size={12} strokeWidth={2} />
          {active ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--pink) px-1 text-[9px] leading-none text-(--ink)">
              {selected.length}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 max-h-80 overflow-y-auto">
        <div className="flex items-center justify-between px-2 py-1.5 text-[11px] uppercase tracking-widest font-mono text-mute">
          <button
            type="button"
            onClick={() => onChange(options.map((o) => o.id))}
            className="hover:text-ink"
          >
            Select all
          </button>
          <button type="button" onClick={() => onChange([])} className="hover:text-ink">
            Clear
          </button>
        </div>
        <DropdownMenuSeparator />
        {loading ? (
          <div className="px-2 py-2 text-[13px] text-mute">Loading…</div>
        ) : options.length === 0 ? (
          <div className="px-2 py-2 text-[13px] text-mute">No values yet.</div>
        ) : (
          options.map((o) => (
            <DropdownMenuCheckboxItem
              key={o.id}
              checked={selected.includes(o.id)}
              onCheckedChange={() => toggle(o.id)}
              // Keep the menu open so several boxes can be ticked in one go.
              onSelect={(e) => e.preventDefault()}
              className="text-[13.5px] normal-case tracking-normal font-sans text-ink"
            >
              {o.label}
            </DropdownMenuCheckboxItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ─── Rows ────────────────────────────────────────────────────────

function Row({ order }: { order: Order }) {
  const navigate = useNavigate()
  const to = `/orders/${order._id}`
  return (
    <tr className="is-link" onClick={() => navigate(to)}>
      <td className="nowrap">
        <Link to={to} className="a-cell-main a-mono" onClick={(e) => e.stopPropagation()}>
          {order.orderNumber}
        </Link>
        <div className="a-cell-sub">
          {ago(order.createdAt)} · {order.lines.length}{' '}
          {order.lines.length === 1 ? 'item' : 'items'}
        </div>
      </td>
      <td>
        <div className="a-who">
          <Avatar name={order.address.fullName} size={30} />
          <div className="min-w-0">
            <div className="a-cell-main">{order.address.fullName}</div>
            <div className="a-cell-sub">{order.customerEmail}</div>
          </div>
        </div>
      </td>
      <td className="a-muted">{order.address.state}</td>
      <td className="a-muted">{shippingLabel(order)}</td>
      <td>
        <Badge tone={PAYMENT_TONE[order.payment.status]}>
          {PAYMENT_LABEL[order.payment.status]}
        </Badge>
      </td>
      <td>
        <Badge tone={FULFILMENT_TONE[order.fulfilment.status]}>
          {FULFILMENT_LABEL[order.fulfilment.status]}
        </Badge>
      </td>
      <td className="r">
        <Money kobo={order.totals.total} className="a-cell-main" />
      </td>
    </tr>
  )
}
