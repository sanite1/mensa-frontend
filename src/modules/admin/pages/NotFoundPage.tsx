// Admin 404 in the design's Studio empty state. Renders inside the frame.
import { useLocation } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { AButtonLink, ACard, Empty, PageHeader } from '@/modules/admin/components/ui'

export function NotFoundPage() {
  const location = useLocation()
  return (
    <>
      <PageHeader eyebrow="404" title="That admin page does not exist." />
      <ACard>
        <Empty
          icon={<Compass />}
          title="Page not found"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <AButtonLink to="/" variant="primary">
                Back to dashboard
              </AButtonLink>
              <AButtonLink to="/orders">Orders</AButtonLink>
            </div>
          }
        >
          We could not find <span className="a-mono">{location.pathname}</span>. Check the sidebar
          for what is available, or head back to the dashboard.
        </Empty>
      </ACard>
    </>
  )
}
