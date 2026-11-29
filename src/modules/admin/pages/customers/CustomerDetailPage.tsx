// /customers/:id (admin) — one customer. Account holders are keyed by user
// id, guests by email, so guest buyers get a page too.

import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, UserRound, XCircle } from 'lucide-react'

import { useAdminCustomer, type AdminCustomerDetailOrder } from '@/lib/network/api/admin.api'
import type { UserAddress } from '@/lib/network/types/user.types'
import {
  ACard,
  Avatar,
  Badge,
  ErrorNote,
  Money,
  PageHeader,
  Skeleton,
  Stat,
  type BadgeTone,
} from '@/modules/admin/components/ui'

const ROLE_LABEL: Record<string, string> = {
  customer: 'Customer',
  admin: 'Admin',
  b2b_admin: 'B2B admin',
  b2b_member: 'B2B member',
  partner: 'Partner',
}

const PAYMENT_TONE: Record<string, BadgeTone> = {
  paid: 'green',
  pending: 'amber',
  failed: 'red',
  refunded: 'rose',
  partial_refund: 'rose',
}

const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const query = useAdminCustomer(id)
  const customer = query.data?.data?.customer

  if (query.isLoading) {
    return (
      <div className="a-stack">
        <Skeleton h={60} w="40%" />
        <Skeleton h={300} />
      </div>
    )
  }

  if (query.isError || !customer) {
    return (
      <>
        <PageHeader back={{ to: '/customers', label: 'Customers' }} title="Customer" />
        <ErrorNote message="We could not load that customer." />
      </>
    )
  }

  return (
    <>
      <PageHeader
        back={{ to: '/customers', label: 'Customers' }}
        eyebrow="Profile"
        title={
          <span className="a-row gap-3">
            <Avatar name={customer.name} size={40} />
            {customer.name}
          </span>
        }
        lede={
          customer.hasAccount ? (
            customer.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 text-(--a-green)">
                <CheckCircle2 size={14} /> Account, verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <XCircle size={14} /> Account, unverified
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <UserRound size={14} /> Guest checkout, no account
            </span>
          )
        }
      />

      <div className="a-grid a-grid--stats mb-4">
        <Stat label="Orders" value={customer.orderCount} />
        <Stat label="Lifetime" value={<Money kobo={customer.lifetimeValueKobo} />} />
      </div>

      <div className="a-grid a-grid--main">
        <ACard
          title="Orders"
          pad={false}
          actions={
            <span className="a-muted text-[12.5px]">
              {customer.orders.length} total · {customer.paidOrderCount} paid
            </span>
          }
        >
          {customer.orders.length === 0 ? (
            <p className="a-muted p-5">No orders yet.</p>
          ) : (
            <div className="a-tablewrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Placed</th>
                    <th>Payment</th>
                    <th className="a-hide-sm">Fulfilment</th>
                    <th className="r">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.orders.map((o: AdminCustomerDetailOrder) => (
                    <tr
                      key={o._id}
                      className="is-link"
                      onClick={() => navigate(`/orders/${o._id}`)}
                    >
                      <td className="a-cell-main a-mono nowrap">{o.orderNumber}</td>
                      <td className="a-muted nowrap">{shortDay(o.createdAt)}</td>
                      <td>
                        <Badge tone={PAYMENT_TONE[o.paymentStatus] ?? 'grey'}>
                          {o.paymentStatus.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="a-muted a-hide-sm capitalize">{o.fulfilmentStatus}</td>
                      <td className="r">
                        <Money kobo={o.totalKobo} className="a-cell-main" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ACard>

        <div className="a-stack">
          <ACard title="Profile">
            <dl className="a-dl">
              <dt>Email</dt>
              <dd>{customer.email}</dd>
              <dt>Phone</dt>
              <dd>{customer.phone || '—'}</dd>
              {customer.hasAccount && customer.role ? (
                <>
                  <dt>Role</dt>
                  <dd>{ROLE_LABEL[customer.role] ?? customer.role}</dd>
                </>
              ) : null}
              <dt>{customer.hasAccount ? 'Joined' : 'First order'}</dt>
              <dd>{shortDay(customer.createdAt)}</dd>
              {customer.hasAccount ? (
                <>
                  <dt>Last login</dt>
                  <dd>
                    {customer.lastLoginAt
                      ? new Date(customer.lastLoginAt).toLocaleString('en-NG', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'Never'}
                  </dd>
                </>
              ) : null}
            </dl>
          </ACard>

          <ACard title="Addresses">
            {customer.addresses.length === 0 && !customer.lastOrderAddress ? (
              <p className="a-muted m-0">No addresses on file.</p>
            ) : (
              <div className="a-list">
                {customer.addresses.map((a: UserAddress) => (
                  <AddressBlock
                    key={a._id}
                    title={a.isDefault ? 'Saved, default' : 'Saved'}
                    lines={[a.fullName, a.line1, a.line2, `${a.city}, ${a.state}`, a.phone]}
                  />
                ))}
                {customer.lastOrderAddress ? (
                  <AddressBlock
                    title="Last order delivered to"
                    lines={[
                      customer.lastOrderAddress.fullName,
                      customer.lastOrderAddress.line1,
                      customer.lastOrderAddress.line2,
                      `${customer.lastOrderAddress.city}, ${customer.lastOrderAddress.state}`,
                      customer.lastOrderAddress.phone,
                    ]}
                  />
                ) : null}
              </div>
            )}
          </ACard>
        </div>
      </div>
    </>
  )
}

function AddressBlock({ title, lines }: { title: string; lines: (string | undefined)[] }) {
  return (
    <div className="a-list__item block">
      <div className="a-eyebrow">{title}</div>
      {lines.filter(Boolean).map((l, i) => (
        <div key={i} className="text-[13px]">
          {l}
        </div>
      ))}
    </div>
  )
}
