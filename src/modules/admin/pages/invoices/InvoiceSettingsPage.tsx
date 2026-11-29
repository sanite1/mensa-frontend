// /invoices/settings (admin) — bank and contact details printed on every invoice.

import { useEffect, useState } from 'react'

import { AButton, ACard, AField, AInput, PageHeader, Skeleton } from '@/modules/admin/components/ui'
import {
  useInvoiceSettings,
  useUpdateInvoiceSettings,
  type InvoiceSettings,
} from '@/lib/network/api/invoice.api'

const EMPTY: InvoiceSettings = {
  bankName: '',
  accountName: '',
  accountNumber: '',
  contactPhone: '',
  contactAddress: '',
  contactWebsite: '',
  defaultVatPercent: null,
}

export function InvoiceSettingsPage() {
  const query = useInvoiceSettings()
  const save = useUpdateInvoiceSettings()
  const [draft, setDraft] = useState<InvoiceSettings | null>(null)

  useEffect(() => {
    if (query.data?.data && draft === null) {
      setDraft({ ...EMPTY, ...query.data.data })
    }
  }, [query.data, draft])

  const patch = (p: Partial<InvoiceSettings>) => setDraft((d) => (d ? { ...d, ...p } : d))

  return (
    <>
      <PageHeader
        back={{ to: '/invoices', label: 'All invoices' }}
        eyebrow="Invoices"
        title="Bank details"
        lede="Printed in the payment information block of every invoice and PDF."
        actions={
          <AButton
            variant="primary"
            onClick={() => draft && save.mutate(draft)}
            disabled={!draft}
            loading={save.isPending}
          >
            {save.isPending ? 'Saving…' : 'Save changes'}
          </AButton>
        }
      />

      {!draft ? (
        <Skeleton h={280} />
      ) : (
        <div className="a-grid a-grid--2">
          <ACard title="Payment information">
            <div className="a-form">
              <AField label="Bank">
                {(id) => (
                  <AInput
                    id={id}
                    value={draft.bankName}
                    onChange={(e) => patch({ bankName: e.target.value })}
                  />
                )}
              </AField>
              <AField label="Account name">
                {(id) => (
                  <AInput
                    id={id}
                    value={draft.accountName}
                    onChange={(e) => patch({ accountName: e.target.value })}
                  />
                )}
              </AField>
              <AField label="Account number">
                {(id) => (
                  <AInput
                    id={id}
                    inputMode="numeric"
                    value={draft.accountNumber}
                    onChange={(e) => patch({ accountNumber: e.target.value })}
                  />
                )}
              </AField>
              <AField label="Default VAT percent (blank for none)">
                {(id) => (
                  <AInput
                    id={id}
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={draft.defaultVatPercent ?? ''}
                    onChange={(e) =>
                      patch({
                        defaultVatPercent: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                )}
              </AField>
            </div>
          </ACard>

          <ACard title="Footer contact">
            <div className="a-form">
              <AField label="Phone">
                {(id) => (
                  <AInput
                    id={id}
                    type="tel"
                    value={draft.contactPhone}
                    onChange={(e) => patch({ contactPhone: e.target.value })}
                  />
                )}
              </AField>
              <AField label="Address">
                {(id) => (
                  <AInput
                    id={id}
                    value={draft.contactAddress}
                    onChange={(e) => patch({ contactAddress: e.target.value })}
                  />
                )}
              </AField>
              <AField label="Website">
                {(id) => (
                  <AInput
                    id={id}
                    value={draft.contactWebsite}
                    onChange={(e) => patch({ contactWebsite: e.target.value })}
                  />
                )}
              </AField>
            </div>
          </ACard>
        </div>
      )}
    </>
  )
}
