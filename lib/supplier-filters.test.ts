import { describe, expect, it } from 'vitest'
import type { Supplier } from './suppliers'
import {
  filterSuppliers,
  getBestValues,
  type SupplierFilters,
} from './supplier-filters'

function makeSupplier(
  overrides: Partial<Supplier> & Pick<Supplier, 'id'>,
): Supplier {
  return {
    name: 'Acme Supplies',
    tagline: 'Reliable supplier',
    description: '',
    categories: ['Packaging & Labels'],
    country: 'China',
    city: 'Shenzhen',
    priceIndex: 50,
    moq: 100,
    leadTimeDays: 20,
    rating: 4.5,
    reviews: 10,
    onTimeRate: 90,
    certifications: ['ISO 9001'],
    verified: false,
    founded: 2000,
    employees: '10-50',
    paymentTerms: 'Net 30',
    strengths: [],
    website: 'acme.example.com',
    email: 'sales@acme.example.com',
    phone: '+1 000 000 0000',
    ...overrides,
  }
}

const alpha = makeSupplier({
  id: 'alpha',
  name: 'Alpha Packaging',
  tagline: 'Eco mailers and boxes',
  categories: ['Packaging & Labels'],
  country: 'China',
  city: 'Shenzhen',
  priceIndex: 20,
  moq: 500,
  leadTimeDays: 18,
  rating: 4.6,
  onTimeRate: 94,
  certifications: ['ISO 9001', 'FSC'],
  verified: true,
})

const beta = makeSupplier({
  id: 'beta',
  name: 'Beta Electronics',
  tagline: 'Consumer devices',
  categories: ['Electronics & Accessories'],
  country: 'Taiwan',
  city: 'Taipei',
  priceIndex: 40,
  moq: 100,
  leadTimeDays: 25,
  rating: 4.9,
  onTimeRate: 99,
  certifications: ['CE', 'RoHS'],
  verified: true,
})

const gamma = makeSupplier({
  id: 'gamma',
  name: 'Gamma Goods',
  tagline: 'Affordable packaging',
  categories: ['Packaging & Labels'],
  country: 'Vietnam',
  city: 'Ho Chi Minh City',
  priceIndex: 30,
  moq: 50,
  leadTimeDays: 12,
  rating: 4.2,
  onTimeRate: 88,
  certifications: ['FSC'],
  verified: false,
})

const delta = makeSupplier({
  id: 'delta',
  name: 'Delta Precision',
  tagline: 'Precision electronics',
  categories: ['Electronics & Accessories'],
  country: 'Germany',
  city: 'Stuttgart',
  priceIndex: 60,
  moq: 250,
  leadTimeDays: 30,
  rating: 4.8,
  onTimeRate: 97,
  certifications: ['ISO 9001'],
  verified: false,
})

const suppliers = [alpha, beta, gamma, delta]

const baseFilters: SupplierFilters = {
  query: '',
  categories: [],
  country: 'All',
  maxLeadTime: 35,
  minRating: 0,
  certifications: [],
  verifiedOnly: false,
  sort: 'recommended',
}

function ids(result: Supplier[]) {
  return result.map((supplier) => supplier.id)
}

describe('filterSuppliers', () => {
  it('returns every supplier with default filters', () => {
    expect(filterSuppliers(suppliers, baseFilters)).toHaveLength(
      suppliers.length,
    )
  })

  it('does not mutate the input array', () => {
    const original = ids(suppliers)
    filterSuppliers(suppliers, { ...baseFilters, sort: 'price' })
    expect(ids(suppliers)).toEqual(original)
  })

  it('matches the query against name, tagline, country, and categories', () => {
    expect(ids(filterSuppliers(suppliers, { ...baseFilters, query: 'alpha' }))).toEqual([
      'alpha',
    ])
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, query: 'eco mailers' })),
    ).toEqual(['alpha'])
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, query: 'taiwan' })),
    ).toEqual(['beta'])
    expect(
      ids(
        filterSuppliers(suppliers, {
          ...baseFilters,
          query: '  ELECTRONICS ',
        }),
      ),
    ).toEqual(['beta', 'delta'])
  })

  it('filters by category', () => {
    expect(
      ids(
        filterSuppliers(suppliers, {
          ...baseFilters,
          categories: ['Packaging & Labels'],
        }),
      ),
    ).toEqual(['alpha', 'gamma'])
  })

  it('filters by country', () => {
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, country: 'China' })),
    ).toEqual(['alpha'])
  })

  it('filters by maximum lead time', () => {
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, maxLeadTime: 18 })),
    ).toEqual(['alpha', 'gamma'])
  })

  it('filters by minimum rating', () => {
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, minRating: 4.8 })),
    ).toEqual(['beta', 'delta'])
  })

  it('requires every selected certification', () => {
    expect(
      ids(
        filterSuppliers(suppliers, {
          ...baseFilters,
          certifications: ['FSC'],
        }),
      ),
    ).toEqual(['alpha', 'gamma'])
    expect(
      ids(
        filterSuppliers(suppliers, {
          ...baseFilters,
          certifications: ['FSC', 'ISO 9001'],
        }),
      ),
    ).toEqual(['alpha'])
  })

  it('filters to verified suppliers only', () => {
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, verifiedOnly: true })),
    ).toEqual(['beta', 'alpha'])
  })

  it('combines filters', () => {
    expect(
      ids(
        filterSuppliers(suppliers, {
          ...baseFilters,
          country: 'China',
          verifiedOnly: true,
          sort: 'price',
        }),
      ),
    ).toEqual(['alpha'])
  })

  it('sorts by price, lead time, rating, and moq', () => {
    expect(ids(filterSuppliers(suppliers, { ...baseFilters, sort: 'price' }))).toEqual([
      'alpha',
      'gamma',
      'beta',
      'delta',
    ])
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, sort: 'leadTime' })),
    ).toEqual(['gamma', 'alpha', 'beta', 'delta'])
    expect(
      ids(filterSuppliers(suppliers, { ...baseFilters, sort: 'rating' })),
    ).toEqual(['beta', 'delta', 'alpha', 'gamma'])
    expect(ids(filterSuppliers(suppliers, { ...baseFilters, sort: 'moq' }))).toEqual([
      'gamma',
      'beta',
      'delta',
      'alpha',
    ])
  })

  it('sorts recommended by verified first, then rating', () => {
    expect(ids(filterSuppliers(suppliers, baseFilters))).toEqual([
      'beta',
      'alpha',
      'delta',
      'gamma',
    ])
  })
})

describe('getBestValues', () => {
  it('returns nulls for an empty comparison', () => {
    expect(getBestValues([])).toEqual({
      bestPrice: null,
      bestMoq: null,
      bestLeadTime: null,
      bestRating: null,
      bestOnTime: null,
    })
  })

  it('computes the best value for each metric', () => {
    expect(getBestValues(suppliers)).toEqual({
      bestPrice: 20,
      bestMoq: 50,
      bestLeadTime: 12,
      bestRating: 4.9,
      bestOnTime: 99,
    })
  })
})
