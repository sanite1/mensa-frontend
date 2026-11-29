// /profile (admin), the signed in admin's account details, in the design's
// Studio card style.
import { LogOut } from 'lucide-react'

import { useAuthStore } from '@/lib/network/stores/auth.store'
import { useLogout } from '@/lib/network/api/auth.api'
import { AButton, ACard, Avatar, PageHeader } from '@/modules/admin/components/ui'

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  if (!user) return null

  return (
    <>
      <PageHeader eyebrow="Account" title="Profile" />

      <ACard className="max-w-180">
        <div className="a-who">
          <Avatar name={user.name} size={56} />
          <div className="min-w-0">
            <div className="a-cell-main text-[18px]">{user.name}</div>
            <div className="a-cell-sub">{user.email}</div>
          </div>
        </div>

        <dl className="a-dl mt-6">
          <dt>Role</dt>
          <dd>Administrator</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Name</dt>
          <dd>{user.name}</dd>
          <dt>Access</dt>
          <dd>Full admin console</dd>
        </dl>

        <hr className="a-divider my-6!" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="a-muted m-0 max-w-90 text-[13px]">
            To change your name, email or password, contact the team at hi@mensaproducts.com.
          </p>
          <AButton icon={<LogOut />} onClick={() => logout.mutate()} loading={logout.isPending}>
            {logout.isPending ? 'Signing out…' : 'Sign out'}
          </AButton>
        </div>
      </ACard>
    </>
  )
}
