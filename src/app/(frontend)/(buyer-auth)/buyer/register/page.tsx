import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { BuyerAuthShell } from '@/components/buyer-auth-shell'
import { getCurrentUser } from '@/lib/app-auth'

export default async function BuyerRegisterPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(user.role === 'buyer' ? '/buyer' : user.role === 'seller' ? '/seller' : '/super-admin')

  return (
    <BuyerAuthShell
      eyebrow="Create buyer account"
      title="Start your search."
      copy="Create a private workspace for verified properties, enquiries, and future shortlists."
    >
      <AuthForm mode="register" portalRole="buyer" />
      <p className="mt-5 text-center text-xs leading-5 text-[#84909B]">
        By continuing, you agree to the NOETIQ Exchange marketplace terms and privacy policy.
      </p>
    </BuyerAuthShell>
  )
}
