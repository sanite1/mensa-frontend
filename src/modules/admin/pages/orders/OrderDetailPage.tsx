// /orders/:id (admin), full order detail and fulfilment controls, in the
// design's Studio order layout (items table, history, side cards).
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { PackageCheck, PackageX, RefreshCw, Truck } from 'lucide-react'

import { useAdminOrder, useUpdateOrderFulfilment } from '@/lib/network/api/order.api'
import type { FulfilmentStatus, Order, PaymentStatus } from '@/lib/network/types/order.types'
import { formatNaira } from '@/lib/utils'
import { shippingLabel } from '@/lib/tracking'
import {
  AButton,
  AButtonLink,
  ACard,
  AField,
  AInput,
  ATextarea,
  Avatar,
  Badge,
  dateTime,
  Empty,
  Money,
  Notice,
  PageHeader,
  Skeleton,
  type AdminButtonVariant,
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

const FULFILMENT_ORDER: FulfilmentStatus[] = ['pending', 'processing', 'shipped', 'delivered']

/** Mirror of canTransitionFulfilment on the backend so the UI surfaces
 *  the same allowed list. Backend re-validates on PATCH. */
function allowedNextStatuses(from: FulfilmentStatus): FulfilmentStatus[] {
  if (from === 'delivered' || from === 'cancelled') return []
  const fromIdx = FULFILMENT_ORDER.indexOf(from)
  const forward = FULFILMENT_ORDER.slice(fromIdx + 1)
  const cancel: FulfilmentStatus[] = from === 'shipped' ? [] : ['cancelled']
  return [...forward, ...cancel]
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const query = useAdminOrder(id)
  const order = query.data?.data?.order

  if (query.isLoading) {
    return (
      <div className="a-stack">
        <Skeleton h={60} w="40%" />
        <Skeleton h={300} />
      </div>
    )
  }

  if (query.isError || !order) {
    return (
      <>
        <PageHeader back={{ to: '/orders', label: 'All orders' }} title="Not found" />
        <ACard>
          <Empty
            title="We could not load that order."
            action={<AButtonLink to="/orders">Back to orders</AButtonLink>}
          >
            It may have been deleted or the id is wrong.
          </Empty>
        </ACard>
      </>
    )
  }

  return <OrderView order={order} />
}

function OrderView({ order }: { order: Order }) {
  const placed = new Date(order.createdAt).toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <>
      <PageHeader
        back={{ to: '/orders', label: 'All orders' }}
        eyebrow={`Order ${order.orderNumber}`}
        title={order.address.fullName}
        lede={`Placed ${placed}`}
        actions={
          <>
            <Badge tone={PAYMENT_TONE[order.payment.status]}>
              {PAYMENT_LABEL[order.payment.status]}
            </Badge>
            <Badge tone={FULFILMENT_TONE[order.fulfilment.status]}>
              {FULFILMENT_LABEL[order.fulfilment.status]}
            </Badge>
          </>
        }
      />

      <div className="a-grid a-grid--main">
        <div className="a-stack">
          <LinesCard order={order} />
          <FulfilmentTimeline order={order} />
          <CustomerCard order={order} />
        </div>

        <div className="a-stack">
          <FulfilmentControls order={order} />
          <PaymentCard order={order} />
          {order.internalNotes ? (
            <ACard title="Internal notes">
              <pre className="a-mono m-0 whitespace-pre-wrap text-[12.5px] text-(--a-muted)">
                {order.internalNotes}
              </pre>
            </ACard>
          ) : null}
        </div>
      </div>
    </>
  )
}

function LinesCard({ order }: { order: Order }) {
  return (
    <ACard title="Items" pad={false}>
      <div className="a-tablewrap">
        <table className="a-table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="r">Qty</th>
              <th className="r">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((l) => (
              <tr key={l.variantId}>
                <td>
                  <div className="a-who">
                    {l.imageUrl ? (
                      <img
                        src={l.imageUrl}
                        alt={l.productName}
                        loading="lazy"
                        decoding="async"
                        className="a-thumb"
                      />
                    ) : (
                      <span className="a-thumb" />
                    )}
                    <div className="min-w-0">
                      <div className="a-cell-main">{l.productName}</div>
                      <div className="a-cell-sub">
                        {l.variantLabel} · <span className="a-mono">{l.sku}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="r a-num">{l.qty}</td>
                <td className="r">
                  <Money kobo={l.lineTotal} className="a-cell-main" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end border-t border-(--a-line) px-5 py-4">
        <dl className="a-dl w-full max-w-80">
          <dt>Subtotal</dt>
          <dd>
            <Money kobo={order.totals.subtotal} />
          </dd>
          <dt>Shipping ({shippingLabel(order)})</dt>
          <dd>
            <Money kobo={order.totals.shipping} />
          </dd>
          {order.totals.discount > 0 ? (
            <>
              <dt>Discount</dt>
              <dd className="a-num">−{formatNaira(order.totals.discount)}</dd>
            </>
          ) : null}
          <dt className="a-dl__total">Total</dt>
          <dd className="a-dl__total">
            <Money kobo={order.totals.total} />
          </dd>
        </dl>
      </div>
    </ACard>
  )
}

function FulfilmentTimeline({ order }: { order: Order }) {
  const current = order.fulfilment.status
  const currentIdx = FULFILMENT_ORDER.indexOf(current)
  return (
    <ACard title="Fulfilment">
      <div className="a-timeline">
        {FULFILMENT_ORDER.map((step, i) => {
          const reached = current !== 'cancelled' && currentIdx >= i
          return (
            <div className="a-timeline__item" key={step}>
              <span
                className="a-timeline__dot"
                style={reached ? undefined : { borderColor: 'var(--a-line-strong)' }}
              />
              <div>
                <div className={reached ? 'a-timeline__text' : 'a-timeline__text a-faint'}>
                  {FULFILMENT_LABEL[step]}
                </div>
                {current === step ? <div className="a-timeline__meta">Current</div> : null}
              </div>
            </div>
          )
        })}
        {current === 'cancelled' ? (
          <div className="a-timeline__item">
            <span className="a-timeline__dot" style={{ borderColor: 'var(--a-red)' }} />
            <div className="a-timeline__text">Cancelled</div>
          </div>
        ) : null}
      </div>
    </ACard>
  )
}

function CustomerCard({ order }: { order: Order }) {
  return (
    <ACard title="Customer">
      <div className="a-who mb-4">
        <Avatar name={order.address.fullName} size={40} />
        <div>
          <div className="a-cell-main">{order.address.fullName}</div>
          <div className="a-cell-sub">
            {order.address.city}, {order.address.state}
          </div>
        </div>
      </div>
      <dl className="a-dl">
        <dt>Contact</dt>
        <dd>
          <a className="a-link" href={`mailto:${order.customerEmail}`}>
            {order.customerEmail}
          </a>
          <br />
          {order.customerPhone}
        </dd>
        <dt>Delivery</dt>
        <dd>
          {order.address.fullName}
          <br />
          {order.address.line1}
          {order.address.line2 ? `, ${order.address.line2}` : ''}
          <br />
          {order.address.city}, {order.address.state}
          <br />
          {order.address.phone}
        </dd>
      </dl>
    </ACard>
  )
}

interface TransitionMeta {
  label: string
  variant: AdminButtonVariant
  icon?: typeof Truck
}

const TRANSITION_META: Record<FulfilmentStatus, TransitionMeta> = {
  pending: { label: 'Move to pending', variant: 'secondary' },
  processing: { label: 'Mark as processing', variant: 'secondary', icon: RefreshCw },
  shipped: { label: 'Mark as shipped', variant: 'primary', icon: Truck },
  delivered: { label: 'Mark as delivered', variant: 'dark', icon: PackageCheck },
  cancelled: { label: 'Cancel order', variant: 'danger', icon: PackageX },
}

function FulfilmentControls({ order }: { order: Order }) {
  const allowed = allowedNextStatuses(order.fulfilment.status)
  const update = useUpdateOrderFulfilment()

  const [trackingCode, setTrackingCode] = useState(order.fulfilment.trackingCode ?? '')
  const [trackingUrl, setTrackingUrl] = useState(order.fulfilment.trackingUrl ?? '')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState<FulfilmentStatus | null>(null)

  const submitTransition = (status: FulfilmentStatus) => {
    setPending(status)
    update.mutate(
      {
        id: order._id,
        payload: {
          status,
          // Only send tracking and the note on the relevant transition so we
          // don't overwrite previously saved fields with stale form state.
          trackingCode: status === 'shipped' ? trackingCode || undefined : undefined,
          trackingUrl: status === 'shipped' ? trackingUrl || undefined : undefined,
          note: note.trim() || undefined,
        },
      },
      {
        onSuccess: () => setNote(''),
        onSettled: () => setPending(null),
      },
    )
  }

  if (allowed.length === 0) {
    return (
      <ACard title="Update">
        <p className="a-muted m-0">
          This order is in a terminal state and cannot be transitioned further.
        </p>
      </ACard>
    )
  }

  // Show tracking inputs only when 'shipped' is one of the next actions.
  const showTracking = allowed.includes('shipped')

  return (
    <ACard title="Update fulfilment">
      <div className="a-form">
        {order.payment.status !== 'paid' ? (
          <Notice tone="warn">
            Payment is not confirmed. You can cancel this order, but cannot mark it processing,
            shipped, or delivered until paid.
          </Notice>
        ) : null}

        {showTracking ? (
          <>
            <AField label="Tracking code">
              {(fid) => (
                <AInput
                  id={fid}
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder="Courier tracking code"
                />
              )}
            </AField>
            <AField label="Tracking URL">
              {(fid) => (
                <AInput
                  id={fid}
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://"
                />
              )}
            </AField>
          </>
        ) : null}

        <AField label="Internal note (optional)">
          {(fid) => (
            <ATextarea
              id={fid}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Customer requested gift wrap…"
            />
          )}
        </AField>

        <div className="grid gap-2">
          {allowed.map((status) => {
            const meta = TRANSITION_META[status]
            const Icon = meta.icon
            return (
              <AButton
                key={status}
                variant={meta.variant}
                className="w-full"
                icon={Icon ? <Icon /> : undefined}
                loading={pending === status}
                disabled={
                  update.isPending || (status !== 'cancelled' && order.payment.status !== 'paid')
                }
                onClick={() => submitTransition(status)}
              >
                {pending === status ? 'Saving…' : meta.label}
              </AButton>
            )
          })}
        </div>
      </div>
    </ACard>
  )
}

function PaymentCard({ order }: { order: Order }) {
  return (
    <ACard title="Payment">
      <dl className="a-dl">
        <dt>Status</dt>
        <dd>{PAYMENT_LABEL[order.payment.status]}</dd>
        <dt>Reference</dt>
        <dd className="a-mono text-[12px]">{order.payment.reference}</dd>
        <dt>Paid at</dt>
        <dd>{order.payment.paidAt ? dateTime(order.payment.paidAt) : '—'}</dd>
      </dl>
    </ACard>
  )
}
