import { describe, expect, it } from 'vitest'
import {
  defaultExplorerState,
  parseExplorerState,
  toSearchParams,
  type ExplorerState,
} from './filter-params'

const fullState: ExplorerState = {
  query: 'recycled boxes',
  categories: ['Packaging & Labels', 'Textiles & Apparel'],
  country: 'China',
  maxLeadTime: 20,
  minRating: 4.5,
  certifications: ['FSC', 'ISO 9001'],
  verifiedOnly: true,
  sort: 'rating',
  compare: ['alpha', 'beta'],
}

describe('parseExplorerState', () => {
  it('returns defaults for empty params', () => {
    expect(parseExplorerState(new URLSearchParams())).toEqual(
      defaultExplorerState,
    )
  })

  it('parses every supported param', () => {
    const params = new URLSearchParams({
      q: 'recycled boxes',
      category: 'Packaging & Labels,Textiles & Apparel',
      country: 'China',
      lead: '20',
      rating: '4.5',
      cert: 'FSC,ISO 9001',
      verified: '1',
      sort: 'rating',
      compare: 'alpha,beta',
    })

    expect(parseExplorerState(params)).toEqual(fullState)
  })

  it('ignores empty list entries and trims values', () => {
    const parsed = parseExplorerState(
      new URLSearchParams({ category: 'A, , B ', cert: ',FSC,' }),
    )

    expect(parsed.categories).toEqual(['A', 'B'])
    expect(parsed.certifications).toEqual(['FSC'])
  })

  it('clamps numeric ranges and falls back on invalid values', () => {
    expect(parseExplorerState(new URLSearchParams({ lead: '100' })).maxLeadTime).toBe(35)
    expect(parseExplorerState(new URLSearchParams({ lead: '1' })).maxLeadTime).toBe(5)
    expect(parseExplorerState(new URLSearchParams({ lead: 'nope' })).maxLeadTime).toBe(35)
    expect(parseExplorerState(new URLSearchParams({ rating: '9' })).minRating).toBe(5)
    expect(parseExplorerState(new URLSearchParams({ rating: '-3' })).minRating).toBe(0)
  })

  it('falls back to the recommended sort for unknown values', () => {
    expect(
      parseExplorerState(new URLSearchParams({ sort: 'unknown' })).sort,
    ).toBe('recommended')
  })

  it('limits comparison to four suppliers', () => {
    const parsed = parseExplorerState(
      new URLSearchParams({ compare: 'a,b,c,d,e' }),
    )
    expect(parsed.compare).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('toSearchParams', () => {
  it('omits default values', () => {
    expect(toSearchParams(defaultExplorerState).toString()).toBe('')
  })

  it('serializes every non-default value', () => {
    const params = toSearchParams(fullState)

    expect(params.get('q')).toBe('recycled boxes')
    expect(params.get('category')).toBe('Packaging & Labels,Textiles & Apparel')
    expect(params.get('country')).toBe('China')
    expect(params.get('lead')).toBe('20')
    expect(params.get('rating')).toBe('4.5')
    expect(params.get('cert')).toBe('FSC,ISO 9001')
    expect(params.get('verified')).toBe('1')
    expect(params.get('sort')).toBe('rating')
    expect(params.get('compare')).toBe('alpha,beta')
  })

  it('round-trips with parseExplorerState', () => {
    expect(parseExplorerState(toSearchParams(fullState))).toEqual(fullState)
  })

  it('sorts list values for stable URLs', () => {
    const params = toSearchParams({
      ...defaultExplorerState,
      categories: ['Textiles & Apparel', 'Packaging & Labels'],
      certifications: ['ISO 9001', 'FSC'],
    })

    expect(params.get('category')).toBe('Packaging & Labels,Textiles & Apparel')
    expect(params.get('cert')).toBe('FSC,ISO 9001')
  })
})
