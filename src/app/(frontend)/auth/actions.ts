'use server'

import config from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import { loginAppUser, logoutAppUser } from '@/lib/app-auth'

export type AuthState = { error?: string }

const value = (formData: FormData, key: string) => String(formData.get(key) ?? '').trim()

export async function loginAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const email = value(formData, 'email').toLowerCase()
  const password = value(formData, 'password')
  if (!email || !password) return { error: 'Enter your email and password.' }

  try {
    const user = await loginAppUser(email, password)
    redirect(
      user.role === 'seller' ? '/seller' : user.role === 'super-admin' ? '/super-admin' : '/buyer',
    )
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error
    return { error: 'Email or password is incorrect.' }
  }
}

export async function registerAction(_state: AuthState, formData: FormData): Promise<AuthState> {
  const name = value(formData, 'name')
  const email = value(formData, 'email').toLowerCase()
  const password = value(formData, 'password')
  const requestedRole = value(formData, 'role')
  const role = requestedRole === 'seller' ? 'seller' : 'buyer'

  if (name.length < 2) return { error: 'Enter your full name.' }
  if (!email.includes('@')) return { error: 'Enter a valid email address.' }
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' }

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'users',
      overrideAccess: false,
      draft: false,
      data: { name, email, password, role, status: 'active' },
    })
    const user = await loginAppUser(email, password)
    redirect(user.role === 'seller' ? '/seller' : '/buyer')
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error
    return { error: 'An account with this email may already exist.' }
  }
}

export async function logoutAction() {
  await logoutAppUser()
  redirect('/')
}
