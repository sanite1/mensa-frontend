import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ScrollToTop } from '@/components/shared/ScrollToTop'
import { AuthGuard } from '@/components/auth/AuthGuard'
import { PublicOnlyGuard } from '@/components/auth/PublicOnlyGuard'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { AdminLayout } from '@/modules/admin/layouts/AdminLayout'
import { AdminAuthLayout } from '@/modules/admin/layouts/AdminAuthLayout'

// Each page is its own chunk, fetched the first time it is visited.
const AdminLoginPage = lazy(() =>
  import('@/modules/admin/pages/auth/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
)
const DashboardPage = lazy(() =>
  import('@/modules/admin/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const ProfilePage = lazy(() =>
  import('@/modules/admin/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const ProductsListPage = lazy(() =>
  import('@/modules/admin/pages/products/ProductsListPage').then((m) => ({
    default: m.ProductsListPage,
  })),
)
const ProductFormPage = lazy(() =>
  import('@/modules/admin/pages/products/ProductFormPage').then((m) => ({
    default: m.ProductFormPage,
  })),
)
const OrdersListPage = lazy(() =>
  import('@/modules/admin/pages/orders/OrdersListPage').then((m) => ({
    default: m.OrdersListPage,
  })),
)
const OrderDetailPage = lazy(() =>
  import('@/modules/admin/pages/orders/OrderDetailPage').then((m) => ({
    default: m.OrderDetailPage,
  })),
)
const DiscountsPage = lazy(() =>
  import('@/modules/admin/pages/discounts/DiscountsPage').then((m) => ({
    default: m.DiscountsPage,
  })),
)
const CustomersListPage = lazy(() =>
  import('@/modules/admin/pages/customers/CustomersListPage').then((m) => ({
    default: m.CustomersListPage,
  })),
)
const CustomerDetailPage = lazy(() =>
  import('@/modules/admin/pages/customers/CustomerDetailPage').then((m) => ({
    default: m.CustomerDetailPage,
  })),
)
const ContentListPage = lazy(() =>
  import('@/modules/admin/pages/content/ContentListPage').then((m) => ({
    default: m.ContentListPage,
  })),
)
const ContentEditorPage = lazy(() =>
  import('@/modules/admin/pages/content/ContentEditorPage').then((m) => ({
    default: m.ContentEditorPage,
  })),
)
const NewsletterPage = lazy(() =>
  import('@/modules/admin/pages/newsletter/NewsletterPage').then((m) => ({
    default: m.NewsletterPage,
  })),
)
const LeadsPage = lazy(() =>
  import('@/modules/admin/pages/leads/LeadsPage').then((m) => ({ default: m.LeadsPage })),
)
const ShippingPage = lazy(() =>
  import('@/modules/admin/pages/shipping/ShippingPage').then((m) => ({ default: m.ShippingPage })),
)
const InvoicesListPage = lazy(() =>
  import('@/modules/admin/pages/invoices/InvoicesListPage').then((m) => ({
    default: m.InvoicesListPage,
  })),
)
const InvoiceFormPage = lazy(() =>
  import('@/modules/admin/pages/invoices/InvoiceFormPage').then((m) => ({
    default: m.InvoiceFormPage,
  })),
)
const InvoiceDetailPage = lazy(() =>
  import('@/modules/admin/pages/invoices/InvoiceDetailPage').then((m) => ({
    default: m.InvoiceDetailPage,
  })),
)
const InvoiceSettingsPage = lazy(() =>
  import('@/modules/admin/pages/invoices/InvoiceSettingsPage').then((m) => ({
    default: m.InvoiceSettingsPage,
  })),
)
const PartnershipsListPage = lazy(() =>
  import('@/modules/admin/pages/partnerships/PartnershipsListPage').then((m) => ({
    default: m.PartnershipsListPage,
  })),
)
const PartnershipDetailPage = lazy(() =>
  import('@/modules/admin/pages/partnerships/PartnershipDetailPage').then((m) => ({
    default: m.PartnershipDetailPage,
  })),
)
const PartnerDetailPage = lazy(() =>
  import('@/modules/admin/pages/partnerships/PartnerDetailPage').then((m) => ({
    default: m.PartnerDetailPage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/modules/admin/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

export function AdminRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={null}>
        <Routes>
          {/* ─── Public auth ─────────────────────────────────────────────── */}
          <Route element={<PublicOnlyGuard />}>
            <Route element={<AdminAuthLayout />}>
              <Route path="/login" element={<AdminLoginPage />} />
            </Route>
          </Route>

          {/* ─── Authenticated, admin-only ──────────────────────────────── */}
          <Route element={<AuthGuard />}>
            <Route element={<RoleGuard allowed={['admin']} fallback="/login" />}>
              <Route element={<AdminLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />

                {/* Sprint 2 — products CRUD */}
                <Route path="/products" element={<ProductsListPage />} />
                <Route path="/products/new" element={<ProductFormPage />} />
                <Route path="/products/:slug/edit" element={<ProductFormPage />} />

                {/* Invoices. Static paths before :id so "new" and "settings" never resolve as ids. */}
                <Route path="/invoices" element={<InvoicesListPage />} />
                <Route path="/invoices/new" element={<InvoiceFormPage />} />
                <Route path="/invoices/settings" element={<InvoiceSettingsPage />} />
                <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
                <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />

                {/* Sprint 3 — orders */}
                <Route path="/orders" element={<OrdersListPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />

                {/* Sprint 4 — discounts */}
                <Route path="/discounts" element={<DiscountsPage />} />

                {/* Shipping settings */}
                <Route path="/shipping" element={<ShippingPage />} />

                {/* Sprint 4 — customers */}
                <Route path="/customers" element={<CustomersListPage />} />
                <Route path="/customers/:id" element={<CustomerDetailPage />} />

                {/* Sprint 4 — content */}
                <Route path="/content" element={<ContentListPage />} />
                <Route path="/content/new" element={<ContentEditorPage />} />
                <Route path="/content/:id/edit" element={<ContentEditorPage />} />

                {/* Sprint 5 — newsletter */}
                <Route path="/newsletter" element={<NewsletterPage />} />

                {/* Starter set finder leads */}
                <Route path="/leads" element={<LeadsPage />} />

                {/* Sprint 6 (MVP) — partnerships */}
                <Route path="/partnerships" element={<PartnershipsListPage />} />
                {/* Specific subpath BEFORE the catch-all org route. */}
                <Route path="/partnerships/individuals/:id" element={<PartnerDetailPage />} />
                <Route path="/partnerships/:id" element={<PartnershipDetailPage />} />

                {/* 404 catch-all (admins only — unauthed traffic redirected to /login by AuthGuard). */}
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
