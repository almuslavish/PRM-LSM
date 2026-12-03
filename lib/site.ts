export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'https://sourcely.app'

export const siteName = 'Sourcely'

export const basePath =
  process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, '') ?? ''

export function absoluteUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${basePath}${normalized}`
  }
  return `${siteUrl}${normalized}`
}

export const siteDescription =
  'Sourcing software for small retailers and distributors. Discover verified suppliers, compare price, MOQ, lead time, and reliability in one place.'
