import type { Supplier } from './suppliers'

export type SortKey = 'recommended' | 'price' | 'leadTime' | 'rating' | 'moq'

export type SupplierFilters = {
  query: string
  categories: string[]
  country: string
  maxLeadTime: number
  minRating: number
  certifications: string[]
  verifiedOnly: boolean
  sort: SortKey
}

export type SupplierBestValues = {
  bestPrice: number | null
  bestMoq: number | null
  bestLeadTime: number | null
  bestRating: number | null
  bestOnTime: number | null
}

export function filterSuppliers(
  suppliers: Supplier[],
  filters: SupplierFilters,
): Supplier[] {
  const search = filters.query.trim().toLowerCase()

  const result = suppliers.filter((supplier) => {
    const matchesQuery =
      !search ||
      supplier.name.toLowerCase().includes(search) ||
      supplier.tagline.toLowerCase().includes(search) ||
      supplier.country.toLowerCase().includes(search) ||
      supplier.categories.some((category) =>
        category.toLowerCase().includes(search),
      )

    const matchesCategory =
      filters.categories.length === 0 ||
      supplier.categories.some((category) =>
        filters.categories.includes(category),
      )

    const matchesCountry =
      filters.country === 'All' || supplier.country === filters.country

    const matchesLeadTime = supplier.leadTimeDays <= filters.maxLeadTime

    const matchesRating = supplier.rating >= filters.minRating

    const matchesCertifications =
      filters.certifications.length === 0 ||
      filters.certifications.every((cert) =>
        supplier.certifications.includes(cert),
      )

    const matchesVerified = !filters.verifiedOnly || supplier.verified

    return (
      matchesQuery &&
      matchesCategory &&
      matchesCountry &&
      matchesLeadTime &&
      matchesRating &&
      matchesCertifications &&
      matchesVerified
    )
  })

  return result.sort((a, b) => {
    switch (filters.sort) {
      case 'price':
        return a.priceIndex - b.priceIndex
      case 'leadTime':
        return a.leadTimeDays - b.leadTimeDays
      case 'rating':
        return b.rating - a.rating
      case 'moq':
        return a.moq - b.moq
      default:
        if (a.verified !== b.verified) return a.verified ? -1 : 1
        return b.rating - a.rating
    }
  })
}

export function getBestValues(suppliers: Supplier[]): SupplierBestValues {
  if (suppliers.length === 0) {
    return {
      bestPrice: null,
      bestMoq: null,
      bestLeadTime: null,
      bestRating: null,
      bestOnTime: null,
    }
  }

  return {
    bestPrice: Math.min(...suppliers.map((supplier) => supplier.priceIndex)),
    bestMoq: Math.min(...suppliers.map((supplier) => supplier.moq)),
    bestLeadTime: Math.min(...suppliers.map((supplier) => supplier.leadTimeDays)),
    bestRating: Math.max(...suppliers.map((supplier) => supplier.rating)),
    bestOnTime: Math.max(...suppliers.map((supplier) => supplier.onTimeRate)),
  }
}
