// /invoices/:id (admin) — one invoice: lines, totals, timeline and actions.

import { Link, useParams } from 'react-router-dom'
import { Ban, BellRing, Download, Link2, Pencil, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  AButton,
  AButtonLink,
  ACard,
  ErrorNote,
  Money,
  PageHeader,
  Skeleton,
} from '@/modules/admin/components/ui'
import { confirm } from '@/components/ui/confirm'
import {
  useAdminInvoice,
  useInvoiceSettings,
  useRemindInvoice,
  useSendInvoice,
  useVoidInvoice,
} from '@/lib/network/api/invoice.api'
import { downloadInvoicePdf } from '@/lib/invoicePdf'
import { buildAppUrl } from '@/lib/network/helpers/buildAppUrl'
import { formatNaira } from '@/lib/utils'
import { InvoiceStatusPill, formatDate } from './invoiceShared'

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const query = useAdminInvoice(id)
  const send = useSendInvoice()
  const remind = useRemindInvoice()
  const voidInvoice = useVoidInvoice()
  const settingsQuery = useInvoiceSettings()
  const [downloading, setDownloading] = useState(false)
  const invoice = query.data?.data?.invoice

  const onDownloadPdf = async () => {
    const settings = settingsQuery.data?.data
    if (!invoice || !settings) return
    setDownloading(true)
    try {
      await downloadInvoicePdf(invoice, settings)
    } catch {
      toast.error('Could not build the PDF. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  if (query.isLoading || !invoice) {
    return (
      <>
        <PageHeader back={{ to: '/invoices', label: 'All invoices' }} title="Invoice" />
        {query.isError ? <ErrorNote message="Invoice not found." /> : <Skeleton h={300} />}
      </>
    )
  }

  const editable =
    invoice.status === 'draft' || invoice.status === 'sent' || invoice.status === 'viewed'
  const shareable = invoice.status !== 'draft' && invoice.status !== 'void'
  const publicUrl = buildAppUrl('platform', `/invoice/${invoice.accessToken}`)

  const awaitingPayment = invoice.status === 'sent' || invoice.status === 'viewed'

  const onSend = async () => {
    const resend = invoice.status !== 'draft'
    const ok = await confirm({
      title: `${resend ? 'Resend' : 'Send'} ${invoice.invoiceNumber} to ${invoice.customer.email}?`,
      description: resend
        ? 'They get the invoice email again with the same payment link.'
        : 'They get an email with a link to view and pay. Catalogue stock on the invoice is held until it is paid or voided.',
      confirmLabel: resend ? 'Resend invoice' : 'Send invoice',
    })
    if (ok) send.mutate(invoice._id)
  }

  const onRemind = async () => {
    const ok = await confirm({
      title: `Send a payment reminder to ${invoice.customer.email}?`,
      description: `A short reminder that ${invoice.invoiceNumber} is still open, with the payment link. Nothing else changes.`,
      confirmLabel: 'Send reminder',
    })
    if (ok) remind.mutate(invoice._id)
  }

  const onVoid = async () => {
    const ok = await confirm({
      title: `Void ${invoice.invoiceNumber}?`,
      description:
        'The payment link stops working and any held stock is released. This cannot be undone.',
      confirmLabel: 'Void invoice',
      tone: 'destructive',
    })
    if (ok) voidInvoice.mutate(invoice._id)
  }

  const onCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      toast.success('Payment link copied.')
    } catch {
      toast.error('Could not copy. The link is shown below.')
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/invoices', label: 'All invoices' }}
        eyebrow="Invoice"
        title={
          <span className="a-row gap-3">
            <span className="a-mono">{invoice.invoiceNumber}</span>
            <InvoiceStatusPill invoice={invoice} />
          </span>
        }
        actions={
          <>
            {editable ? (
              <AButtonLink to={`/invoices/${invoice._id}/edit`} icon={<Pencil />}>
                Edit
              </AButtonLink>
            ) : null}
            <AButton
              icon={<Download />}
              onClick={onDownloadPdf}
              disabled={!settingsQuery.data}
              loading={downloading}
            >
              {downloading ? 'Building…' : 'Download PDF'}
            </AButton>
            {shareable ? (
              <AButton icon={<Link2 />} onClick={onCopyLink}>
                Copy link
              </AButton>
            ) : null}
            {awaitingPayment ? (
              <AButton icon={<BellRing />} onClick={onRemind} loading={remind.isPending}>
                {remind.isPending ? 'Sending…' : 'Send reminder'}
              </AButton>
            ) : null}
            {invoice.status === 'draft' || awaitingPayment ? (
              <AButton
                variant={invoice.status === 'draft' ? 'primary' : 'secondary'}
                icon={<Send />}
                onClick={onSend}
                loading={send.isPending}
              >
                {send.isPending
                  ? 'Sending…'
                  : invoice.status === 'draft'
                    ? 'Send invoice'
                    : 'Resend'}
              </AButton>
            ) : null}
            {editable ? (
              <AButton
                variant="ghost"
                icon={<Ban />}
                onClick={onVoid}
                loading={voidInvoice.isPending}
              >
                {voidInvoice.isPending ? 'Voiding…' : 'Void'}
              </AButton>
            ) : null}
          </>
        }
      />

      <div className="a-grid a-grid--main">
        <div className="a-stack">
          <ACard title="Items" pad={false}>
            <div className="a-tablewrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th className="r">Qty</th>
                    <th className="r">Price</th>
                    <th className="r">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lines.map((l) => (
                    <tr key={l._id ?? l.description}>
                      <td>
                        <div className="a-cell-main">{l.description}</div>
                        {l.variantLabel ? <div className="a-cell-sub">{l.variantLabel}</div> : null}
                      </td>
                      <td className="r a-num">{l.qty}</td>
                      <td className="r">
                        <Money kobo={l.unitPrice} />
                      </td>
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
                  <Money kobo={invoice.totals.subtotal} />
                </dd>
                {invoice.totals.discount > 0 ? (
                  <>
                    <dt>Discount</dt>
                    <dd className="a-num">−{formatNaira(invoice.totals.discount)}</dd>
                  </>
                ) : null}
                {invoice.vatPercent != null && invoice.vatPercent > 0 ? (
                  <>
                    <dt>VAT ({invoice.vatPercent}%)</dt>
                    <dd>
                      <Money kobo={invoice.totals.vat} />
                    </dd>
                  </>
                ) : null}
                {invoice.totals.shipping > 0 ? (
                  <>
                    <dt>{invoice.shippingLabel}</dt>
                    <dd>
                      <Money kobo={invoice.totals.shipping} />
                    </dd>
                  </>
                ) : null}
                <dt className="a-dl__total">Grand total</dt>
                <dd className="a-dl__total">
                  <Money kobo={invoice.totals.total} />
                </dd>
              </dl>
            </div>
          </ACard>

          {invoice.notes ? (
            <ACard title="Notes">
              <p className="a-muted m-0 whitespace-pre-wrap">{invoice.notes}</p>
            </ACard>
          ) : null}

          {shareable ? (
            <ACard title="Payment link">
              <code className="a-mono block break-all">{publicUrl}</code>
            </ACard>
          ) : null}
        </div>

        <div className="a-stack">
          <ACard title="Billed to">
            <div className="a-cell-main">{invoice.customer.name}</div>
            <div className="a-cell-sub">{invoice.customer.email}</div>
            {invoice.customer.phone ? (
              <div className="a-cell-sub">{invoice.customer.phone}</div>
            ) : null}
            {invoice.customer.address ? (
              <div className="a-cell-sub mt-1">{invoice.customer.address}</div>
            ) : null}
          </ACard>

          <ACard title="Timeline">
            <dl className="a-dl">
              <dt>Created</dt>
              <dd>{formatDate(invoice.createdAt)}</dd>
              <dt>Sent</dt>
              <dd>{formatDate(invoice.sentAt)}</dd>
              <dt>Viewed</dt>
              <dd>{formatDate(invoice.viewedAt)}</dd>
              <dt>Due</dt>
              <dd>{formatDate(invoice.dueDate)}</dd>
              <dt>Paid</dt>
              <dd>{formatDate(invoice.paidAt)}</dd>
              {invoice.voidedAt ? (
                <>
                  <dt>Voided</dt>
                  <dd>{formatDate(invoice.voidedAt)}</dd>
                </>
              ) : null}
            </dl>
            {invoice.orderId ? (
              <Link to={`/orders/${invoice.orderId}`} className="a-link mt-4 inline-block">
                View the order created from this invoice
              </Link>
            ) : null}
            {invoice.stockReserved ? (
              <p className="a-faint mt-3 text-[12px]">Stock held for this invoice</p>
            ) : null}
          </ACard>
        </div>
      </div>
    </>
  )
}
