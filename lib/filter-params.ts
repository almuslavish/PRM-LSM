import type { SortKey, SupplierFilters } from './supplier-filters'

export type ExplorerState = SupplierFilters & {
  compare: string[]
}

const sortKeys: SortKey[] = [
  'recommended',
  'price',
  'leadTime',
  'rating',
  'moq',
]

export const defaultExplorerState: ExplorerState = {
  query: '',
  categories: [],
  country: 'All',
  maxLeadTime: 35,
  minRating: 0,
  certifications: [],
  verifiedOnly: false,
  sort: 'recommended',
  compare: [],
}

function readList(params: URLSearchParams, key: string) {
  const value = params.get(key)
  if (!value) return []
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function readNumber(
  value: string | null,
  fallback: number,
  min: number,
  max: number,
) {
  if (value === null) return fallback
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export function parseExplorerState(params: URLSearchParams): ExplorerState {
  const sortParam = params.get('sort')

  return {
    query: params.get('q') ?? '',
    categories: readList(params, 'category'),
    country: params.get('country') || 'All',
    maxLeadTime: readNumber(params.get('lead'), 35, 5, 35),
    minRating: readNumber(params.get('rating'), 0, 0, 5),
    certifications: readList(params, 'cert'),
    verifiedOnly: params.get('verified') === '1',
    sort:
      sortParam && sortKeys.includes(sortParam as SortKey)
        ? (sortParam as SortKey)
        : 'recommended',
    compare: readList(params, 'compare').slice(0, 4),
  }
}

export function toSearchParams(state: ExplorerState): URLSearchParams {
  const params = new URLSearchParams()
  const query = state.query.trim()

  if (query) params.set('q', query)
  if (state.categories.length) {
    params.set('category', [...state.categories].sort().join(','))
  }
  if (state.country !== 'All') params.set('country', state.country)
  if (state.maxLeadTime !== 35) params.set('lead', String(state.maxLeadTime))
  if (state.minRating) params.set('rating', String(state.minRating))
  if (state.certifications.length) {
    params.set('cert', [...state.certifications].sort().join(','))
  }
  if (state.verifiedOnly) params.set('verified', '1')
  if (state.sort !== 'recommended') params.set('sort', state.sort)
  if (state.compare.length) params.set('compare', state.compare.join(','))

  return params
}
