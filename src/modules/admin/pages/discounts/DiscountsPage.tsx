// /discounts (admin) — single-page CRUD.

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, MoreVertical, Pencil, Plus, Tag, Trash2 } from 'lucide-react'

import { confirm } from '@/components/ui/confirm'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'

import {
  useAdminDiscounts,
  useCreateDiscount,
  useDeleteDiscount,
  useUpdateDiscount,
} from '@/lib/network/api/discount.api'
import type {
  CreateDiscountInput,
  Discount,
  DiscountType,
} from '@/lib/network/types/discount.types'
import { formatNaira, koboToNaira, nairaToKobo } from '@/lib/utils'
import {
  AButton,
  ACard,
  AInput as Input,
  Badge,
  Empty,
  ErrorNote,
  PageHeader,
  TableSkeleton,
} from '@/modules/admin/components/ui'

// ── Form schema ──────────────────────────────────────────────────
// `value` meaning depends on `type`: percent is 1 to 100, fixed is whole naira converted to kobo before submit.

const formSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'At least 2 characters.')
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, dash, underscore only.'),
    type: z.enum(['percent', 'fixed']),
    value: z.number().min(1, 'Must be at least 1.'),
    expiresAt: z.string().optional().or(z.literal('')),
    maxUses: z.number().int().min(1).nullable().optional(),
    isActive: z.boolean().default(true),
    description: z.string().max(200).default(''),
  })
  .refine((data) => data.type !== 'percent' || data.value <= 100, {
    message: 'Percent discounts cap at 100.',
    path: ['value'],
  })

type FormValues = z.infer<typeof formSchema>

// Preset caps for the Max uses select, `null` (sentinel '') means unlimited.
const MAX_USES_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Unlimited', value: null },
  { label: '1 (single use)', value: 1 },
  { label: '10', value: 10 },
  { label: '25', value: 25 },
  { label: '50', value: 50 },
  { label: '100', value: 100 },
  { label: '250', value: 250 },
  { label: '500', value: 500 },
  { label: '1,000', value: 1000 },
]

const blank: FormValues = {
  code: '',
  type: 'percent',
  value: 10,
  expiresAt: '',
  maxUses: null,
  isActive: true,
  description: '',
}

export function DiscountsPage() {
  const query = useAdminDiscounts({ pageSize: 100 })
  const items: Discount[] = query.data?.data?.items ?? []

  const [editing, setEditing] = useState<Discount | 'new' | null>(null)

  return (
    <>
      <PageHeader
        eyebrow="Promotions"
        title="Discount codes"
        lede="Percentage or fixed-amount codes. Cap usage with an expiry date or a total-uses limit."
        actions={
          <AButton variant="primary" icon={<Plus />} onClick={() => setEditing('new')}>
            New code
          </AButton>
        }
      />
      <ErrorNote
        message={
          query.isError ? 'We could not load the discount codes. Refresh and try again.' : undefined
        }
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : query.isError ? null : items.length === 0 ? (
          <Empty
            icon={<Tag />}
            title="No discount codes yet."
            action={
              <AButton variant="primary" icon={<Plus />} onClick={() => setEditing('new')}>
                Create the first code
              </AButton>
            }
          />
        ) : (
          <DiscountsTable items={items} onEdit={(d) => setEditing(d)} />
        )}
      </ACard>

      {/* Edit / create panel */}
      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="a-root w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="text-[22px] font-semibold tracking-tight">
              {editing === 'new' ? 'New discount' : editing ? `Edit ${editing.code}` : ''}
            </SheetTitle>
          </SheetHeader>
          {editing ? (
            <DiscountForm
              key={editing === 'new' ? 'new' : editing._id}
              initial={editing === 'new' ? null : editing}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  )
}

// ─── Table ───────────────────────────────────────
function DiscountsTable({ items, onEdit }: { items: Discount[]; onEdit: (d: Discount) => void }) {
  return (
    <div className="a-tablewrap">
      <table className="a-table min-w-180">
        <thead>
          <tr>
            <th>Code</th>
            <th>Type</th>
            <th className="r">Value</th>
            <th className="r">Uses</th>
            <th>Expires</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <Row key={d._id} d={d} onEdit={() => onEdit(d)} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Row({ d, onEdit }: { d: Discount; onEdit: () => void }) {
  const update = useUpdateDiscount()
  const del = useDeleteDiscount()
  const expires = d.expiresAt
    ? new Date(d.expiresAt).toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'No expiry'

  return (
    <tr className="is-link" onClick={onEdit}>
      <td>
        <div className="a-cell-main a-mono">{d.code}</div>
        {d.description ? <div className="a-cell-sub">{d.description}</div> : null}
      </td>
      <td className="a-muted capitalize">{d.type}</td>
      <td className="r a-cell-main a-num">
        {d.type === 'percent' ? `${d.value}%` : formatNaira(d.value)}
      </td>
      <td className="r a-num">
        {d.usedCount}
        {d.maxUses != null ? ` / ${d.maxUses}` : ''}
      </td>
      <td className="a-muted nowrap">{expires}</td>
      <td>
        <Badge tone={d.isActive ? 'green' : 'grey'}>{d.isActive ? 'Active' : 'Paused'}</Badge>
      </td>
      <td className="r" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Open discount actions" className="a-iconbtn">
              <MoreVertical />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-50">
            <DropdownMenuItem onSelect={() => onEdit()} className="text-[13px]">
              <Pencil size={14} strokeWidth={1.6} /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                update.mutate({ id: d._id, payload: { isActive: !d.isActive } })
              }}
              className="text-[13px]"
            >
              {d.isActive ? (
                <>
                  <EyeOff size={14} strokeWidth={1.6} /> Pause code
                </>
              ) : (
                <>
                  <Eye size={14} strokeWidth={1.6} /> Activate code
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={async () => {
                const ok = await confirm({
                  title: `Delete ${d.code}?`,
                  description:
                    'This cannot be undone. Existing orders that used it are unaffected.',
                  confirmLabel: 'Delete',
                  tone: 'destructive',
                })
                if (ok) del.mutate(d._id)
              }}
              className="text-[13px] text-(--err)"
            >
              <Trash2 size={14} strokeWidth={1.6} /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  )
}

// ─── Form ────────────────────────────────────────
function DiscountForm({ initial, onDone }: { initial: Discount | null; onDone: () => void }) {
  const isEdit = !!initial
  const create = useCreateDiscount()
  const update = useUpdateDiscount()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initial
      ? {
          code: initial.code,
          type: initial.type,
          // For fixed, show value as naira in the input — easier on the eye.
          value: initial.type === 'fixed' ? koboToNaira(initial.value) : initial.value,
          expiresAt: initial.expiresAt
            ? initial.expiresAt.slice(0, 10) // yyyy-mm-dd
            : '',
          maxUses: initial.maxUses,
          isActive: initial.isActive,
          description: initial.description,
        }
      : blank,
  })

  // Re-derive value when type flips so admin gets a sane default.
  const watchedType = form.watch('type')
  useEffect(() => {
    if (!isEdit) {
      form.setValue('value', watchedType === 'percent' ? 10 : 1000)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedType])

  const onSubmit = (values: FormValues) => {
    const payload: CreateDiscountInput = {
      code: values.code.trim(),
      type: values.type,
      value: values.type === 'fixed' ? nairaToKobo(values.value) : values.value,
      expiresAt: values.expiresAt ? values.expiresAt : null,
      maxUses: values.maxUses ?? null,
      isActive: values.isActive,
      description: values.description?.trim() ?? '',
    }
    if (isEdit && initial) {
      update.mutate({ id: initial._id, payload }, { onSuccess: () => onDone() })
    } else {
      create.mutate(payload, { onSuccess: () => onDone() })
    }
  }

  const busy = create.isPending || update.isPending

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-5">
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Code</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="SWITCH10"
                  onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="a-mono"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>Type</FormLabel>
                <FormControl>
                  <select
                    {...field}
                    className="a-input a-select"
                    onChange={(e) => field.onChange(e.target.value as DiscountType)}
                  >
                    <option value="percent">Percent</option>
                    <option value="fixed">Fixed (naira)</option>
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="value"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>
                  {form.watch('type') === 'percent' ? 'Percent off' : 'Naira off'}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={form.watch('type') === 'percent' ? 100 : undefined}
                    {...field}
                    value={field.value ?? ''}
                    onChange={(e) =>
                      field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="expiresAt"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>Expires</FormLabel>
                <FormControl>
                  <Input type="date" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="maxUses"
            render={({ field }) => {
              // Surface an off-preset cap as an extra option so editing does not silently change it.
              const current = field.value ?? null
              const hasCurrent = MAX_USES_OPTIONS.some((o) => o.value === current)
              const options = hasCurrent
                ? MAX_USES_OPTIONS
                : [
                    ...MAX_USES_OPTIONS,
                    { label: `${current?.toLocaleString()} (current)`, value: current },
                  ]
              return (
                <FormItem className="space-y-2">
                  <FormLabel>Max uses</FormLabel>
                  <FormControl>
                    <select
                      className="a-input a-select"
                      value={current === null ? '' : String(current)}
                      onChange={(e) =>
                        field.onChange(e.target.value === '' ? null : Number(e.target.value))
                      }
                    >
                      {options.map((o) => (
                        <option
                          key={o.value ?? 'unlimited'}
                          value={o.value === null ? '' : String(o.value)}
                        >
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )
            }}
          />
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Description (internal only)</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Launch promo · April 2026" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Status</FormLabel>
              <FormControl>
                <select
                  className="a-input a-select"
                  value={field.value ? 'active' : 'paused'}
                  onChange={(e) => field.onChange(e.target.value === 'active')}
                >
                  <option value="active">Active (usable at checkout)</option>
                  <option value="paused">Paused (hidden)</option>
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center gap-3 mt-2">
          <AButton type="submit" variant="primary" loading={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create code'}
          </AButton>
          <AButton disabled={busy} onClick={onDone}>
            Cancel
          </AButton>
        </div>
      </form>
    </Form>
  )
}
