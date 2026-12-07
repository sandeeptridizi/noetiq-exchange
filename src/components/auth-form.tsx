'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { loginAction, registerAction, type AuthState } from '@/app/(frontend)/auth/actions'

const initialState: AuthState = {}

export function AuthForm({
  mode,
  portalRole,
  hideRegistration = false,
}: {
  mode: 'login' | 'register'
  portalRole?: 'buyer' | 'seller'
  hideRegistration?: boolean
}) {
  const action = mode === 'login' ? loginAction : registerAction
  const [state, formAction, pending] = useActionState(action, initialState)
  const register = mode === 'register'

  return (
    <form action={formAction} noValidate className="space-y-5">
      {register && portalRole && <input type="hidden" name="role" value={portalRole} />}
      {register && (
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#14283F]">Full name</span>
          <input name="name" autoComplete="name" className="auth-input" placeholder="Alex Morgan" />
        </label>
      )}
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[#14283F]">Email address</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          className="auth-input"
          placeholder="you@example.com"
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[#14283F]">Password</span>
        <input
          name="password"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          className="auth-input"
          placeholder="At least 8 characters"
        />
      </label>
      {register && !portalRole && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-[#14283F]">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            <label className="role-choice">
              <input
                className="peer sr-only"
                type="radio"
                name="role"
                value="buyer"
                defaultChecked
              />
              <span className="block rounded-xl border border-[#D7DEE4] p-4 text-center text-sm font-semibold text-[#526170] transition peer-checked:border-[#167D83] peer-checked:bg-[#167D83]/5 peer-checked:text-[#167D83]">
                Buy a property
              </span>
            </label>
            <label className="role-choice">
              <input className="peer sr-only" type="radio" name="role" value="seller" />
              <span className="block rounded-xl border border-[#D7DEE4] p-4 text-center text-sm font-semibold text-[#526170] transition peer-checked:border-[#167D83] peer-checked:bg-[#167D83]/5 peer-checked:text-[#167D83]">
                Sell a property
              </span>
            </label>
          </div>
        </fieldset>
      )}
      {state.error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-xl bg-[#167D83] px-5 py-3.5 font-semibold text-white transition hover:bg-[#116b70] disabled:opacity-60"
      >
        {pending ? 'Please wait…' : register ? 'Create account' : 'Log in'}
      </button>
      {!hideRegistration && (
        <p className="text-center text-sm text-[#6B7785]">
          {register ? 'Already have an account?' : 'New to NOETIQ Exchange?'}{' '}
          <Link
            className="font-semibold text-[#167D83]"
            href={
              portalRole
                ? register
                  ? `/${portalRole}/login`
                  : `/${portalRole}/register`
                : register
                  ? '/login'
                  : '/register'
            }
          >
            {register ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      )}
    </form>
  )
}
