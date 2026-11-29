// /content/new + /content/:id/edit (admin).

import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { prepareImageForUpload } from '@/lib/imageUpload'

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
import {
  useAdminContentPost,
  useCreateContentPost,
  useDeleteContentPost,
  useUpdateContentPost,
  useUploadContentImage,
  type CreateContentPostInput,
} from '@/lib/network/api/content.api'
import {
  AButton,
  AButtonLink,
  ACard,
  AInput as Input,
  ErrorNote,
  PageHeader,
  Skeleton,
} from '@/modules/admin/components/ui'

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.').max(200),
  slug: z
    .string()
    .min(1, 'Slug is required.')
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers, and dashes.'),
  kind: z.enum(['journal', 'education']),
  category: z.enum(['classroom', 'product', 'community', 'policy', 'care']),
  eyebrow: z.string().max(80).default(''),
  excerpt: z.string().max(400).default(''),
  body: z.string().default(''),
  authorName: z.string().min(1, 'Author name is required.').max(120),
  authorBio: z.string().max(400).default(''),
  readMinutes: z.number().int().min(1).max(120).default(5),
  status: z.enum(['draft', 'published']).default('draft'),
  coverImageUrl: z.string().url().or(z.literal('')).default(''),
  coverImagePublicId: z.string().default(''),
  coverImageAlt: z.string().max(160).default(''),
})
type FormValues = z.infer<typeof formSchema>

const defaultValues: FormValues = {
  title: '',
  slug: '',
  kind: 'journal',
  category: 'classroom',
  eyebrow: '',
  excerpt: '',
  body: '',
  authorName: '',
  authorBio: '',
  readMinutes: 5,
  status: 'draft',
  coverImageUrl: '',
  coverImagePublicId: '',
  coverImageAlt: '',
}

const slugify = (input: string): string =>
  input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120)

export function ContentEditorPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const navigate = useNavigate()

  const postQuery = useAdminContentPost(id)
  const createMutation = useCreateContentPost()
  const updateMutation = useUpdateContentPost()
  const deleteMutation = useDeleteContentPost()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: 'onBlur',
  })

  // Populate the form when an existing post finishes loading.
  useEffect(() => {
    const post = postQuery.data?.data?.post
    if (!post) return
    form.reset({
      title: post.title,
      slug: post.slug,
      kind: post.kind,
      category: post.category,
      eyebrow: post.eyebrow ?? '',
      excerpt: post.excerpt ?? '',
      body: post.body ?? '',
      authorName: post.authorName,
      authorBio: post.authorBio ?? '',
      readMinutes: post.readMinutes ?? 5,
      status: post.status,
      coverImageUrl: post.coverImage?.url ?? '',
      coverImagePublicId: post.coverImage?.publicId ?? '',
      coverImageAlt: post.coverImage?.alt ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postQuery.data?.data?.post?._id])

  const onSubmit = (values: FormValues) => {
    const payload: CreateContentPostInput = {
      slug: values.slug,
      kind: values.kind,
      title: values.title,
      eyebrow: values.eyebrow || undefined,
      category: values.category,
      excerpt: values.excerpt || undefined,
      body: values.body,
      authorName: values.authorName,
      authorBio: values.authorBio || undefined,
      readMinutes: values.readMinutes,
      status: values.status,
      coverImage: values.coverImageUrl
        ? {
            url: values.coverImageUrl,
            publicId: values.coverImagePublicId || undefined,
            alt: values.coverImageAlt,
          }
        : undefined,
    }
    if (isEdit && id) {
      updateMutation.mutate(
        { id, body: payload },
        {
          onSuccess: () => navigate('/content'),
        },
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => navigate('/content'),
      })
    }
  }

  const onDelete = async () => {
    if (!id) return
    const ok = await confirm({
      title: 'Delete this post?',
      description: 'This cannot be undone.',
      confirmLabel: 'Delete',
      tone: 'destructive',
    })
    if (!ok) return
    deleteMutation.mutate(id, {
      onSuccess: () => navigate('/content'),
    })
  }

  // Auto-slug from title only when slug is empty (create mode only).
  const titleValue = form.watch('title')
  const slugValue = form.watch('slug')
  useEffect(() => {
    if (isEdit) return
    if (!titleValue) return
    if (slugValue && slugValue !== slugify(slugValue)) return
    const next = slugify(titleValue)
    if (next !== slugValue) form.setValue('slug', next, { shouldValidate: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleValue, isEdit])

  if (isEdit && postQuery.isLoading) {
    return <Skeleton h={320} />
  }
  if (isEdit && (postQuery.isError || !postQuery.data?.data?.post)) {
    return (
      <>
        <PageHeader back={{ to: '/content', label: 'Content' }} title="Post" />
        <ErrorNote message="We could not load that post." />
      </>
    )
  }

  const saving = createMutation.isPending || updateMutation.isPending

  return (
    <>
      <PageHeader
        back={{ to: '/content', label: 'Content' }}
        eyebrow={isEdit ? 'Edit post' : 'New post'}
        title={isEdit ? form.watch('title') || 'Untitled post' : 'Write a new post'}
        actions={
          isEdit ? (
            <AButton
              variant="ghost"
              icon={<Trash2 />}
              onClick={onDelete}
              loading={deleteMutation.isPending}
            >
              Delete
            </AButton>
          ) : null
        }
      />

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit, (errors) => {
            const first = Object.values(errors)[0]
            if (first && 'message' in first) toast.error(String(first.message))
          })}
          className="a-stack max-w-4xl"
        >
          <Section title="Basics" eyebrow="01">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Why we built reusable pants" {...field} />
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
                    <Input placeholder="why-we-built-reusable-pants" {...field} />
                  </FormControl>
                  <FormDescription>URL path under /journal or /education.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kind</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onChange={field.onChange}
                        options={[
                          { value: 'journal', label: 'Journal' },
                          { value: 'education', label: 'Education' },
                        ]}
                      />
                    </FormControl>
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
                      <Select
                        value={field.value}
                        onChange={field.onChange}
                        options={[
                          { value: 'classroom', label: 'Classroom' },
                          { value: 'product', label: 'Product' },
                          { value: 'community', label: 'Community' },
                          { value: 'policy', label: 'Policy' },
                          { value: 'care', label: 'Care' },
                        ]}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="eyebrow"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Eyebrow</FormLabel>
                  <FormControl>
                    <Input placeholder="Issue 04 · 2026" {...field} />
                  </FormControl>
                  <FormDescription>
                    Small uppercase line above the title on the page.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="excerpt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Excerpt</FormLabel>
                  <FormControl>
                    <TextArea
                      rows={3}
                      placeholder="One or two sentence summary for the listing card."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Body" eyebrow="02">
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Markdown body</FormLabel>
                  <FormControl>
                    <TextArea rows={18} placeholder="# Heading…" {...field} />
                  </FormControl>
                  <FormDescription>
                    Plain markdown. The reader will render headings, lists, quotes, and images.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Cover image" eyebrow="03">
            <CoverImageField form={form} />
            <FormField
              control={form.control}
              name="coverImageAlt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Alt text</FormLabel>
                  <FormControl>
                    <Input placeholder="Two students reading a Mensa guide" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Author" eyebrow="04">
            <FormField
              control={form.control}
              name="authorName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Author name</FormLabel>
                  <FormControl>
                    <Input placeholder="Yetunde Bello" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="authorBio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Author bio</FormLabel>
                  <FormControl>
                    <TextArea rows={2} placeholder="One liner about the author." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="readMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Read minutes</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      value={Number.isFinite(field.value) ? field.value : 5}
                      onChange={(e) => field.onChange(Number(e.target.value) || 5)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Status" eyebrow="05">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <Label>Visibility</Label>
                  <FormControl>
                    <Select
                      value={field.value}
                      onChange={field.onChange}
                      options={[
                        { value: 'draft', label: 'Draft (hidden from public)' },
                        { value: 'published', label: 'Published (live)' },
                      ]}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          {/* Actions */}
          <div className="a-savebar">
            <span>{isEdit ? 'Edit post' : 'New post'}</span>
            <div className="flex gap-2">
              <AButtonLink to="/content" variant="ghost">
                Cancel
              </AButtonLink>
              <AButton type="submit" variant="primary" loading={saving}>
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create post'}
              </AButton>
            </div>
          </div>
        </form>
      </Form>
    </>
  )
}

// ── Helpers ──────────────────────────────────────────────────────

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string
  eyebrow: string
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
    >
      <div className="a-form">{children}</div>
    </ACard>
  )
}

function TextArea({
  rows = 4,
  placeholder,
  value,
  onChange,
  onBlur,
  name,
}: {
  rows?: number
  placeholder?: string
  value?: string
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
  onBlur?: React.FocusEventHandler<HTMLTextAreaElement>
  name?: string
}) {
  return (
    <textarea
      rows={rows}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      name={name}
      className="a-input a-textarea"
    />
  )
}

function Select({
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

// ─── Cover image uploader ────────────────────────────────────────
// Uploads to /admin/content/upload-image, the returned url + publicId only attach to the post on save.
function CoverImageField({ form }: { form: ReturnType<typeof useForm<FormValues>> }) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const upload = useUploadContentImage()
  const url = form.watch('coverImageUrl')

  const onPick = () => fileRef.current?.click()

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    let prepared: File
    try {
      prepared = await prepareImageForUpload(file)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not prepare that image.')
      return
    }
    upload.mutate(prepared, {
      onSuccess: (res) => {
        const data = res.data
        if (!data) return
        form.setValue('coverImageUrl', data.url, { shouldDirty: true })
        form.setValue('coverImagePublicId', data.publicId, { shouldDirty: true })
      },
    })
  }

  const onRemove = () => {
    form.setValue('coverImageUrl', '', { shouldDirty: true })
    form.setValue('coverImagePublicId', '', { shouldDirty: true })
  }

  return (
    <div className="flex flex-col gap-3">
      <Label>Cover image</Label>
      <input ref={fileRef} type="file" accept="image/*" onChange={onChange} className="hidden" />

      {url ? (
        <div className="relative max-w-160 overflow-hidden rounded-(--a-r)">
          <img src={url} alt="" className="w-full aspect-21/9 object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove cover image"
            className="a-iconbtn absolute right-2 top-2 bg-white shadow-(--a-shadow)"
          >
            <X size={14} strokeWidth={1.8} />
          </button>
        </div>
      ) : (
        <div className="rounded-(--a-r) border border-dashed border-(--a-line-strong) bg-(--a-sunken) px-6 py-10 text-center">
          <p className="a-muted m-0 text-[13px]">
            No cover yet. Upload a wide image, 21:9 crops best.
          </p>
        </div>
      )}

      <div>
        <AButton size="sm" icon={<Upload />} onClick={onPick} loading={upload.isPending}>
          {upload.isPending ? 'Uploading…' : url ? 'Replace image' : 'Upload image'}
        </AButton>
      </div>
    </div>
  )
}
