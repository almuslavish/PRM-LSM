import { describe, expect, it } from 'vitest'
import { siteUrl } from '@/lib/site'
import robots from './robots'

describe('robots', () => {
  it('allows all crawlers and points to the sitemap', () => {
    const result = robots()

    expect(result.rules).toEqual({ userAgent: '*', allow: '/' })
    expect(result.sitemap).toBe(`${siteUrl}/sitemap.xml`)
    expect(result.host).toBe(siteUrl)
  })
})
