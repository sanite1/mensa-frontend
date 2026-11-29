// Payouts tab inside /partnerships (admin). Admin pays manually then records the reference here to mark paid.
// Rejection puts commissions back to 'available' so the partner can re-request.

import { useMemo, useState } from 'react'
import { Banknote, Check, X } from 'lucide-react'
import { toast } from 'sonner'

import { prompt } from '@/components/ui/confirm'
import {
  useAdminPayouts,
  useMarkPayoutPaid,
  useRejectPayout,
  type AdminListPayoutsParams,
} from '@/lib/network/api/partner.api'
import type { AdminPayoutListItem, PartnerPayoutStatus } from '@/lib/network/types/partner.types'
import {
  AButton,
  ACard,
  ADialog,
  AField,
  AInput,
  ATextarea,
  Badge,
  Empty,
  ErrorNote,
  Money,
  Pagination,
  TableSkeleton,
  Tabs,
  type BadgeTone,
} from '@/modules/admin/components/ui'

const STATUS_FILTERS: { id: 'all' | PartnerPayoutStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'paid', label: 'Paid' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

const STATUS_BADGE: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Pending', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
}

const PAGE_SIZE = 24

export function PayoutsTab() {
  const [status, setStatus] = useState<'all' | PartnerPayoutStatus>('pending')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)

  const params: AdminListPayoutsParams = useMemo(
    () => ({
      status: status === 'all' ? undefined : status,
      page,
      pageSize: PAGE_SIZE,
    }),
    [status, page],
  )

  const query = useAdminPayouts(params)
  const items: AdminPayoutListItem[] = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination

  return (
    <>
      <ErrorNote
        message={query.isError ? 'We could not load payouts.' : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<'all' | PartnerPayoutStatus>
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            tabs={STATUS_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : items.length === 0 ? (
          <Empty icon={<Banknote />} title="No payout requests." />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table min-w-220">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Bank</th>
                  <th className="r">Amount</th>
                  <th>Status</th>
                  <th>Requested</th>
                  <th>Reference</th>
                  <th className="r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p: AdminPayoutListItem) => {
                  const badge = STATUS_BADGE[p.status] ?? { label: p.status, tone: 'grey' }
                  return (
                    <tr key={p._id}>
                      <td>
                        <div className="a-cell-main">{p.partnerName}</div>
                        <div className="a-cell-sub">{p.partnerEmail}</div>
                      </td>
                      <td>
                        <div>{p.bankAccountSnapshot.accountName}</div>
                        <div className="a-cell-sub">{p.bankAccountSnapshot.bankName}</div>
                        <div className="a-cell-sub a-mono">
                          {p.bankAccountSnapshot.accountNumber}
                        </div>
                      </td>
                      <td className="r">
                        <Money kobo={p.amountKobo} className="a-cell-main" />
                      </td>
                      <td>
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                      </td>
                      <td className="a-muted nowrap">
                        {new Date(p.requestedAt).toLocaleString('en-NG', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="a-muted a-mono">{p.paymentReference ?? '—'}</td>
                      <td className="r">
                        {p.status === 'pending' ? (
                          <div className="flex justify-end gap-2">
                            <AButton
                              variant="primary"
                              size="sm"
                              icon={<Check />}
                              onClick={() => setOpenId(p._id)}
                            >
                              Mark paid
                            </AButton>
                            <RejectButton payoutId={p._id} />
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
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
            noun="payouts"
          />
        ) : null}
      </ACard>

      <MarkPaidDialog payoutId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}

function RejectButton({ payoutId }: { payoutId: string }) {
  const reject = useRejectPayout()
  const onClick = async () => {
    const note = await prompt({
      title: 'Reject this payout?',
      description: 'Add a short note the partner will see. Optional.',
      placeholder: 'Reason (shown to partner)',
      multiline: true,
      confirmLabel: 'Reject',
      tone: 'destructive',
    })
    if (note === null) return
    reject.mutate({ id: payoutId, body: { adminNote: note.trim() || undefined } })
  }
  return (
    <AButton size="sm" icon={<X />} onClick={onClick} loading={reject.isPending}>
      Reject
    </AButton>
  )
}

function MarkPaidDialog({ payoutId, onClose }: { payoutId: string | null; onClose: () => void }) {
  const mutation = useMarkPayoutPaid()
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')

  const close = () => {
    setReference('')
    setNote('')
    onClose()
  }

  const onConfirm = () => {
    if (!payoutId) return
    if (!reference.trim()) {
      toast.error('Payment reference is required.')
      return
    }
    mutation.mutate(
      {
        id: payoutId,
        body: { paymentReference: reference.trim(), adminNote: note.trim() || undefined },
      },
      { onSuccess: close },
    )
  }

  return (
    <ADialog
      open={payoutId !== null}
      onClose={close}
      title="Record the bank reference"
      description="Pay the partner outside the system first, then paste the transaction reference here. This locks the commissions in as paid."
      footer={
        <>
          <AButton onClick={close}>Cancel</AButton>
          <AButton variant="primary" onClick={onConfirm} loading={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Mark paid'}
          </AButton>
        </>
      }
    >
      <div className="a-form">
        <AField label="Payment reference">
          {(id) => (
            <AInput
              id={id}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="TRX-2026-04-21-001"
            />
          )}
        </AField>
        <AField label="Internal note (optional)">
          {(id) => (
            <ATextarea
              id={id}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything to remember about this payout"
            />
          )}
        </AField>
      </div>
    </ADialog>
  )
}
