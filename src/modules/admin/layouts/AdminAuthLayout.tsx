// AdminAuthLayout: the a-root frame for the admin sign in page, no sidebar.
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

export function AdminAuthLayout() {
  return (
    <div className="a-root">
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </div>
  )
}
