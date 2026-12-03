export type Supplier = {
  id: string
  name: string
  tagline: string
  description: string
  categories: string[]
  country: string
  city: string
  priceIndex: number
  moq: number
  leadTimeDays: number
  rating: number
  reviews: number
  onTimeRate: number
  certifications: string[]
  verified: boolean
  founded: number
  employees: string
  paymentTerms: string
  strengths: string[]
  website: string
  email: string
  phone: string
}

export const suppliers: Supplier[] = [
  {
    id: 'novapack-solutions',
    name: 'NovaPack Solutions',
    tagline: 'Custom sustainable packaging at scale',
    description:
      'NovaPack manufactures corrugated boxes, mailers, and retail packaging for growing e-commerce brands. Their Shenzhen facility specialises in low-cost runs with fast tooling turnaround.',
    categories: ['Packaging & Labels'],
    country: 'China',
    city: 'Shenzhen',
    priceIndex: 22,
    moq: 500,
    leadTimeDays: 18,
    rating: 4.6,
    reviews: 214,
    onTimeRate: 94,
    certifications: ['ISO 9001', 'FSC'],
    verified: true,
    founded: 2011,
    employees: '250-500',
    paymentTerms: '30% deposit, 70% on shipment',
    strengths: ['Low unit cost', 'Fast tooling', 'Recycled materials'],
    website: 'novapack.example.com',
    email: 'sales@novapack.example.com',
    phone: '+86 755 000 0000',
  },
  {
    id: 'brightline-electronics',
    name: 'BrightLine Electronics',
    tagline: 'Reliable consumer electronics manufacturing',
    description:
      'BrightLine produces accessories, chargers, and smart home devices with full CE and RoHS compliance. Strong QA process and consistent lead times make them a dependable mid-volume partner.',
    categories: ['Electronics & Accessories'],
    country: 'Taiwan',
    city: 'Taipei',
    priceIndex: 48,
    moq: 100,
    leadTimeDays: 21,
    rating: 4.7,
    reviews: 189,
    onTimeRate: 96,
    certifications: ['ISO 9001', 'CE', 'RoHS'],
    verified: true,
    founded: 2008,
    employees: '500-1000',
    paymentTerms: 'Net 30',
    strengths: ['Strong QA', 'CE certified', 'Consistent quality'],
    website: 'brightline.example.com',
    email: 'hello@brightline.example.com',
    phone: '+886 2 0000 0000',
  },
  {
    id: 'ecowrap-co',
    name: 'EcoWrap Co.',
    tagline: 'Plastic-free packaging from Vietnam',
    description:
      'EcoWrap focuses on compostable mailers, paper tape, and recycled tissue. Great fit for brands marketing sustainability, with competitive pricing at higher volumes.',
    categories: ['Packaging & Labels'],
    country: 'Vietnam',
    city: 'Ho Chi Minh City',
    priceIndex: 18,
    moq: 1000,
    leadTimeDays: 25,
    rating: 4.4,
    reviews: 132,
    onTimeRate: 89,
    certifications: ['FSC', 'ISO 14001'],
    verified: false,
    founded: 2016,
    employees: '100-250',
    paymentTerms: '50% deposit, 50% before shipping',
    strengths: ['Compostable materials', 'Low cost', 'Eco branding'],
    website: 'ecowrap.example.com',
    email: 'orders@ecowrap.example.com',
    phone: '+84 28 0000 0000',
  },
  {
    id: 'atlas-furniture-works',
    name: 'Atlas Furniture Works',
    tagline: 'Contract-grade furniture, built to last',
    description:
      'Atlas supplies office and retail furniture with solid wood and powder-coated steel. Competitive mid-range pricing with EU-based production and shorter freight times.',
    categories: ['Furniture'],
    country: 'Poland',
    city: 'Wrocław',
    priceIndex: 55,
    moq: 50,
    leadTimeDays: 30,
    rating: 4.5,
    reviews: 97,
    onTimeRate: 92,
    certifications: ['FSC', 'ISO 9001'],
    verified: true,
    founded: 2004,
    employees: '250-500',
    paymentTerms: 'Net 45',
    strengths: ['Durable build', 'EU production', 'Custom finishes'],
    website: 'atlasfurniture.example.com',
    email: 'b2b@atlasfurniture.example.com',
    phone: '+48 71 000 0000',
  },
  {
    id: 'orbit-accessories',
    name: 'Orbit Accessories',
    tagline: 'High-volume phone and laptop accessories',
    description:
      'Orbit specialises in cases, cables, and stands with quick sampling and aggressive pricing. Ideal for retailers that need fast replenishment and broad SKU coverage.',
    categories: ['Electronics & Accessories'],
    country: 'China',
    city: 'Dongguan',
    priceIndex: 30,
    moq: 200,
    leadTimeDays: 16,
    rating: 4.3,
    reviews: 268,
    onTimeRate: 90,
    certifications: ['CE', 'RoHS'],
    verified: true,
    founded: 2013,
    employees: '250-500',
    paymentTerms: '30% deposit, 70% on shipment',
    strengths: ['Fast lead time', 'Wide SKU range', 'Low MOQ'],
    website: 'orbitaccessories.example.com',
    email: 'sales@orbitaccessories.example.com',
    phone: '+86 769 000 0000',
  },
  {
    id: 'loom-and-thread',
    name: 'Loom & Thread',
    tagline: 'Organic textiles and apparel sourcing',
    description:
      'Loom & Thread works with GOTS-certified mills across India to supply organic cotton basics, home textiles, and private-label apparel with transparent traceability.',
    categories: ['Textiles & Apparel'],
    country: 'India',
    city: 'Tiruppur',
    priceIndex: 26,
    moq: 300,
    leadTimeDays: 24,
    rating: 4.6,
    reviews: 156,
    onTimeRate: 91,
    certifications: ['GOTS', 'OEKO-TEX'],
    verified: true,
    founded: 2009,
    employees: '500-1000',
    paymentTerms: 'Net 30',
    strengths: ['Organic certified', 'Traceable supply', 'Private label'],
    website: 'loomthread.example.com',
    email: 'hello@loomthread.example.com',
    phone: '+91 421 000 0000',
  },
  {
    id: 'meridian-office-co',
    name: 'Meridian Office Co.',
    tagline: 'Everyday office supplies, delivered fast',
    description:
      'A US-based distributor of stationery, paper, and breakroom essentials. Higher price point but excellent reliability, domestic shipping, and no import overhead.',
    categories: ['Office Supplies'],
    country: 'United States',
    city: 'Columbus, OH',
    priceIndex: 72,
    moq: 25,
    leadTimeDays: 7,
    rating: 4.8,
    reviews: 341,
    onTimeRate: 98,
    certifications: ['ISO 9001'],
    verified: true,
    founded: 1998,
    employees: '100-250',
    paymentTerms: 'Net 15',
    strengths: ['Fast domestic shipping', 'Low MOQ', 'High reliability'],
    website: 'meridianoffice.example.com',
    email: 'orders@meridianoffice.example.com',
    phone: '+1 614 000 0000',
  },
  {
    id: 'halcyon-beauty-labs',
    name: 'Halcyon Beauty Labs',
    tagline: 'GMP skincare and cosmetic manufacturing',
    description:
      'Halcyon formulates and fills private-label skincare with GMP and ISO 22716 certification. Strong R&D support for retailers launching their own beauty lines.',
    categories: ['Health & Beauty'],
    country: 'South Korea',
    city: 'Seoul',
    priceIndex: 60,
    moq: 500,
    leadTimeDays: 28,
    rating: 4.5,
    reviews: 118,
    onTimeRate: 93,
    certifications: ['GMP', 'ISO 22716'],
    verified: true,
    founded: 2010,
    employees: '100-250',
    paymentTerms: '50% deposit, 50% on shipment',
    strengths: ['In-house R&D', 'Private label', 'GMP compliant'],
    website: 'halcyonbeauty.example.com',
    email: 'partners@halcyonbeauty.example.com',
    phone: '+82 2 0000 0000',
  },
  {
    id: 'terra-fibre',
    name: 'Terra Fibre',
    tagline: 'Recycled fibres and sustainable fabrics',
    description:
      'Terra Fibre supplies recycled cotton and polyester blends from Turkey. A good balance of price and sustainability with flexible order quantities.',
    categories: ['Textiles & Apparel'],
    country: 'Turkey',
    city: 'Bursa',
    priceIndex: 33,
    moq: 250,
    leadTimeDays: 20,
    rating: 4.2,
    reviews: 74,
    onTimeRate: 87,
    certifications: ['GRS', 'OEKO-TEX'],
    verified: false,
    founded: 2015,
    employees: '100-250',
    paymentTerms: 'Net 30',
    strengths: ['Recycled fibres', 'Flexible MOQ', 'Mid-range pricing'],
    website: 'terrafibre.example.com',
    email: 'sales@terrafibre.example.com',
    phone: '+90 224 000 0000',
  },
  {
    id: 'pulse-components',
    name: 'Pulse Components',
    tagline: 'Precision electronics from Germany',
    description:
      'Pulse builds premium electronic components and connectors with rigorous testing. Highest reliability in the catalogue, at a premium price and longer onboarding.',
    categories: ['Electronics & Accessories'],
    country: 'Germany',
    city: 'Stuttgart',
    priceIndex: 78,
    moq: 50,
    leadTimeDays: 12,
    rating: 4.9,
    reviews: 203,
    onTimeRate: 99,
    certifications: ['ISO 9001', 'CE', 'RoHS'],
    verified: true,
    founded: 2001,
    employees: '500-1000',
    paymentTerms: 'Net 60',
    strengths: ['Highest reliability', 'Precision engineering', 'EU compliance'],
    website: 'pulsecomponents.example.com',
    email: 'sales@pulsecomponents.example.com',
    phone: '+49 711 000 0000',
  },
  {
    id: 'crate-and-carton',
    name: 'Crate & Carton',
    tagline: 'Fast-turn packaging from the USA',
    description:
      'Crate & Carton produces shipping boxes and retail cartons domestically. Slightly higher cost but minimal lead time makes it ideal for urgent or seasonal restocks.',
    categories: ['Packaging & Labels'],
    country: 'United States',
    city: 'Dallas, TX',
    priceIndex: 65,
    moq: 100,
    leadTimeDays: 5,
    rating: 4.7,
    reviews: 162,
    onTimeRate: 97,
    certifications: ['FSC', 'ISO 9001'],
    verified: true,
    founded: 1995,
    employees: '100-250',
    paymentTerms: 'Net 30',
    strengths: ['Fastest lead time', 'Domestic shipping', 'FSC certified'],
    website: 'crateandcarton.example.com',
    email: 'orders@crateandcarton.example.com',
    phone: '+1 214 000 0000',
  },
  {
    id: 'sable-home',
    name: 'Sable Home',
    tagline: 'Affordable home and decor furniture',
    description:
      'Sable Home manufactures flat-pack home furniture for retail distribution. Competitive pricing and solid quality control, with longer ocean freight timelines.',
    categories: ['Furniture'],
    country: 'Malaysia',
    city: 'Penang',
    priceIndex: 40,
    moq: 40,
    leadTimeDays: 22,
    rating: 4.3,
    reviews: 88,
    onTimeRate: 88,
    certifications: ['FSC'],
    verified: false,
    founded: 2012,
    employees: '250-500',
    paymentTerms: '30% deposit, 70% on shipment',
    strengths: ['Low MOQ', 'Flat-pack efficiency', 'Competitive price'],
    website: 'sablehome.example.com',
    email: 'export@sablehome.example.com',
    phone: '+60 4 000 0000',
  },
]

export const categories = Array.from(
  new Set(suppliers.flatMap((supplier) => supplier.categories)),
).sort()

export const countries = Array.from(
  new Set(suppliers.map((supplier) => supplier.country)),
).sort()

export const certifications = Array.from(
  new Set(suppliers.flatMap((supplier) => supplier.certifications)),
).sort()

export function getSupplier(id: string) {
  return suppliers.find((supplier) => supplier.id === id)
}

export function priceLevel(priceIndex: number) {
  if (priceIndex < 35) return 'Low'
  if (priceIndex < 65) return 'Medium'
  return 'High'
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value)
}
