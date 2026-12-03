import { describe, expect, it } from 'vitest'
import { suppliers } from '@/lib/suppliers'
import { siteUrl } from '@/lib/site'
import sitemap from './sitemap'

describe('sitemap', () => {
  it('includes the home page and every supplier page', () => {
    const entries = sitemap()

    expect(entries).toHaveLength(suppliers.length + 1)
    expect(entries[0].url).toBe(siteUrl)

    const urls = entries.map((entry) => entry.url)
    for (const supplier of suppliers) {
      expect(urls).toContain(`${siteUrl}/suppliers/${supplier.id}`)
    }
  })

  it('uses absolute URLs', () => {
    for (const entry of sitemap()) {
      expect(entry.url.startsWith(`${siteUrl}/`) || entry.url === siteUrl).toBe(
        true,
      )
    }
  })
})
