import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { Brand } from '@/components/site-header'
import { getCurrentUser } from '@/lib/app-auth'

export default async function LoginPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(
      user.role === 'seller' ? '/seller' : user.role === 'super-admin' ? '/super-admin' : '/buyer',
    )
  return <AuthPage mode="login" />
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[.9fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-20">
        <Brand />
        <div className="my-auto w-full max-w-md py-14">
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold">Your next move starts here.</h1>
          <p className="mt-3 text-sm leading-6 text-[#788592]">
            Log in to continue to your secure NOETIQ Exchange workspace.
          </p>
          <div className="mt-9">
            <AuthForm mode={mode} />
          </div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-[#14283F] lg:block">
        <div className="absolute inset-0 bg-[url('/havenkey-hero.png')] bg-cover bg-center opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14283F] via-[#14283F]/20 to-transparent" />
        <blockquote className="absolute bottom-16 left-14 right-14 text-white">
          <p className="font-serif text-3xl leading-snug">
            “The right home is more than an address. It’s the beginning of what comes next.”
          </p>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[.18em] text-[#D2B477]">
            The NOETIQ standard
          </p>
        </blockquote>
      </div>
    </main>
  )
}
