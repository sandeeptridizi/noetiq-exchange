'use client'

// Adds width/quality params to Payload upload URLs (/api/<collection>/file/...)
// and passes every other src through unchanged.
const PAYLOAD_FILE_PATH_PATTERN = /^\/(?!\/)(?:.+\/)?api\/[^/]+\/file\/.+$/

export default function imageLoader({
  quality,
  src,
  width,
}: {
  quality?: number
  src: string
  width: number
}) {
  const [pathname, search = ''] = src.split('?')
  if (!PAYLOAD_FILE_PATH_PATTERN.test(pathname)) {
    return src
  }
  const searchParams = new URLSearchParams(search)
  searchParams.set('w', String(width))
  if (quality !== undefined) {
    searchParams.set('q', String(quality))
  }
  return `${pathname}?${searchParams}`
}
