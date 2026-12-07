import { revalidateTag } from 'next/cache'

/**
 * Collection hooks also run outside a Next.js request (seed scripts, the
 * Payload CLI), where `revalidateTag` throws because there is no cache store.
 * There is nothing to invalidate in that case, so skip it instead of failing
 * the write.
 */
export function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag, 'max')
  } catch (error) {
    if (error instanceof Error && error.message.includes('static generation store missing')) {
      return
    }
    throw error
  }
}
