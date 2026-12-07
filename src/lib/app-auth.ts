import 'server-only'

import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import type { User } from '@/payload-types'

const SESSION_COOKIE = 'app-session'

type AppRole = 'buyer' | 'seller' | 'super-admin'

export type AppUser = User & {
  collection: 'users'
  role: AppRole
}

function isAppUser(user: unknown): user is AppUser {
  if (!user || typeof user !== 'object') return false
  const candidate = user as Partial<AppUser>
  return candidate.collection === 'users' && typeof candidate.email === 'string'
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null

  const payload = await getPayload({ config })
  const authHeaders = new Headers({ Authorization: `JWT ${token}` })
  const { user } = await payload.auth({ headers: authHeaders })

  if (!isAppUser(user) || user.status !== 'active') return null
  return user
}

export async function loginAppUser(email: string, password: string) {
  const payload = await getPayload({ config })
  const result = await payload.login({
    collection: 'users',
    data: { email, password },
  })
  if (!result.token || !isAppUser(result.user)) throw new Error('Unable to start session.')

  ;(await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return result.user
}

export async function logoutAppUser() {
  ;(await cookies()).delete(SESSION_COOKIE)
}
