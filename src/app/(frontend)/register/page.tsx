import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { Brand } from '@/components/site-header'
import { getCurrentUser } from '@/lib/app-auth'

export default async function RegisterPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(
      user.role === 'seller' ? '/seller' : user.role === 'super-admin' ? '/super-admin' : '/buyer',
    )
  return (
    <main className="grid min-h-screen lg:grid-cols-[.9fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-20">
        <Brand />
        <div className="my-auto w-full max-w-md py-12">
          <p className="eyebrow">Join NOETIQ Exchange</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold">Make your property move.</h1>
          <p className="mt-3 text-sm leading-6 text-[#788592]">
            Choose your path and create your secure marketplace account.
          </p>
          <div className="mt-8">
            <AuthForm mode="register" />
          </div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-[#14283F] lg:block">
        <div className="absolute inset-0 bg-[url('/havenkey-hero.png')] bg-cover bg-center opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14283F] via-[#14283F]/20 to-transparent" />
        <div className="absolute bottom-14 left-14 right-14 grid grid-cols-3 gap-3 text-white">
          {[
            ['Curated', 'Quality-first listings'],
            ['Protected', 'Role-based access'],
            ['Connected', 'One focused workspace'],
          ].map(([title, text]) => (
            <div key={title} className="border-t border-white/25 pt-4">
              <p className="font-serif text-xl text-[#D2B477]">{title}</p>
              <p className="mt-1 text-xs text-white/55">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
