// Loads only the side of the site this host serves: the storefront or the
// admin. Each side is its own chunk, so shoppers never download admin code.
import { lazy, Suspense } from 'react'
import { getModule } from '@/lib/network/helpers/getModule'

const PlatformRoutes = lazy(() =>
  import('@/modules/platform/routes').then((m) => ({ default: m.PlatformRoutes })),
)
const AdminRoutes = lazy(() =>
  import('@/modules/admin/routes').then((m) => ({ default: m.AdminRoutes })),
)

export default function App() {
  const module = getModule()

  return (
    <Suspense fallback={null}>{module === 'admin' ? <AdminRoutes /> : <PlatformRoutes />}</Suspense>
  )
}
