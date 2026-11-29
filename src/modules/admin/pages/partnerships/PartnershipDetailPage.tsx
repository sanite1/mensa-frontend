// /partnerships/:id (admin).

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import { toast } from 'sonner'

import { confirm } from '@/components/ui/confirm'
import { useAdminPartnership, useVerifyPartnership } from '@/lib/network/api/b2b.api'
import {
  AButton,
  ACard,
  AField,
  ATextarea,
  Badge,
  ErrorNote,
  PageHeader,
  Skeleton,
} from '@/modules/admin/components/ui'
import { VERIFY_LABEL, VERIFY_TONE } from './tabs/OrganisationsTab'

const TYPE_LABEL: Record<string, string> = {
  school: 'School',
  ngo: 'NGO',
  council: 'Council',
  other: 'Other',
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })

export function PartnershipDetailPage() {
  const { id } = useParams<{ id: string }>()
  const query = useAdminPartnership(id)
  const verifyMutation = useVerifyPartnership()
  const [note, setNote] = useState('')

  const org = query.data?.data?.org

  if (query.isLoading) {
    return <Skeleton h={300} />
  }
  if (query.isError || !org) {
    return (
      <>
        <PageHeader back={{ to: '/partnerships', label: 'Partnerships' }} title="Partnership" />
        <ErrorNote message="We could not load that partnership." />
      </>
    )
  }

  const decide = async (decision: 'verified' | 'rejected') => {
    if (!id) return
    if (org.verificationStatus === decision) {
      toast.error(`Partnership is already ${decision}.`)
      return
    }
    if (decision === 'rejected' && !note.trim()) {
      const ok = await confirm({
        title: 'Reject without a note?',
        description: 'The team will not see a reason later.',
        confirmLabel: 'Reject anyway',
        tone: 'destructive',
      })
      if (!ok) return
    }
    verifyMutation.mutate({
      id,
      body: { verificationStatus: decision, verificationNote: note.trim() || undefined },
    })
  }

  const saving = verifyMutation.isPending

  return (
    <>
      <PageHeader
        back={{ to: '/partnerships', label: 'Partnerships' }}
        eyebrow={TYPE_LABEL[org.type] ?? org.type}
        title={
          <span className="a-row gap-3">
            {org.name}
            <Badge tone={VERIFY_TONE[org.verificationStatus]}>
              {VERIFY_LABEL[org.verificationStatus]}
            </Badge>
          </span>
        }
      />

      <div className="a-grid a-grid--main">
        <div className="a-stack">
          <ACard title="Organisation">
            <dl className="a-dl">
              <dt>Contact name</dt>
              <dd>{org.contactName}</dd>
              <dt>Contact email</dt>
              <dd>{org.contactEmail}</dd>
              <dt>Contact phone</dt>
              <dd>{org.contactPhone}</dd>
              <dt>Registration</dt>
              <dd>{org.registrationNumber || 'Not provided'}</dd>
              <dt>Applied</dt>
              <dd>{day(org.createdAt)}</dd>
              <dt>Verified at</dt>
              <dd>{org.verifiedAt ? day(org.verifiedAt) : '—'}</dd>
            </dl>
          </ACard>

          {org.notes ? (
            <ACard title="Applicant notes">
              <p className="a-muted m-0 whitespace-pre-wrap">{org.notes}</p>
            </ACard>
          ) : null}

          {org.verificationNote ? (
            <ACard title="Admin note">
              <p className="a-muted m-0 whitespace-pre-wrap">{org.verificationNote}</p>
            </ACard>
          ) : null}
        </div>

        <ACard title="Decision">
          <div className="a-form">
            <p className="a-muted m-0 text-[13px]">
              Verifying gives the org access to B2B pricing and the partnerships portal. Rejecting
              leaves them as a record but no portal access.
            </p>
            <AField label="Note (optional)">
              {(fid) => (
                <ATextarea
                  id={fid}
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What did the verification check find?"
                />
              )}
            </AField>
            <AButton
              variant="primary"
              icon={<CheckCircle2 />}
              onClick={() => decide('verified')}
              disabled={saving || org.verificationStatus === 'verified'}
            >
              {org.verificationStatus === 'verified' ? 'Already verified' : 'Verify partnership'}
            </AButton>
            <AButton
              icon={<XCircle />}
              onClick={() => decide('rejected')}
              disabled={saving || org.verificationStatus === 'rejected'}
            >
              {org.verificationStatus === 'rejected' ? 'Already rejected' : 'Reject application'}
            </AButton>
          </div>
        </ACard>
      </div>
    </>
  )
}
