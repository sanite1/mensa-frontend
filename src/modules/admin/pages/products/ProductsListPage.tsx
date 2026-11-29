// /products (admin) — catalogue table.
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  MoreVertical,
  Package,
  PackageX,
  PackageCheck,
  Plus,
} from 'lucide-react'
import {
  useAdminProducts,
  useReorderProducts,
  useUpdateProduct,
} from '@/lib/network/api/product.api'
import type { Product, ProductCategory } from '@/lib/network/types/product.types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AButtonLink,
  ACard,
  Badge,
  Empty,
  ErrorNote,
  IconButton,
  Money,
  PageHeader,
  SearchBox,
  TableSkeleton,
  Tabs,
} from '@/modules/admin/components/ui'

const CATEGORIES: { id: ProductCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pants', label: 'Period pants' },
  { id: 'pads', label: 'Reusable pads' },
  { id: 'bundles', label: 'Bundles' },
  { id: 'education', label: 'Education' },
  { id: 'advocacy', label: 'Fashion items · Period advocacy' },
]

const CATEGORY_LABEL: Record<ProductCategory, string> = {
  pants: 'Pants',
  pads: 'Pads',
  bundles: 'Bundles',
  education: 'Education',
  advocacy: 'Advocacy',
}

export function ProductsListPage() {
  const query = useAdminProducts({ pageSize: 100 })
  const products: Product[] = query.data?.data?.items ?? []

  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'all'>('all')

  const visible = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false
      if (!search.trim()) return true
      const q = search.trim().toLowerCase()
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.variants?.some((v) => v.sku.toLowerCase().includes(q))
      )
    })
  }, [products, activeCategory, search])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: products.length }
    for (const p of products) c[p.category] = (c[p.category] ?? 0) + 1
    return c
  }, [products])
  const hasFilter = search !== '' || activeCategory !== 'all'

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        lede="Every product in the store. Search by name, slug, or SKU. The arrows set the order customers see on the storefront."
        actions={
          <AButtonLink to="/products/new" variant="primary" icon={<Plus />}>
            New product
          </AButtonLink>
        }
      />
      <ErrorNote
        message={query.isError ? "We couldn't load the catalogue." : undefined}
        onRetry={() => query.refetch()}
      />
      <ACard pad={false}>
        <div className="a-toolbar">
          <Tabs<ProductCategory | 'all'>
            value={activeCategory}
            onChange={setActiveCategory}
            tabs={CATEGORIES.map((c) => ({
              value: c.id,
              label: c.label,
              count: counts[c.id] ?? 0,
            }))}
          />
        </div>
        <div className="a-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search products" />
        </div>
        {query.isLoading ? (
          <TableSkeleton cols={6} />
        ) : !query.isError && visible.length === 0 ? (
          <Empty
            icon={<Package />}
            title={hasFilter ? 'Nothing matches that filter.' : 'No products yet.'}
            action={
              hasFilter ? undefined : (
                <AButtonLink to="/products/new" variant="primary" icon={<Plus />}>
                  Add the first product
                </AButtonLink>
              )
            }
          />
        ) : (
          <ProductsTable products={visible} />
        )}
      </ACard>
    </>
  )
}

function ProductsTable({ products }: { products: Product[] }) {
  const reorder = useReorderProducts()

  // Swap two neighbours and save the whole visible order. Products outside
  // the current filter keep their position on the server.
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= products.length || reorder.isPending) return
    const next = [...products]
    ;[next[index], next[target]] = [next[target], next[index]]
    reorder.mutate(next.map((p) => p.slug))
  }

  return (
    <div className="a-tablewrap">
      <table className="a-table min-w-220">
        <thead>
          <tr>
            <th>Order</th>
            <th>Product</th>
            <th>Category</th>
            <th className="r">B2C price</th>
            <th className="r">Variants</th>
            <th className="r">Stock</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {products.map((product, i) => (
            <Row
              key={product.slug}
              product={product}
              canMoveUp={i > 0}
              canMoveDown={i < products.length - 1}
              moving={reorder.isPending}
              onMoveUp={() => move(i, -1)}
              onMoveDown={() => move(i, 1)}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Row({
  product,
  canMoveUp,
  canMoveDown,
  moving,
  onMoveUp,
  onMoveDown,
}: {
  product: Product
  canMoveUp: boolean
  canMoveDown: boolean
  moving: boolean
  onMoveUp: () => void
  onMoveDown: () => void
}) {
  const navigate = useNavigate()
  const to = `/products/${product.slug}/edit`
  const variants = product.variants ?? []
  const totalStock = variants.reduce((sum, v) => sum + v.stockCount, 0)
  const variantCount = variants.length
  const lowStock = variants.some((v) => v.stockCount <= v.lowStockThreshold && v.isActive)

  const update = useUpdateProduct()
  const busy = update.isPending

  const toggleVisibility = () => {
    if (busy) return
    update.mutate({ slug: product.slug, payload: { isActive: !product.isActive } })
  }
  const toggleSoldOut = () => {
    if (busy) return
    update.mutate({ slug: product.slug, payload: { isSoldOut: !product.isSoldOut } })
  }

  return (
    <tr className="is-link" onClick={() => navigate(to)}>
      {/* Storefront order. Stop the click so the arrows never open the row. */}
      <td className="nowrap" onClick={(e) => e.stopPropagation()}>
        <IconButton
          label={`Move ${product.name} up`}
          onClick={onMoveUp}
          disabled={!canMoveUp || moving}
        >
          <ArrowUp />
        </IconButton>
        <IconButton
          label={`Move ${product.name} down`}
          onClick={onMoveDown}
          disabled={!canMoveDown || moving}
        >
          <ArrowDown />
        </IconButton>
      </td>
      <td>
        <Link to={to} className="a-who" onClick={(e) => e.stopPropagation()}>
          {product.images?.[0]?.url ? (
            <img
              src={product.images[0].url}
              alt={product.images[0].alt || product.name}
              loading="lazy"
              decoding="async"
              className="a-thumb"
            />
          ) : (
            <span className="a-thumb" />
          )}
          <div className="min-w-0">
            <div className="a-cell-main">{product.name}</div>
            <div className="a-cell-sub a-mono">{product.slug}</div>
          </div>
        </Link>
      </td>
      <td className="a-muted">{CATEGORY_LABEL[product.category]}</td>
      <td className="r">
        <Money kobo={product.basePriceB2C} className="a-cell-main" />
      </td>
      <td className="r a-muted">
        {variantCount} {variantCount === 1 ? 'variant' : 'variants'}
      </td>
      <td className="r">
        <Badge tone={totalStock === 0 ? 'red' : lowStock ? 'amber' : 'green'}>{totalStock}</Badge>
      </td>
      <td>
        <div className="flex flex-wrap gap-1">
          <Badge tone={product.isActive ? 'green' : 'grey'}>
            {product.isActive ? 'Visible' : 'Hidden'}
          </Badge>
          {product.isSoldOut ? <Badge tone="red">Sold out</Badge> : null}
        </div>
      </td>
      {/* Row actions. Stop the click so the menu never opens the row. */}
      <td className="r" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open product actions"
              disabled={busy}
              className="a-iconbtn"
            >
              <MoreVertical />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-55">
            <DropdownMenuItem onSelect={() => toggleVisibility()} className="text-[13px]">
              {product.isActive ? (
                <>
                  <EyeOff size={14} strokeWidth={1.6} />
                  Hide from storefront
                </>
              ) : (
                <>
                  <Eye size={14} strokeWidth={1.6} />
                  Show on storefront
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => toggleSoldOut()} className="text-[13px]">
              {product.isSoldOut ? (
                <>
                  <PackageCheck size={14} strokeWidth={1.6} />
                  Mark as in stock
                </>
              ) : (
                <>
                  <PackageX size={14} strokeWidth={1.6} />
                  Mark as sold out
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="text-[13px]">
              <Link to={to}>Edit product</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  )
}
