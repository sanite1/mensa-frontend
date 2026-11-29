// /products/new and /products/:slug/edit.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'

import { confirm } from '@/components/ui/confirm'
import { Label } from '@/components/ui/label'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form'
import { cn, koboToNaira, nairaToKobo } from '@/lib/utils'
import { prepareImageForUpload } from '@/lib/imageUpload'
import {
  useAdminProduct,
  useCreateProduct,
  useDeleteProduct,
  usePermanentlyDeleteProduct,
  useRemoveProductImage,
  useUpdateProduct,
  useUploadProductImage,
} from '@/lib/network/api/product.api'
import {
  AButton,
  AButtonLink,
  ACard,
  AInput as Input,
  PageHeader,
} from '@/modules/admin/components/ui'
import type {
  CreateProductInput,
  ProductAccordion,
  ProductAccordionInput,
  ProductCategory,
  // ProductImage,
  ProductTrustLine,
  ProductTrustLineInput,
  ProductVariant,
  ProductVariantInput,
  TrustIcon,
} from '@/lib/network/types/product.types'

// ── Zod schema ─────────────────────────────────────────────────────────

const accordionSchema = z.object({
  _id: z.string().optional(),
  heading: z
    .string()
    .min(1, 'Heading is required.')
    .max(80, 'Heading must be 80 characters or fewer.'),
  body: z.string().min(1, 'Body is required.').max(4000, 'Body must be 4000 characters or fewer.'),
})

const trustLineSchema = z.object({
  _id: z.string().optional(),
  icon: z.enum(['truck', 'shield', 'leaf', 'star', 'check', 'mail']),
  text: z
    .string()
    .min(1, 'Trust line text is required.')
    .max(200, 'Trust line must be 200 characters or fewer.'),
})

const TRUST_ICON_OPTIONS: { value: TrustIcon; label: string }[] = [
  { value: 'truck', label: 'Truck (shipping)' },
  { value: 'shield', label: 'Shield (guarantee)' },
  { value: 'leaf', label: 'Leaf (sustainability)' },
  { value: 'mail', label: 'Mail (digital / contact)' },
  { value: 'star', label: 'Star (quality)' },
  { value: 'check', label: 'Check (generic)' },
]

const variantSchema = z.object({
  _id: z.string().optional(),
  /** Option values keyed by option type name. Server computes the SKU from
   *  product slug + these values, so we don't ask for a SKU in the form. */
  options: z.record(z.string(), z.string()).default({}),
  stockCount: z.number().int().min(0, 'Stock cannot be negative.'),
  lowStockThreshold: z.number().int().min(0).default(5),
  b2cPriceOverrideNaira: z.number().min(0).nullable().default(null),
  b2bPriceOverrideNaira: z.number().min(0).nullable().default(null),
  isActive: z.boolean().default(true),
})

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.').max(160),
  slug: z
    .string()
    .min(1, 'Slug is required.')
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers, and dashes.'),
  category: z.enum(['pants', 'pads', 'bundles', 'education', 'advocacy']),
  subheading: z.string().max(220).default(''),
  shortDescription: z.string().max(280).default(''),
  description: z.string().default(''),
  basePriceB2CNaira: z.number().min(0, 'Price cannot be negative.'),
  basePriceB2BNaira: z.number().min(0, 'Price cannot be negative.'),
  salePriceNaira: z.number().min(0).nullable().default(null),
  badge: z.string().max(40).default(''),
  badgeTone: z.enum(['pink', 'coral', 'ink']).default('pink'),
  optionTypes: z.array(z.string().trim().min(1).max(40)).default([]),
  variants: z.array(variantSchema).min(1, 'Add at least one variant.'),
  accordions: z.array(accordionSchema).default([]),
  trustLines: z.array(trustLineSchema).default([]),
  isActive: z.boolean().default(true),
  isSoldOut: z.boolean().default(false),
  showSizeGuide: z.boolean().default(false),
})

type FormValues = z.infer<typeof formSchema>

// ── Defaults ───────────────────────────────────────────────────────────

const blankVariant = (): FormValues['variants'][number] => ({
  options: {},
  stockCount: 0,
  lowStockThreshold: 5,
  b2cPriceOverrideNaira: null,
  b2bPriceOverrideNaira: null,
  isActive: true,
})

const blankAccordion = (): FormValues['accordions'][number] => ({
  heading: '',
  body: '',
})

const blankTrustLine = (): FormValues['trustLines'][number] => ({
  icon: 'truck',
  text: '',
})

const defaultValues: FormValues = {
  name: '',
  slug: '',
  category: 'pants',
  subheading: '',
  shortDescription: '',
  description: '',
  basePriceB2CNaira: 0,
  basePriceB2BNaira: 0,
  salePriceNaira: null,
  badge: '',
  badgeTone: 'pink',
  optionTypes: [],
  variants: [],
  accordions: [],
  trustLines: [],
  isActive: true,
  isSoldOut: false,
  showSizeGuide: false,
}

// ── SKU helper ─────────────────────────────────────────────────────────

/** Mirror of mensa-backend/src/helpers/sku.ts so the form can show the same
 *  SKU the server will compute on save. */
function skuToken(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function previewSku(slug: string, optionTypes: string[], options: Record<string, string>): string {
  const slugPart = skuToken(slug || 'PRODUCT')
  if (optionTypes.length === 0) return slugPart
  const valueParts = optionTypes
    .map((t: string) => options[t])
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(skuToken)
  if (valueParts.length === 0) return slugPart
  return `${slugPart}-${valueParts.join('-')}`
}

// ── Slug helpers ───────────────────────────────────────────────────────

const slugify = (input: string): string =>
  input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120)

// ─── Page ────────────────────────────────────────

export function ProductFormPage() {
  const { slug: slugParam } = useParams<{ slug: string }>()
  const isEditMode = !!slugParam
  const navigate = useNavigate()

  const productQuery = useAdminProduct(slugParam)
  const createMutation = useCreateProduct()
  const updateMutation = useUpdateProduct()
  const deleteMutation = useDeleteProduct()
  const permanentDeleteMutation = usePermanentlyDeleteProduct()
  const uploadMutation = useUploadProductImage()

  // Pending image files for create mode. Held in local state with object URL
  // previews until the product exists and they can be uploaded to Cloudinary.
  const [pendingImages, setPendingImages] = useState<{ file: File; preview: string }[]>([])

  // Revoke object URLs on unmount to avoid memory leaks.
  useEffect(() => {
    return () => {
      pendingImages.forEach((p: { file: File; preview: string }) => URL.revokeObjectURL(p.preview))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addPendingImage = (file: File) => {
    setPendingImages((prev) => [...prev, { file, preview: URL.createObjectURL(file) }])
  }

  const removePendingImage = (index: number) => {
    setPendingImages((prev: { file: File; preview: string }[]) => {
      URL.revokeObjectURL(prev[index].preview)
      return prev.filter((_: { file: File; preview: string }, i: number) => i !== index)
    })
  }

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: 'onBlur',
  })

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'variants',
  })

  const accordionFields = useFieldArray({
    control: form.control,
    name: 'accordions',
  })

  const trustLineFields = useFieldArray({
    control: form.control,
    name: 'trustLines',
  })

  // Slug mirrors the name live and is never hand edited. Renaming changes the URL on save, backend redirects cover old links.
  const nameValue = form.watch('name')
  const slugValue = form.watch('slug')

  useEffect(() => {
    const generated = slugify(nameValue || '')
    if (generated !== slugValue) {
      form.setValue('slug', generated, { shouldValidate: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameValue])

  // Populate form when editing.
  const product = productQuery.data?.data?.product
  useEffect(() => {
    if (!product || !isEditMode) return
    form.reset({
      name: product.name,
      slug: product.slug,
      category: product.category,
      subheading: product.subheading,
      shortDescription: product.shortDescription,
      description: product.description,
      basePriceB2CNaira: koboToNaira(product.basePriceB2C),
      basePriceB2BNaira: koboToNaira(product.basePriceB2B),
      salePriceNaira: product.salePrice != null ? koboToNaira(product.salePrice) : null,
      badge: product.metadata?.badge ?? '',
      badgeTone: product.metadata?.badgeTone ?? 'pink',
      optionTypes: product.optionTypes ?? [],
      variants: (product.variants ?? []).map((v: ProductVariant) => ({
        _id: v._id,
        options: v.options ?? {},
        stockCount: v.stockCount,
        lowStockThreshold: v.lowStockThreshold,
        b2cPriceOverrideNaira: v.b2cPriceOverride != null ? koboToNaira(v.b2cPriceOverride) : null,
        b2bPriceOverrideNaira: v.b2bPriceOverride != null ? koboToNaira(v.b2bPriceOverride) : null,
        isActive: v.isActive,
      })),
      accordions: (product.accordions ?? []).map((a: ProductAccordion) => ({
        _id: a._id,
        heading: a.heading,
        body: a.body,
      })),
      trustLines: (product.trustLines ?? []).map((t: ProductTrustLine) => ({
        _id: t._id,
        icon: t.icon,
        text: t.text,
      })),
      isActive: product.isActive,
      isSoldOut: product.isSoldOut ?? false,
      showSizeGuide: product.showSizeGuide ?? false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, isEditMode])

  // ── Submit ──────────────────────────────────────────────────────────
  const onSubmit = (values: FormValues) => {
    const variants: ProductVariantInput[] = values.variants.map(
      (v: FormValues['variants'][number]) => {
        // Strip any option keys that aren't in the product's option types,
        // and trim values, so the payload matches what the backend expects.
        const cleanedOptions: Record<string, string> = {}
        for (const type of values.optionTypes) {
          const raw = v.options?.[type]
          if (typeof raw === 'string' && raw.trim()) cleanedOptions[type] = raw.trim()
        }
        return {
          options: cleanedOptions,
          stockCount: v.stockCount,
          lowStockThreshold: v.lowStockThreshold,
          b2cPriceOverride:
            v.b2cPriceOverrideNaira != null ? nairaToKobo(v.b2cPriceOverrideNaira) : null,
          b2bPriceOverride:
            v.b2bPriceOverrideNaira != null ? nairaToKobo(v.b2bPriceOverrideNaira) : null,
          isActive: v.isActive,
        }
      },
    )

    const accordions: ProductAccordionInput[] = values.accordions.map(
      (a: FormValues['accordions'][number]) => ({
        heading: a.heading.trim(),
        body: a.body.trim(),
      }),
    )

    const trustLines: ProductTrustLineInput[] = values.trustLines.map(
      (t: FormValues['trustLines'][number]) => ({
        icon: t.icon,
        text: t.text.trim(),
      }),
    )

    const payload: CreateProductInput = {
      slug: values.slug,
      name: values.name.trim(),
      subheading: values.subheading.trim(),
      shortDescription: values.shortDescription.trim(),
      description: values.description,
      category: values.category,
      basePriceB2C: nairaToKobo(values.basePriceB2CNaira),
      basePriceB2B: nairaToKobo(values.basePriceB2BNaira),
      salePrice: values.salePriceNaira != null ? nairaToKobo(values.salePriceNaira) : null,
      optionTypes: values.optionTypes,
      variants,
      accordions,
      trustLines,
      metadata: values.badge.trim()
        ? { badge: values.badge.trim(), badgeTone: values.badgeTone }
        : {},
      isActive: values.isActive,
      isSoldOut: values.isSoldOut,
      showSizeGuide: values.showSizeGuide,
    }

    if (isEditMode && slugParam) {
      updateMutation.mutate(
        { slug: slugParam, payload },
        {
          onSuccess: (res) => {
            // If the slug changed, route to the new edit URL.
            const newSlug = res.data?.product.slug
            if (newSlug && newSlug !== slugParam) {
              navigate(`/products/${newSlug}/edit`, { replace: true })
            }
          },
        },
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: async (res) => {
          const newSlug = res.data?.product.slug
          if (!newSlug) return

          // Upload create-mode images now that the product exists, sequentially so failures do not block the rest.
          if (pendingImages.length > 0) {
            for (const { file } of pendingImages) {
              try {
                await uploadMutation.mutateAsync({ slug: newSlug, file })
              } catch {
                // Per-image errors already toast via the hook. Continue with
                // the rest so a single bad file doesn't strand the others.
              }
            }
            // Clear local previews — the real images are now on the product.
            pendingImages.forEach((p: { file: File; preview: string }) =>
              URL.revokeObjectURL(p.preview),
            )
            setPendingImages([])
          }

          navigate(`/products/${newSlug}/edit`, { replace: true })
        },
      })
    }
  }

  const onDelete = async () => {
    if (!slugParam) return
    const ok = await confirm({
      title: `Archive "${product?.name ?? slugParam}"?`,
      description:
        'It will be hidden from the shop but kept in the catalogue. You can reactivate later.',
      confirmLabel: 'Archive',
      tone: 'destructive',
    })
    if (!ok) return
    deleteMutation.mutate(slugParam, {
      onSuccess: () => navigate('/products'),
    })
  }

  const onPermanentDelete = async () => {
    if (!slugParam) return
    const ok = await confirm({
      title: `Delete "${product?.name ?? slugParam}" forever?`,
      description:
        'This permanently removes the product and its images. It cannot be undone. Past orders keep their own copies and are not affected. If you just want it off the shop, use Archive instead.',
      confirmLabel: 'Delete forever',
      tone: 'destructive',
    })
    if (!ok) return
    permanentDeleteMutation.mutate(slugParam, {
      onSuccess: () => navigate('/products'),
    })
  }

  // ── Loading / not found ─────────────────────────────────────────────
  if (isEditMode && productQuery.isLoading) {
    return <p className="a-muted">Loading…</p>
  }
  if (isEditMode && (productQuery.isError || !product)) {
    return (
      <div>
        <p className="a-muted mb-4">Product not found.</p>
        <AButtonLink to="/products">Back to catalogue</AButtonLink>
      </div>
    )
  }

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  return (
    <>
      <PageHeader
        back={{ to: '/products', label: 'Catalogue' }}
        title={isEditMode ? (product?.name ?? 'Edit product') : 'New product'}
        lede={isEditMode ? <span className="a-mono">{product?.slug}</span> : undefined}
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="a-stack">
          {/* ── Basics ──────────────────────────────────────────────── */}
          <Section title="Basics" eyebrow="01">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Pack of 5" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="pack-of-5-pants"
                        {...field}
                        disabled
                        readOnly
                        aria-readonly
                        className="cursor-not-allowed"
                      />
                    </FormControl>
                    <FormDescription>
                      Generated from the name. Appears in the URL and cannot be edited by hand.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <FormControl>
                      <SelectInput
                        value={field.value}
                        onChange={(v) => field.onChange(v as ProductCategory)}
                        options={[
                          { value: 'pants', label: 'Period pants' },
                          { value: 'pads', label: 'Reusable pads' },
                          { value: 'bundles', label: 'Bundles' },
                          { value: 'education', label: 'Education' },
                          { value: 'advocacy', label: 'Fashion items · Period advocacy' },
                        ]}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Visibility</FormLabel>
                    <FormControl>
                      <SelectInput
                        value={field.value ? 'active' : 'archived'}
                        onChange={(v) => field.onChange(v === 'active')}
                        options={[
                          { value: 'active', label: 'Visible on storefront' },
                          { value: 'archived', label: 'Hidden from storefront' },
                        ]}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isSoldOut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stock state</FormLabel>
                    <FormControl>
                      <SelectInput
                        value={field.value ? 'sold_out' : 'available'}
                        onChange={(v) => field.onChange(v === 'sold_out')}
                        options={[
                          { value: 'available', label: 'Available to buy' },
                          {
                            value: 'sold_out',
                            label: 'Mark as sold out (inventory unchanged)',
                          },
                        ]}
                      />
                    </FormControl>
                    <FormDescription>
                      Forces a sold out treatment on the storefront without touching the variant
                      stock counts.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="showSizeGuide"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Size guide link</FormLabel>
                    <FormControl>
                      <SelectInput
                        value={field.value ? 'show' : 'hide'}
                        onChange={(v) => field.onChange(v === 'show')}
                        options={[
                          { value: 'hide', label: 'Do not show on this product' },
                          { value: 'show', label: 'Show size guide link on the PDP' },
                        ]}
                      />
                    </FormControl>
                    <FormDescription>
                      Adds a small Size guide link above the size picker that opens the pants size
                      chart. Turn on for pants and bundles; leave off for pads, books, etc.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Section>

          {/* ── Editorial copy ──────────────────────────────────────── */}
          <Section title="Editorial copy" eyebrow="02">
            <div className="flex flex-col gap-5">
              <FormField
                control={form.control}
                name="subheading"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subheading</FormLabel>
                    <FormControl>
                      <Input placeholder="A full cycle, sorted." {...field} />
                    </FormControl>
                    <FormDescription>One short line under the product name.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="shortDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Short description</FormLabel>
                    <FormControl>
                      <Input placeholder="Five pairs. Light to heavy days." {...field} />
                    </FormControl>
                    <FormDescription>Shown on cards and meta tags.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <TextArea
                        rows={6}
                        placeholder="Full product description shown on the PDP. Markdown is supported in later sprints."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Section>

          {/* ── Pricing ─────────────────────────────────────────────── */}
          <Section title="Pricing" eyebrow="03">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <FormField
                control={form.control}
                name="basePriceB2CNaira"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base B2C price (₦)</FormLabel>
                    <FormControl>
                      <NairaInput value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="basePriceB2BNaira"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base B2B price (₦)</FormLabel>
                    <FormControl>
                      <NairaInput value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormDescription>Wholesale rate for partnerships.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="salePriceNaira"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sale price (₦, optional)</FormLabel>
                    <FormControl>
                      <NairaInput value={field.value} onChange={field.onChange} allowEmpty />
                    </FormControl>
                    <FormDescription>Leave blank when not on sale.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Section>

          {/* ── Badge ───────────────────────────────────────────────── */}
          <Section title="Badge" eyebrow="04">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormField
                control={form.control}
                name="badge"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Badge label</FormLabel>
                    <FormControl>
                      <Input placeholder="Bestseller" {...field} />
                    </FormControl>
                    <FormDescription>Leave blank to hide the badge.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="badgeTone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Badge tone</FormLabel>
                    <FormControl>
                      <SelectInput
                        value={field.value}
                        onChange={(v) => field.onChange(v as 'pink' | 'coral' | 'ink')}
                        options={[
                          { value: 'pink', label: 'Pink' },
                          { value: 'coral', label: 'Coral' },
                          { value: 'ink', label: 'Ink' },
                        ]}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Section>

          {/* ── Variants ────────────────────────────────────────────── */}
          <VariantsSection form={form} fields={fields} append={append} remove={remove} />

          {/* ── Detail sections (accordions) ──────────────────────── */}
          <Section
            title="Detail sections"
            eyebrow="06"
            action={
              <AButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => accordionFields.append(blankAccordion())}
              >
                <Plus size={14} strokeWidth={2} />
                Add section
              </AButton>
            }
          >
            {accordionFields.fields.length === 0 ? (
              <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) py-8 px-6 text-center">
                <p className="a-muted text-[13px] mb-1">
                  No sections yet. Add things like "Product details", "Care instructions", or
                  "Shipping and returns".
                </p>
                <p className="a-muted text-[13px]">
                  They appear as collapsible accordions on the product page.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {accordionFields.fields.map((field, index) => (
                  <AccordionRow
                    key={field.id}
                    index={index}
                    onRemove={() => accordionFields.remove(index)}
                    form={form}
                  />
                ))}
              </div>
            )}
          </Section>

          {/* ── Trust lines ──────────────────────────────────────── */}
          <Section
            title="Trust lines"
            eyebrow="07"
            action={
              <AButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => trustLineFields.append(blankTrustLine())}
              >
                <Plus size={14} strokeWidth={2} />
                Add trust line
              </AButton>
            }
          >
            {trustLineFields.fields.length === 0 ? (
              <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) py-8 px-6 text-center">
                <p className="a-muted text-[13px] mb-1">
                  No trust lines yet. Add one liners with icons that go above the accordion block on
                  the PDP.
                </p>
                <p className="a-muted text-[13px]">
                  Common picks: shipping time, comfort guarantee, longevity.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {trustLineFields.fields.map((field, index) => (
                  <TrustLineRow
                    key={field.id}
                    index={index}
                    onRemove={() => trustLineFields.remove(index)}
                    form={form}
                  />
                ))}
              </div>
            )}
          </Section>

          {/* ── Images: edit mode uploads straight to Cloudinary, create mode holds Files locally until the product exists ── */}
          {isEditMode && product ? (
            <ImagesSection slug={product.slug} images={product.images ?? []} eyebrow="08" />
          ) : (
            <PendingImagesSection
              eyebrow="08"
              pending={pendingImages}
              onAdd={addPendingImage}
              onRemove={removePendingImage}
            />
          )}

          {/* ── Footer actions ──────────────────────────────────────── */}
          <div className="a-savebar">
            {isEditMode ? (
              <div className="flex items-center gap-2 flex-wrap">
                <AButton
                  variant="ghost"
                  onClick={onDelete}
                  icon={<Trash2 />}
                  loading={deleteMutation.isPending}
                  disabled={permanentDeleteMutation.isPending}
                >
                  {deleteMutation.isPending ? 'Archiving…' : 'Archive product'}
                </AButton>
                <AButton
                  variant="danger"
                  onClick={onPermanentDelete}
                  loading={permanentDeleteMutation.isPending}
                  disabled={deleteMutation.isPending}
                >
                  {permanentDeleteMutation.isPending ? 'Deleting…' : 'Delete forever'}
                </AButton>
              </div>
            ) : (
              <span />
            )}
            <div className="flex gap-3">
              <AButtonLink to="/products">Cancel</AButtonLink>
              <AButton type="submit" variant="primary" loading={isSubmitting}>
                {isSubmitting
                  ? isEditMode
                    ? 'Saving…'
                    : 'Creating…'
                  : isEditMode
                    ? 'Save changes'
                    : 'Create product'}
              </AButton>
            </div>
          </div>
        </form>
      </Form>
    </>
  )
}

// ─── Section wrapper ─────────────────────────────
function Section({
  title,
  eyebrow,
  action,
  children,
}: {
  title: string
  eyebrow: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <ACard
      title={
        <>
          <span className="a-faint a-num mr-2">{eyebrow}</span>
          {title}
        </>
      }
      actions={action}
    >
      {children}
    </ACard>
  )
}

// ─── Variants section ────────────────────────────
// Own component so form.watch on `optionTypes` does not rerun the whole page per keystroke.
// The empty state inlines a sizeless escape hatch (one variant, no option types) for products like books.
function VariantsSection({
  form,
  fields,
  append,
  remove,
}: {
  form: ReturnType<typeof useForm<FormValues>>
  fields: ReturnType<typeof useFieldArray<FormValues, 'variants'>>['fields']
  append: ReturnType<typeof useFieldArray<FormValues, 'variants'>>['append']
  remove: ReturnType<typeof useFieldArray<FormValues, 'variants'>>['remove']
}) {
  const optionTypes = form.watch('optionTypes') ?? []
  const hasOptionTypes = optionTypes.length > 0
  const hasVariants = fields.length > 0
  // Add variant only makes sense once option types exist or a first variant is present.
  const addVariantEnabled = hasOptionTypes || hasVariants

  return (
    <Section
      title="Variants"
      eyebrow="05"
      action={
        <AButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => append(blankVariant())}
          disabled={!addVariantEnabled}
          title={!addVariantEnabled ? 'Define an option type above first.' : undefined}
        >
          <Plus size={14} strokeWidth={2} />
          Add variant
        </AButton>
      }
    >
      <div className="flex flex-col gap-4">
        <OptionTypesField form={form} />

        {hasVariants ? (
          fields.map((field, index) => (
            <VariantRow key={field.id} index={index} onRemove={() => remove(index)} form={form} />
          ))
        ) : (
          <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) py-8 px-6 text-center">
            <p className="a-muted text-[13px] mb-2 font-medium">No variants yet.</p>
            {hasOptionTypes ? (
              <p className="a-muted text-[13px] mb-3">
                Click <strong className="text-ink">Add variant</strong> to create the first one.
                Each variant gets a field per option type ({optionTypes.join(', ')}).
              </p>
            ) : (
              <>
                <p className="a-muted text-[13px] mb-3">
                  Define option types above (Size, Color, etc.), then click{' '}
                  <strong className="text-ink">Add variant</strong>. Each variant gets one field per
                  option type.
                </p>
                <button
                  type="button"
                  onClick={() => append(blankVariant())}
                  className="text-[13px] text-ink underline underline-offset-2 hover:text-pink-deep"
                >
                  Or add a single variant for a no option product (books, sizeless).
                </button>
              </>
            )}
          </div>
        )}

        {form.formState.errors.variants?.root ? (
          <p className="text-[13px] text-(--a-red)">
            {form.formState.errors.variants.root.message}
          </p>
        ) : null}
      </div>
    </Section>
  )
}

// ─── Option types field — local string state, commits on blur ────
// Writing optionTypes per keystroke remounts variant option inputs (keyed by type name) and
// confuses RHF register/unregister, so the parsed array is only written to the form on blur.
function OptionTypesField({ form }: { form: ReturnType<typeof useForm<FormValues>> }) {
  const arrayValue = form.watch('optionTypes') ?? []
  // String key to detect external resets (e.g. when switching products).
  const externalString = arrayValue.join(', ')
  const [text, setText] = useState(externalString)

  useEffect(() => {
    setText(externalString)
  }, [externalString])

  const commit = () => {
    const parsed = text
      .split(',')
      .map((t: string) => t.trim())
      .filter(Boolean)
    form.setValue('optionTypes', parsed, { shouldDirty: true })
  }

  // Plain wrappers, the shadcn Form components throw without a FormField context and optionTypes has none.
  return (
    <div className="flex flex-col gap-2">
      <Label>Option types</Label>
      <Input
        placeholder="Size, Color"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
      />
      <p className="text-[12.5px] text-(--mute) leading-relaxed">
        Comma separated. Leave blank for single variant products. Each variant below gets one input
        per option type, and the SKU is computed from your slug plus the option values.
      </p>
    </div>
  )
}

// ─── Variant row ─────────────────────────────────
function VariantRow({
  index,
  onRemove,
  form,
}: {
  index: number
  onRemove: () => void
  form: ReturnType<typeof useForm<FormValues>>
}) {
  const optionTypes = form.watch('optionTypes') ?? []
  const slug = form.watch('slug') ?? ''
  const variantOptions = form.watch(`variants.${index}.options`) ?? {}
  const computedSku = previewSku(slug, optionTypes, variantOptions)

  return (
    <div className="rounded-(--a-r) border border-(--a-line) bg-(--a-sunken) p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="a-eyebrow">
          Variant {index + 1}
          <span className="ml-3 a-mono a-faint text-[10.5px] tracking-[0.06em] normal-case">
            SKU · {computedSku}
          </span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="a-faint hover:text-(--a-red)"
          aria-label="Remove variant"
        >
          <X size={16} strokeWidth={1.6} />
        </button>
      </div>

      {/* One input per option type, registered via nested paths. Plain wrappers since these dynamic names have no FormField context. */}
      {optionTypes.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          {optionTypes.map((type: string) => (
            <div key={type} className="flex flex-col gap-2">
              <Label>{type}</Label>
              <Input
                placeholder={type === 'Size' ? 'M' : type === 'Color' ? 'Black' : type}
                defaultValue={variantOptions[type] ?? ''}
                {...form.register(
                  // Zod allows dynamic `options` keys at runtime but Path<FormValues> cannot enumerate them. Cast.
                  `variants.${index}.options.${type}` as `variants.${number}.options.${string}`,
                )}
              />
            </div>
          ))}
        </div>
      ) : null}

      {/* Stock, price + status inputs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <FormField
          control={form.control}
          name={`variants.${index}.stockCount`}
          render={({ field }) => (
            <FormItem>
              <Label>Stock</Label>
              <FormControl>
                <NumberInput value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`variants.${index}.lowStockThreshold`}
          render={({ field }) => (
            <FormItem>
              <Label>Low alert</Label>
              <FormControl>
                <NumberInput value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`variants.${index}.b2cPriceOverrideNaira`}
          render={({ field }) => (
            <FormItem>
              <Label>Price (₦)</Label>
              <FormControl>
                <NullableNumberInput
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={String(form.watch('basePriceB2CNaira') || '')}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`variants.${index}.b2bPriceOverrideNaira`}
          render={({ field }) => (
            <FormItem>
              <Label>B2B price (₦)</Label>
              <FormControl>
                <NullableNumberInput
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={String(form.watch('basePriceB2BNaira') || '')}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`variants.${index}.isActive`}
          render={({ field }) => (
            <FormItem>
              <Label>Active</Label>
              <FormControl>
                <SelectInput
                  value={field.value ? 'yes' : 'no'}
                  onChange={(v) => field.onChange(v === 'yes')}
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'no', label: 'No' },
                  ]}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <p className="m-0 mt-2 a-muted text-[13px]">
        Leave a price blank to inherit the product base price.
      </p>
    </div>
  )
}

// ─── Accordion row (Product details / Care instructions / etc.) ────
function AccordionRow({
  index,
  onRemove,
  form,
}: {
  index: number
  onRemove: () => void
  form: ReturnType<typeof useForm<FormValues>>
}) {
  const placeholderHeading =
    index === 0
      ? 'Product details'
      : index === 1
        ? 'Care instructions'
        : index === 2
          ? 'Shipping and returns'
          : 'Section heading'

  const placeholderBody =
    index === 0
      ? 'Fabric, materials, dimensions, what makes this product special.'
      : index === 1
        ? 'How to wash, dry, and care for this product so it lasts.'
        : index === 2
          ? 'Where it ships from, how long it takes, return policy.'
          : 'Section content, shown when the user expands the accordion.'

  return (
    <div className="rounded-(--a-r) border border-(--a-line) bg-(--a-sunken) p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="a-eyebrow">Section {index + 1}</div>
        <button
          type="button"
          onClick={onRemove}
          className="a-faint hover:text-(--a-red)"
          aria-label="Remove section"
        >
          <X size={16} strokeWidth={1.6} />
        </button>
      </div>
      <div className="flex flex-col gap-3">
        <FormField
          control={form.control}
          name={`accordions.${index}.heading`}
          render={({ field }) => (
            <FormItem>
              <Label>Heading</Label>
              <FormControl>
                <Input placeholder={placeholderHeading} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`accordions.${index}.body`}
          render={({ field }) => (
            <FormItem>
              <Label>Body</Label>
              <FormControl>
                <TextArea rows={4} placeholder={placeholderBody} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  )
}

// ─── Images section ──────────────────────────────
type ImgItem = { _id: string; url: string; alt: string; order: number }

function ImagesSection({
  slug,
  images,
  eyebrow = '06',
}: {
  slug: string
  images: ImgItem[]
  eyebrow?: string
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const uploadMutation = useUploadProductImage()
  const removeMutation = useRemoveProductImage()

  const sortedImages = useMemo(
    () => [...images].sort((a: ImgItem, b: ImgItem) => a.order - b.order),
    [images],
  )

  const onPick = () => fileRef.current?.click()

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Reset input so the same file can be uploaded again if needed.
    e.target.value = ''
    if (!file) return
    try {
      const prepared = await prepareImageForUpload(file)
      uploadMutation.mutate({ slug, file: prepared })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not prepare that image.')
    }
  }

  return (
    <Section
      title="Images"
      eyebrow={eyebrow}
      action={
        <AButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={onPick}
          icon={<Upload />}
          loading={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? 'Uploading…' : 'Upload image'}
        </AButton>
      }
    >
      <input ref={fileRef} type="file" accept="image/*" onChange={onChange} className="hidden" />
      {sortedImages.length === 0 ? (
        <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) py-10 text-center">
          <p className="a-muted text-[13px] mb-3">No images yet.</p>
          <AButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onPick}
            icon={<Upload />}
            loading={uploadMutation.isPending}
          >
            {uploadMutation.isPending ? 'Uploading…' : 'Upload the first image'}
          </AButton>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {sortedImages.map((img: ImgItem, i: number) => (
            <div key={img._id} className="relative group">
              <div
                className={cn(
                  'aspect-4/5 overflow-hidden rounded-(--a-r) bg-(--a-sunken)',
                  i === 0 ? 'ring-2 ring-(--pink)' : '',
                )}
              >
                <img
                  src={img.url}
                  alt={img.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              {i === 0 ? (
                <span className="absolute top-2 left-2 rounded-full bg-(--pink) px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-(--ink)">
                  Hero
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => removeMutation.mutate({ slug, imageId: img._id })}
                disabled={removeMutation.isPending}
                className="absolute top-2 right-2 a-iconbtn bg-white shadow-(--a-shadow)"
                aria-label="Remove image"
              >
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

// ─── Trust line row ──────────────────────────────
function TrustLineRow({
  index,
  onRemove,
  form,
}: {
  index: number
  onRemove: () => void
  form: ReturnType<typeof useForm<FormValues>>
}) {
  return (
    <div className="rounded-(--a-r) border border-(--a-line) bg-(--a-sunken) p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="a-eyebrow">Trust line {index + 1}</div>
        <button
          type="button"
          onClick={onRemove}
          className="a-faint hover:text-(--a-red)"
          aria-label="Remove trust line"
        >
          <X size={16} strokeWidth={1.6} />
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-3">
        <FormField
          control={form.control}
          name={`trustLines.${index}.icon`}
          render={({ field }) => (
            <FormItem>
              <Label>Icon</Label>
              <FormControl>
                <SelectInput
                  value={field.value}
                  onChange={(v) => field.onChange(v as TrustIcon)}
                  options={TRUST_ICON_OPTIONS}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`trustLines.${index}.text`}
          render={({ field }) => (
            <FormItem>
              <Label>Text</Label>
              <FormControl>
                <Input placeholder="Ships nationwide in 2 to 5 days." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  )
}

// ─── Pending images section (create mode) ────────
// The upload endpoint needs a product slug, so during create files sit in local state
// with object URL previews and upload in onSubmit's success callback.
function PendingImagesSection({
  eyebrow,
  pending,
  onAdd,
  onRemove,
}: {
  eyebrow: string
  pending: { file: File; preview: string }[]
  onAdd: (file: File) => void
  onRemove: (index: number) => void
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const onPick = () => fileRef.current?.click()

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    const picked = Array.from(files)
    e.target.value = ''
    for (const file of picked) {
      try {
        onAdd(await prepareImageForUpload(file))
      } catch (err) {
        toast.error(
          `Skipped "${file.name}". ${err instanceof Error ? err.message : 'Could not prepare that image.'}`,
        )
      }
    }
  }

  return (
    <Section
      title="Images"
      eyebrow={eyebrow}
      action={
        <AButton type="button" variant="secondary" size="sm" onClick={onPick}>
          <Upload size={14} strokeWidth={1.6} />
          Add images
        </AButton>
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        onChange={onChange}
        className="hidden"
      />
      {pending.length === 0 ? (
        <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) py-10 text-center">
          <p className="a-muted text-[13px] mb-3">
            No images yet. They will upload after you create the product.
          </p>
          <AButton type="button" variant="secondary" size="sm" onClick={onPick}>
            <Upload size={14} strokeWidth={1.6} />
            Add images
          </AButton>
        </div>
      ) : (
        <>
          <p className="a-muted text-[13px] mb-4">
            {pending.length} image{pending.length === 1 ? '' : 's'} queued. They will upload after
            you submit the form.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {pending.map((p: { file: File; preview: string }, i: number) => (
              <div key={p.preview} className="relative group">
                <div
                  className={cn(
                    'aspect-4/5 overflow-hidden rounded-(--a-r) bg-(--a-sunken)',
                    i === 0 ? 'ring-2 ring-(--pink)' : '',
                  )}
                >
                  <img
                    src={p.preview}
                    alt={p.file.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                {i === 0 ? (
                  <span className="absolute top-2 left-2 rounded-full bg-(--pink) px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-(--ink)">
                    Hero
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onRemove(i)}
                  className="absolute top-2 right-2 a-iconbtn bg-white shadow-(--a-shadow)"
                  aria-label="Remove image"
                >
                  <X size={14} strokeWidth={1.6} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </Section>
  )
}

// ─── Small form inputs ───────────────────────────

function NairaInput({
  value,
  onChange,
  allowEmpty = false,
}: {
  value: number | null
  onChange: (v: number | null) => void
  allowEmpty?: boolean
}) {
  const display = value == null ? '' : String(value)
  return (
    <span className="a-input a-input--affix">
      <span className="a-input__prefix">₦</span>
      <input
        type="number"
        inputMode="numeric"
        step="any"
        min={0}
        value={display}
        onChange={(e) => {
          const raw = e.target.value
          if (raw === '') {
            onChange(allowEmpty ? null : 0)
            return
          }
          const n = Number(raw)
          onChange(Number.isFinite(n) ? n : 0)
        }}
      />
    </span>
  )
}

// Empty input means null, the variant inherits the product base price.
function NullableNumberInput({
  value,
  onChange,
  placeholder,
}: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => {
        if (e.target.value === '') {
          onChange(null)
          return
        }
        const n = Number(e.target.value)
        onChange(Number.isFinite(n) ? n : null)
      }}
      className="a-input"
    />
  )
}

function NumberInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => {
        const n = Number(e.target.value)
        onChange(Number.isFinite(n) ? n : 0)
      }}
      className="a-input"
    />
  )
}

function SelectInput({
  value,
  onChange,
  options,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="a-input a-select">
      {options.map((o: { value: string; label: string }) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function TextArea({
  rows = 4,
  placeholder,
  value,
  onChange,
  ...props
}: {
  rows?: number
  placeholder?: string
  value?: string
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
} & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      className="a-input a-textarea"
      {...props}
    />
  )
}
