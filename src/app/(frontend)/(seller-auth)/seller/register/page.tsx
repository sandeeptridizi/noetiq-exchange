import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { SellerAuthShell } from '@/components/seller-auth-shell'
import { getCurrentUser } from '@/lib/app-auth'

export default async function SellerRegisterPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(user.role === 'seller' ? '/seller' : user.role === 'buyer' ? '/buyer' : '/super-admin')
  return (
    <SellerAuthShell
      eyebrow="Become a partner"
      title="Partner with NOETIQ Exchange."
      copy="Create your verified seller profile and start presenting property beautifully."
    >
      <AuthForm mode="register" portalRole="seller" />
      <p className="mt-5 text-center text-xs leading-5 text-[#84909B]">
        By continuing, you agree to the NOETIQ Exchange seller terms and verification policy.
      </p>
    </SellerAuthShell>
  )
}
