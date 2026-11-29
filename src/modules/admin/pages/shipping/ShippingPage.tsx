// /shipping (admin) — delivery options and the free delivery threshold.
// The admin owns the whole list: names, prices, ETAs and state coverage.
// Saved atomically as one settings document.

import { useEffect, useState } from 'react'
import { Plus, Trash2, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'

import {
  AButton,
  ACard,
  AInput,
  IconButton,
  Notice,
  PageHeader,
  Skeleton,
  Tabs,
  Toggle,
} from '@/modules/admin/components/ui'
import { confirm } from '@/components/ui/confirm'
import {
  useShippingSettings,
  useUpdateShippingSettings,
  type ShippingOption,
} from '@/lib/network/api/shipping.api'
import { NG_STATES } from '@/data/nigerian-states'
import { cn } from '@/lib/utils'

interface Draft {
  freeDeliveryEnabled: boolean
  freeDeliveryNaira: string
  options: ShippingOption[]
}

function newOption(sortOrder: number): ShippingOption {
  return {
    id: '',
    name: '',
    feeKobo: 0,
    etaMinDays: 2,
    etaMaxDays: 5,
    coverage: 'all',
    states: [],
    enabled: true,
    sortOrder,
  }
}

export function ShippingPage() {
  const query = useShippingSettings()
  const save = useUpdateShippingSettings()
  const settings = query.data?.data

  const [draft, setDraft] = useState<Draft | null>(null)

  // Seed the draft once the settings arrive; a manual Reset re seeds it.
  useEffect(() => {
    if (settings && draft === null) {
      setDraft({
        freeDeliveryEnabled:
          settings.freeDeliveryThresholdKobo != null && settings.freeDeliveryThresholdKobo > 0,
        freeDeliveryNaira: settings.freeDeliveryThresholdKobo
          ? String(settings.freeDeliveryThresholdKobo / 100)
          : '',
        options: settings.options.map((o) => ({ ...o })),
      })
    }
  }, [settings, draft])

  const patchOption = (index: number, patch: Partial<ShippingOption>) => {
    setDraft((d) => {
      if (!d) return d
      const options = d.options.map((o, i) => (i === index ? { ...o, ...patch } : o))
      return { ...d, options }
    })
  }

  const move = (index: number, dir: -1 | 1) => {
    setDraft((d) => {
      if (!d) return d
      const target = index + dir
      if (target < 0 || target >= d.options.length) return d
      const options = [...d.options]
      ;[options[index], options[target]] = [options[target], options[index]]
      return { ...d, options }
    })
  }

  const remove = async (index: number) => {
    if (!draft) return
    const opt = draft.options[index]
    const ok = await confirm({
      title: `Remove "${opt.name || 'this option'}"?`,
      description: 'Customers will no longer see it at checkout once you save.',
      confirmLabel: 'Remove',
      tone: 'destructive',
    })
    if (!ok) return
    setDraft((d) => (d ? { ...d, options: d.options.filter((_, i) => i !== index) } : d))
  }

  const onSave = () => {
    if (!draft) return

    for (const o of draft.options) {
      if (o.name.trim().length < 2) {
        toast.error('Every delivery option needs a name.')
        return
      }
      if (o.etaMaxDays < o.etaMinDays) {
        toast.error(`"${o.name}": the latest delivery day cannot be before the earliest.`)
        return
      }
      if (o.coverage === 'states' && o.states.length === 0) {
        toast.error(`"${o.name}": pick at least one state, or switch it to all states.`)
        return
      }
    }
    if (!draft.options.some((o) => o.enabled)) {
      toast.error('At least one delivery option must be enabled.')
      return
    }

    const thresholdNaira = Number(draft.freeDeliveryNaira)
    const freeDeliveryThresholdKobo =
      draft.freeDeliveryEnabled && thresholdNaira > 0 ? Math.round(thresholdNaira * 100) : null
    if (draft.freeDeliveryEnabled && freeDeliveryThresholdKobo == null) {
      toast.error('Enter the order amount that qualifies for free delivery.')
      return
    }

    save.mutate(
      {
        freeDeliveryThresholdKobo,
        options: draft.options.map((o, i) => ({ ...o, name: o.name.trim(), sortOrder: i })),
      },
      { onSuccess: () => setDraft(null) },
    )
  }

  // States no enabled option covers, so gaps are always visible.
  const uncovered = (() => {
    if (!draft) return []
    const enabled = draft.options.filter((o) => o.enabled)
    if (enabled.some((o) => o.coverage === 'all')) return []
    const covered = new Set(enabled.flatMap((o) => o.states))
    return NG_STATES.filter((s) => !covered.has(s))
  })()

  return (
    <>
      <PageHeader
        eyebrow="Store"
        title="Shipping"
        lede="The delivery options customers see at checkout. Each option has its own price, delivery window and state coverage."
        actions={
          <>
            <AButton
              icon={<RotateCcw />}
              onClick={() => setDraft(null)}
              disabled={!draft || save.isPending}
            >
              Reset
            </AButton>
            <AButton variant="primary" onClick={onSave} disabled={!draft} loading={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save changes'}
            </AButton>
          </>
        }
      />

      {query.isLoading || !draft ? (
        <Skeleton h={280} />
      ) : (
        <div className="a-stack">
          {settings?.isDefault ? (
            <Notice>These are the built in defaults. Save once to take ownership of them.</Notice>
          ) : null}

          {uncovered.length > 0 ? (
            <Notice tone="warn">
              <span className="font-semibold">
                {uncovered.length} state{uncovered.length === 1 ? ' has' : 's have'} no delivery
                option:
              </span>{' '}
              {uncovered.join(', ')}. Customers there cannot check out.
            </Notice>
          ) : null}

          {/* Free delivery threshold */}
          <ACard title="Free delivery">
            <Toggle
              checked={draft.freeDeliveryEnabled}
              onChange={(v) => setDraft((d) => (d ? { ...d, freeDeliveryEnabled: v } : d))}
              label="Deliver free when the order subtotal reaches a minimum"
            />
            {draft.freeDeliveryEnabled ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <NairaInput
                  value={draft.freeDeliveryNaira}
                  onChange={(v) => setDraft((d) => (d ? { ...d, freeDeliveryNaira: v } : d))}
                  placeholder="50000"
                />
                <span className="a-muted text-[13px]">
                  Orders at or above this amount ship free on every option.
                </span>
              </div>
            ) : null}
          </ACard>

          {draft.options.map((opt, index) => (
            <OptionCard
              key={opt.id || `new-${index}`}
              option={opt}
              index={index}
              count={draft.options.length}
              onPatch={(patch) => patchOption(index, patch)}
              onMove={(dir) => move(index, dir)}
              onRemove={() => remove(index)}
            />
          ))}

          <div>
            <AButton
              icon={<Plus />}
              onClick={() =>
                setDraft((d) =>
                  d ? { ...d, options: [...d.options, newOption(d.options.length)] } : d,
                )
              }
            >
              Add delivery option
            </AButton>
          </div>
        </div>
      )}
    </>
  )
}

// ─── Option card ─────────────────────────────────────────────────

function OptionCard({
  option,
  index,
  count,
  onPatch,
  onMove,
  onRemove,
}: {
  option: ShippingOption
  index: number
  count: number
  onPatch: (patch: Partial<ShippingOption>) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
}) {
  return (
    <div className={cn('a-card', !option.enabled && 'opacity-60')}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <Toggle
          checked={option.enabled}
          onChange={(v) => onPatch({ enabled: v })}
          label={option.enabled ? 'Enabled' : 'Disabled'}
        />
        <div className="inline-flex items-center gap-1">
          <IconButton label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp />
          </IconButton>
          <IconButton label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            <ArrowDown />
          </IconButton>
          <IconButton label="Remove option" onClick={onRemove}>
            <Trash2 />
          </IconButton>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Name shown at checkout" className="lg:col-span-2">
          <input
            type="text"
            value={option.name}
            onChange={(e) => onPatch({ name: e.target.value })}
            placeholder="Nationwide delivery"
            className="a-input"
          />
        </Field>
        <Field label="Price (₦)">
          <NairaInput
            value={option.feeKobo === 0 ? '0' : String(option.feeKobo / 100)}
            onChange={(v) => onPatch({ feeKobo: Math.max(0, Math.round(Number(v || 0) * 100)) })}
            placeholder="2500"
          />
        </Field>
        <Field label="Delivery window (days)">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={60}
              value={option.etaMinDays}
              onChange={(e) => onPatch({ etaMinDays: clampInt(e.target.value, 0, 60) })}
              aria-label="Earliest day"
              className="a-input"
            />
            <span className="a-muted shrink-0 text-[13px]">to</span>
            <input
              type="number"
              min={0}
              max={90}
              value={option.etaMaxDays}
              onChange={(e) => onPatch({ etaMaxDays: clampInt(e.target.value, 0, 90) })}
              aria-label="Latest day"
              className="a-input"
            />
          </div>
        </Field>
      </div>

      {/* Coverage */}
      <div className="mt-5">
        <div className="a-eyebrow">Coverage</div>
        <Tabs<'all' | 'states'>
          value={option.coverage}
          onChange={(v) => onPatch({ coverage: v })}
          tabs={[
            { value: 'all', label: 'All states' },
            { value: 'states', label: 'Selected states' },
          ]}
        />

        {option.coverage === 'states' ? (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-2">
            {NG_STATES.map((state) => {
              const checked = option.states.includes(state)
              return (
                <label
                  key={state}
                  className="flex cursor-pointer select-none items-center gap-2 text-[13px]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onPatch({
                        states: e.target.checked
                          ? [...option.states, state]
                          : option.states.filter((s) => s !== state),
                      })
                    }
                    className="h-3.5 w-3.5 accent-(--pink)"
                  />
                  {state}
                </label>
              )
            })}
          </div>
        ) : null}
      </div>
    </div>
  )
}

// ─── Small building blocks ───────────────────────────────────────

function Field({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('a-field', className)}>
      <label>{label}</label>
      {children}
    </div>
  )
}

function NairaInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <AInput
      prefix="₦"
      type="number"
      min={0}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full max-w-45"
    />
  )
}

function clampInt(raw: string, min: number, max: number): number {
  const n = Math.round(Number(raw))
  if (Number.isNaN(n)) return min
  return Math.min(max, Math.max(min, n))
}
