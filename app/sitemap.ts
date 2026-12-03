import type { MetadataRoute } from 'next'
import { suppliers } from '@/lib/suppliers'
import { siteUrl } from '@/lib/site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      changeFrequency: 'weekly',
      priority: 1,
    },
  ]

  const supplierRoutes: MetadataRoute.Sitemap = suppliers.map((supplier) => ({
    url: `${siteUrl}/suppliers/${supplier.id}`,
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  return [...staticRoutes, ...supplierRoutes]
}
