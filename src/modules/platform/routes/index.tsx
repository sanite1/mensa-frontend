import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ScrollToTop } from '@/components/shared/ScrollToTop'
import { AuthGuard } from '@/components/auth/AuthGuard'
import { PublicOnlyGuard } from '@/components/auth/PublicOnlyGuard'
import { PlatformLayout } from '@/layouts/PlatformLayout'
import { RoleGuard } from '@/components/auth/RoleGuard'

// Each page is its own chunk, fetched the first time it is visited.
const HomePage = lazy(() =>
  import('@/modules/platform/pages/HomePage').then((m) => ({ default: m.HomePage })),
)
const LoginPage = lazy(() =>
  import('@/modules/platform/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('@/modules/platform/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('@/modules/platform/pages/auth/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
)
const ResetPasswordPage = lazy(() =>
  import('@/modules/platform/pages/auth/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
)
const AccountPage = lazy(() =>
  import('@/modules/platform/pages/account/AccountPage').then((m) => ({ default: m.AccountPage })),
)
const OrdersPage = lazy(() =>
  import('@/modules/platform/pages/account/OrdersPage').then((m) => ({ default: m.OrdersPage })),
)
const OrderDetailPage = lazy(() =>
  import('@/modules/platform/pages/account/OrderDetailPage').then((m) => ({
    default: m.OrderDetailPage,
  })),
)
const AddressesPage = lazy(() =>
  import('@/modules/platform/pages/account/AddressesPage').then((m) => ({
    default: m.AddressesPage,
  })),
)
const AboutPage = lazy(() =>
  import('@/modules/platform/pages/AboutPage').then((m) => ({ default: m.AboutPage })),
)
const PartnershipsPage = lazy(() =>
  import('@/modules/platform/pages/PartnershipsPage').then((m) => ({
    default: m.PartnershipsPage,
  })),
)
const ContactPage = lazy(() =>
  import('@/modules/platform/pages/ContactPage').then((m) => ({ default: m.ContactPage })),
)
const ReturnsPage = lazy(() =>
  import('@/modules/platform/pages/ReturnsPage').then((m) => ({ default: m.ReturnsPage })),
)
const HowItWorksPage = lazy(() =>
  import('@/modules/platform/pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })),
)
const SizeGuidePage = lazy(() =>
  import('@/modules/platform/pages/SizeGuidePage').then((m) => ({ default: m.SizeGuidePage })),
)
const NotFoundPage = lazy(() =>
  import('@/modules/platform/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)
const EducationIndexPage = lazy(() =>
  import('@/modules/platform/pages/education/EducationIndexPage').then((m) => ({
    default: m.EducationIndexPage,
  })),
)
const EducationPostPage = lazy(() =>
  import('@/modules/platform/pages/education/EducationPostPage').then((m) => ({
    default: m.EducationPostPage,
  })),
)
const PrivacyPage = lazy(() =>
  import('@/modules/platform/pages/legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
)
const TermsPage = lazy(() =>
  import('@/modules/platform/pages/legal/TermsPage').then((m) => ({ default: m.TermsPage })),
)
const JournalIndexPage = lazy(() =>
  import('@/modules/platform/pages/journal/JournalIndexPage').then((m) => ({
    default: m.JournalIndexPage,
  })),
)
const JournalPostPage = lazy(() =>
  import('@/modules/platform/pages/journal/JournalPostPage').then((m) => ({
    default: m.JournalPostPage,
  })),
)
const PartnerOnboardingPage = lazy(() =>
  import('@/modules/platform/pages/partner/PartnerOnboardingPage').then((m) => ({
    default: m.PartnerOnboardingPage,
  })),
)
const PartnerDashboardPage = lazy(() =>
  import('@/modules/platform/pages/partner/PartnerDashboardPage').then((m) => ({
    default: m.PartnerDashboardPage,
  })),
)
const ShopPage = lazy(() =>
  import('@/modules/platform/pages/shop/ShopPage').then((m) => ({ default: m.ShopPage })),
)
const StarterSetFinderPage = lazy(() =>
  import('@/modules/platform/pages/StarterSetFinderPage').then((m) => ({
    default: m.StarterSetFinderPage,
  })),
)
const ProductDetailPage = lazy(() =>
  import('@/modules/platform/pages/shop/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  })),
)
const CheckoutPage = lazy(() =>
  import('@/modules/platform/pages/checkout/CheckoutPage').then((m) => ({
    default: m.CheckoutPage,
  })),
)
const ConfirmationPage = lazy(() =>
  import('@/modules/platform/pages/checkout/ConfirmationPage').then((m) => ({
    default: m.ConfirmationPage,
  })),
)
const InvoicePage = lazy(() =>
  import('@/modules/platform/pages/InvoicePage').then((m) => ({ default: m.InvoicePage })),
)
const TrackOrderPage = lazy(() =>
  import('@/modules/platform/pages/orders/TrackOrderPage').then((m) => ({
    default: m.TrackOrderPage,
  })),
)

export function PlatformRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={null}>
        <Routes>
          <Route element={<PlatformLayout />}>
            <Route path="/" element={<HomePage />} />

            {/* ─── Public-only auth (redirect to /account if already signed in) ── */}
            <Route element={<PublicOnlyGuard />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            {/* Reset password is unguarded, the URL token is the auth check, even for signed in users. */}
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* ─── Authenticated routes ─────────────────────────────────────── */}
            <Route element={<AuthGuard />}>
              <Route path="/account" element={<AccountPage />} />
              <Route path="/account/orders" element={<OrdersPage />} />
              <Route path="/account/orders/:id" element={<OrderDetailPage />} />
              <Route path="/account/addresses" element={<AddressesPage />} />
              {/* Sprint 4 adds these:
              <Route path="/account/preferences" element={<PreferencesPage />} />
            */}
            </Route>

            {/* Phase 2 — Product layer */}
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/find-my-starter-set" element={<StarterSetFinderPage />} />
            <Route path="/shop/:slug" element={<ProductDetailPage />} />

            {/* Editorial / brand pages */}
            <Route path="/about" element={<AboutPage />} />
            <Route path="/partnerships" element={<PartnershipsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/returns" element={<ReturnsPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/size-guide" element={<SizeGuidePage />} />
            <Route path="/journal" element={<JournalIndexPage />} />
            <Route path="/journal/:slug" element={<JournalPostPage />} />
            <Route path="/education" element={<EducationIndexPage />} />
            <Route path="/education/:slug" element={<EducationPostPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            {/* Partner onboarding (token-gated public) */}
            <Route path="/partner/onboarding" element={<PartnerOnboardingPage />} />

            {/* Partner dashboard (auth + role gate) */}
            <Route element={<AuthGuard />}>
              <Route element={<RoleGuard allowed={['partner']} />}>
                <Route path="/partner" element={<PartnerDashboardPage />} />
              </Route>
            </Route>

            {/* Phase 3 — Checkout (guest-friendly, no auth guard) */}
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/checkout/confirmation/:orderNumber" element={<ConfirmationPage />} />

            {/* Pay by link invoices, the token in the URL is the only credential. */}
            <Route path="/invoice/:token" element={<InvoicePage />} />
            <Route path="/orders/track" element={<TrackOrderPage />} />

            {/* 404 catch-all — must be last so it only matches unrouted paths. */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
