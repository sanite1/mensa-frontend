// /partnerships/individuals/:id (admin).

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'

import { prompt } from '@/components/ui/confirm'
import {
  useAdminPartner,
  useApprovePartner,
  useRejectPartner,
  useUpdatePartner,
} from '@/lib/network/api/partner.api'
import { formatNaira } from '@/lib/utils'
import {
  AButton,
  ACard,
  AField,
  AInput,
  Badge,
  ErrorNote,
  PageHeader,
  Skeleton,
  Stat,
} from '@/modules/admin/components/ui'
import { PARTNER_STATUS_LABEL, PARTNER_STATUS_TONE } from './tabs/IndividualsTab'

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })

const BACK = { to: '/partnerships?tab=individuals', label: 'Back to partners' }

export function PartnerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const query = useAdminPartner(id)
  const approve = useApprovePartner()
  const reject = useRejectPartner()
  const update = useUpdatePartner()

  const [rate, setRate] = useState<string>('')

  const partner = query.data?.data?.partner

  if (query.isLoading) {
    return <Skeleton h={300} />
  }
  if (query.isError || !partner) {
    return (
      <>
        <PageHeader back={BACK} title="Partner" />
        <ErrorNote message="We could not load that partner." />
      </>
    )
  }

  const isPending = partner.status === 'pending'
  const isApproved = partner.status === 'approved'
  const isActive = partner.status === 'active'
  const isSuspended = partner.status === 'suspended'

  const onApprove = () => {
    if (!id) return
    const parsedRate = rate ? Number(rate) : undefined
    approve.mutate({ id, body: { commissionRate: parsedRate } })
  }

  const onReject = async () => {
    if (!id) return
    const reason = await prompt({
      title: 'Reject application?',
      description: 'Add an internal note explaining the decision. Optional.',
      placeholder: 'Reason (optional, kept internal)',
      multiline: true,
      confirmLabel: 'Reject',
      tone: 'destructive',
    })
    if (reason === null) return
    reject.mutate({ id, body: { rejectionReason: reason.trim() || undefined } })
  }

  const onUpdateRate = () => {
    if (!id || !rate) return
    update.mutate({ id, body: { commissionRate: Number(rate) } })
  }

  const onToggleSuspend = () => {
    if (!id) return
    const nextStatus = isActive ? 'suspended' : 'active'
    update.mutate({ id, body: { status: nextStatus } })
  }

  return (
    <>
      <PageHeader
        back={BACK}
        eyebrow="Partner"
        title={
          <span className="a-row gap-3">
            {partner.name}
            <Badge tone={PARTNER_STATUS_TONE[partner.status]}>
              {PARTNER_STATUS_LABEL[partner.status]}
            </Badge>
          </span>
        }
      />

      <div className="a-grid a-grid--stats mb-4">
        <Stat label="Pending" value={formatNaira(partner.pendingBalanceKobo)} />
        <Stat label="Available" value={formatNaira(partner.availableBalanceKobo)} />
        <Stat label="Lifetime earned" value={formatNaira(partner.lifetimeEarnedKobo)} />
        <Stat label="Lifetime paid" value={formatNaira(partner.lifetimePaidKobo)} />
      </div>

      <div className="a-grid a-grid--main">
        <div className="a-stack">
          <ACard title="Profile">
            <dl className="a-dl">
              <dt>Email</dt>
              <dd>{partner.email}</dd>
              <dt>Phone</dt>
              <dd>{partner.phone}</dd>
              <dt>Social handle</dt>
              <dd>{partner.socialHandle || '—'}</dd>
              <dt>Applied</dt>
              <dd>{day(partner.createdAt)}</dd>
              <dt>Activated</dt>
              <dd>{partner.activatedAt ? day(partner.activatedAt) : '—'}</dd>
              <dt>Referral code</dt>
              <dd className="a-mono">{partner.referralCode || 'Not set yet'}</dd>
            </dl>
          </ACard>

          {partner.notes ? (
            <ACard title="Applicant notes">
              <p className="a-muted m-0 whitespace-pre-wrap">{partner.notes}</p>
            </ACard>
          ) : null}

          {partner.rejectionReason ? (
            <ACard title="Rejection reason">
              <p className="a-muted m-0 whitespace-pre-wrap">{partner.rejectionReason}</p>
            </ACard>
          ) : null}

          {partner.bankAccount ? (
            <ACard title="Payout account">
              <dl className="a-dl">
                <dt>Account name</dt>
                <dd>{partner.bankAccount.accountName}</dd>
                <dt>Bank</dt>
                <dd>{partner.bankAccount.bankName}</dd>
                <dt>Account number</dt>
                <dd className="a-mono">{partner.bankAccount.accountNumber}</dd>
              </dl>
            </ACard>
          ) : null}
        </div>

        <ACard title="Actions" className="lg:sticky lg:top-4">
          <div className="a-form">
            {isPending ? (
              <>
                <p className="a-muted m-0 text-[13px]">
                  Approving creates a partner account, emails them an onboarding link, and lets them
                  set their password, bank, and referral code.
                </p>
                <AField label="Commission rate (default 10%)">
                  {(fid) => (
                    <AInput
                      id={fid}
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                      placeholder="10"
                    />
                  )}
                </AField>
                <AButton
                  variant="primary"
                  icon={<CheckCircle2 />}
                  onClick={onApprove}
                  loading={approve.isPending}
                >
                  {approve.isPending ? 'Approving…' : 'Approve & send link'}
                </AButton>
                <AButton icon={<XCircle />} onClick={onReject} loading={reject.isPending}>
                  {reject.isPending ? 'Rejecting…' : 'Reject application'}
                </AButton>
              </>
            ) : null}

            {isApproved ? (
              <p className="a-muted m-0 text-[13px]">
                Onboarding email sent. The partner has not completed registration yet. The link
                expires after 7 days.
              </p>
            ) : null}

            {isActive || isSuspended ? (
              <>
                <AField label="Commission rate">
                  {(fid) => (
                    <AInput
                      id={fid}
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={rate || String(partner.commissionRate)}
                      onChange={(e) => setRate(e.target.value)}
                    />
                  )}
                </AField>
                <AButton
                  variant="primary"
                  onClick={onUpdateRate}
                  disabled={!rate}
                  loading={update.isPending}
                >
                  {update.isPending ? 'Saving…' : 'Update rate'}
                </AButton>
                <AButton
                  variant={isActive ? 'danger' : 'secondary'}
                  onClick={onToggleSuspend}
                  disabled={update.isPending}
                >
                  {isActive ? 'Suspend partner' : 'Re-activate partner'}
                </AButton>
              </>
            ) : null}

            {partner.status === 'rejected' ? (
              <p className="a-muted m-0 text-[13px]">
                This application was declined. The applicant would need to apply again.
              </p>
            ) : null}
          </div>
        </ACard>
      </div>
    </>
  )
}
