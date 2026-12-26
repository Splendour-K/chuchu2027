import editorialPeriodBank from './assets/images/editorial_period_bank_1798196230295.jpg'
import type { RegionPricingMap } from './region'

export const photos = {
  tamponsMedium: [
    '/assets/aistudio/Tampons_2aebc82d.jpg',
    1080,
    1080,
    'ChuChu Softies Tampons – Medium (pink), pack of 20',
  ],
  tamponsLarge: [
    '/assets/aistudio/Tampons_super_heavy_flow_dcb87bf7.jpg',
    1080,
    1080,
    'ChuChu Softies Tampons – Large (green), Super Heavy Flow, pack of 20',
  ],
  menstrualPants: [
    '/assets/aistudio/Menstrual_pants_bfea0a4f.jpg',
    1080,
    1080,
    'ChuChu Softies Disposable Menstrual Pants, pack of 20',
  ],
  pantsPadsBundle: [
    '/assets/aistudio/Pants_plus_pads_bundle_7368c187.jpg',
    1080,
    1080,
    'ChuChu Softies Pants + Pads Bundle: 20 disposable menstrual pants plus 10 sanitary pads',
  ],
  pads300mm: [
    '/assets/aistudio/_300mm_sanitary_pads_cb689215.png',
    1080,
    1080,
    'ChuChu Softies Sanitary Pads – 300mm, 8 + 2 free (10 per pack)',
  ],
  pads360mm: [
    '/assets/aistudio/360mm_sanitary_pads_a002c51f.png',
    1080,
    1080,
    'ChuChu Softies Sanitary Pads – 360mm extra long, 8 + 2 free (10 per pack)',
  ],
  periodBank: [
    editorialPeriodBank,
    1408,
    768,
    'Sunlit studio worktable with folded cloth pads, natural linen swatches, and Period Bank Canada care boxes',
  ],
  tribeOverhead: [
    '/assets/media/tribe_overhead.jpg',
    1080,
    1440,
    'Four smiling Softy Tribe friends in pink and denim looking up while holding ChuChu Softies packs',
  ],
  tribePicnic: [
    '/assets/media/tribe_picnic.jpg',
    1080,
    1440,
    'Three friends laughing on a white picnic blanket with a pink basket of ChuChu Softies packs',
  ],
  tribeDuo: [
    '/assets/media/tribe_duo.jpg',
    1080,
    1440,
    'Two smiling friends holding ChuChu Softies packs in golden afternoon sunlight',
  ],
  tribeRaise: [
    '/assets/media/tribe_raise.jpg',
    1080,
    1440,
    'Hands raising ChuChu Softies packs toward a clear blue sky',
  ],
  portraitPink: [
    '/assets/media/portrait_pink.jpg',
    1080,
    1440,
    'Woman in a bright pink hijab holding a ChuChu Softies sanitary pad pack outdoors',
  ],
  tribeStairs: [
    '/assets/media/tribe_stairs.jpg',
    1080,
    1440,
    'Softy Tribe friends walking up sunlit stone stairs carrying a pink ChuChu Softies basket',
  ],
  portraitWall1: [
    '/assets/media/portrait_wall_1.jpg',
    1080,
    1440,
    'Editorial portrait framed by hands holding ChuChu Softies packs against a warm limestone wall',
  ],
  portraitWall2: [
    '/assets/media/portrait_wall_2.jpg',
    1080,
    1440,
    'Editorial side-profile portrait surrounded by ChuChu Softies packs against warm stone',
  ],
} as const

export const mediaVideos = {
  productShowcase: {
    src: '/assets/media/product_showcase.mp4',
    poster: '/assets/media/product_showcase_poster.jpg',
    label: 'Close-up showcase of ISO-certified ChuChu Softies sanitary pad packaging',
  },
  basketWalk: {
    src: '/assets/media/basket_walk.mp4',
    poster: '/assets/media/basket_walk_poster.jpg',
    label: 'Softy Queen gift boxes prepared by the ChuChu Softies team',
  },
  picnicGathering: {
    src: '/assets/media/picnic_gathering.mp4',
    poster: '/assets/media/picnic_gathering_poster.jpg',
    label: 'ChuChu Softies pack held outdoors showing odour-free, infection-free, super-absorbent care',
  },
  brandStory: {
    src: '/assets/media/brand_story.mp4',
    poster: '/assets/media/brand_story_poster.jpg',
    label: 'Behind the scenes surprising the ChuChu Softies photoshoot team',
  },
} as const

export type Frame = keyof typeof photos

export type CategoryLine = 'Tampons' | 'Menstrual pants' | 'Sanitary pads' | 'Bundles'

export type InventoryStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'coming_soon'

export type Product = {
  id: string
  name: string
  line: CategoryLine
  packContents: string
  optionLabel: string
  optionValue: string
  /** Per-country pricing managed via the future admin dashboard (null = pending entry) */
  pricing: RegionPricingMap
  priceUnit: string
  inventoryStatus: InventoryStatus
  stockQty?: number
  featured?: boolean
  sortOrder: number
  description: string
  detail: string
  sizes: string[]
  variantLabel: string
  sizeNote?: string
  image: string
  alt: string
  frame: Frame
  tags: string
  relatedIds: string[]
}

export const upcomingLines = [
  { name: 'Diapers', note: 'Coming soon — message us on WhatsApp for launch updates.' },
  { name: 'Panty liners', note: 'Coming soon — message us on WhatsApp for launch updates.' },
] as const

export const pieces: Product[] = [
  {
    id: 'tampons-medium',
    name: 'Tampons – Medium (pink)',
    line: 'Tampons',
    packContents: '20 tampons',
    optionLabel: 'Option',
    optionValue: 'Medium (colour code: pink)',
    pricing: {
      NG: { price: 8300 },
      GH: { price: null },
    },
    priceUnit: 'per pack',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 1,
    description:
      'Run errands, hit the gym, go out with friends: our medium tampons keep you free and confident on your everyday flow days. 20 in a pack, so your whole cycle is covered.',
    detail:
      'Pack contains 20 tampons. Ultra-soft cotton cover with reliable leak protection for everyday flow days. Colour code: pink.',
    sizes: ['Medium (pink)'],
    variantLabel: 'Option',
    image: '/assets/aistudio/Tampons_2aebc82d.jpg',
    alt: 'ChuChu Softies Tampons – Medium (pink), 20 per pack',
    frame: 'tamponsMedium',
    tags: 'tampon tampons medium pink 20 everyday flow cotton',
    relatedIds: ['tampons-large', 'pads-300mm', 'pants-pads-bundle'],
  },
  {
    id: 'tampons-large',
    name: 'Tampons – Large (green)',
    line: 'Tampons',
    packContents: '20 tampons',
    optionLabel: 'Option',
    optionValue: 'Large (colour code: green)',
    pricing: {
      NG: { price: 8300 },
      GH: { price: null },
    },
    priceUnit: 'per pack',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 2,
    description:
      "Heavy day? Don't slow down. Our large tampons give you the extra protection you need to keep going without worrying. 20 in every pack.",
    detail:
      'Pack contains 20 tampons. Super heavy flow absorbency with ultra-soft cotton cover and all-day freshness. Colour code: green.',
    sizes: ['Large (green)'],
    variantLabel: 'Option',
    image: '/assets/aistudio/Tampons_super_heavy_flow_dcb87bf7.jpg',
    alt: 'ChuChu Softies Tampons – Large (green), Super Heavy Flow, 20 per pack',
    frame: 'tamponsLarge',
    tags: 'tampon tampons large green super heavy flow 20',
    relatedIds: ['tampons-medium', 'pads-360mm', 'menstrual-pants'],
  },
  {
    id: 'menstrual-pants',
    name: 'Menstrual Pants – Pack of 20',
    line: 'Menstrual pants',
    packContents: '20 disposable menstrual pants',
    optionLabel: 'Size options',
    optionValue: 'Small (S), Large (L), Extra Large (XL)',
    pricing: {
      NG: { price: 13500 },
      GH: { price: null },
    },
    priceUnit: 'per pack',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 3,
    description:
      'Slip them on like your regular underwear and sleep through the night without a second thought. No shifting pads, no stained sheets. Pick your size and stock up with 20.',
    detail:
      'Pack contains 20 disposable menstrual pants with 360° leak guard and soft cotton feel. Same price for all sizes: Small (S), Large (L), and Extra Large (XL).',
    sizes: ['S', 'L', 'XL'],
    variantLabel: 'Size (same price for all sizes)',
    sizeNote:
      'Note: Some Menstrual Pantier boxes show S (95), M (100), L (105) printed on the pack. Confirm your exact fit on WhatsApp when ordering if you are between sizes.',
    image: '/assets/aistudio/Menstrual_pants_bfea0a4f.jpg',
    alt: 'ChuChu Softies Disposable Menstrual Pants – Bulk pack of 20',
    frame: 'menstrualPants',
    tags: 'menstrual pants panties disposable 20 overnight leak guard underwear bulk',
    relatedIds: ['pants-pads-bundle', 'pads-360mm', 'tampons-large'],
  },
  {
    id: 'pants-pads-bundle',
    name: 'Pants + Pads Bundle',
    line: 'Bundles',
    packContents: '20 disposable menstrual pants + 10 sanitary pads',
    optionLabel: 'Size options (pants)',
    optionValue: 'Small (S), Large (L), Extra Large (XL)',
    pricing: {
      NG: { price: 15450, compareAt: 15900 },
      GH: { price: null, compareAt: null },
    },
    priceUnit: 'per bundle',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 4,
    description:
      'Your whole period sorted in one order: pants for nights and heavy days, pads for everything in between. The easy way for the Softy Tribe to stock up. Choose your pants size at checkout.',
    detail:
      'Bundle contains 20 disposable menstrual pants + 10 sanitary pads at one discounted bundle price. Same price for all pants sizes.',
    sizes: ['S', 'L', 'XL'],
    variantLabel: 'Pants size (same price for all sizes)',
    sizeNote:
      'Note: Some Menstrual Pantier boxes show S (95), M (100), L (105) printed on the pack. Confirm your exact fit on WhatsApp when ordering if you are between sizes.',
    image: '/assets/aistudio/Pants_plus_pads_bundle_7368c187.jpg',
    alt: 'ChuChu Softies Pants + Pads Bundle: 20 disposable menstrual pants and 10 sanitary pads',
    frame: 'pantsPadsBundle',
    tags: 'bundle pants pads softy tribe 20 10 combo kit pack',
    relatedIds: ['menstrual-pants', 'pads-300mm', 'pads-360mm'],
  },
  {
    id: 'pads-300mm',
    name: 'Sanitary Pads – 300mm',
    line: 'Sanitary pads',
    packContents: '10 sanitary pads (8 + 2 free)',
    optionLabel: 'Length',
    optionValue: '300mm',
    pricing: {
      NG: { price: 2400 },
      GH: { price: null },
    },
    priceUnit: 'per pack',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 5,
    description:
      'Soft, comfortable everyday protection that stays put while you get on with your day. Say goodbye to short pads that give up halfway. 10 in a pack.',
    detail:
      'Pack contains 10 ultra-thin sanitary pads (8 + 2 free pads). 300mm length with wings that hug you tight.',
    sizes: ['300mm · 10 per pack'],
    variantLabel: 'Pack',
    image: '/assets/aistudio/_300mm_sanitary_pads_cb689215.png',
    alt: 'ChuChu Softies Sanitary Pads – 300mm, 8 + 2 free pads (10 per pack)',
    frame: 'pads300mm',
    tags: 'sanitary pads 300mm 10 everyday wings ultra thin free',
    relatedIds: ['pads-360mm', 'pants-pads-bundle', 'tampons-medium'],
  },
  {
    id: 'pads-360mm',
    name: 'Sanitary Pads – 360mm',
    line: 'Sanitary pads',
    packContents: '10 sanitary pads (8 + 2 free)',
    optionLabel: 'Length',
    optionValue: '360mm (extra long)',
    pricing: {
      NG: { price: 2400 },
      GH: { price: null },
    },
    priceUnit: 'per pack',
    inventoryStatus: 'in_stock',
    featured: true,
    sortOrder: 6,
    description:
      'Extra length for heavy days and long nights, so you can sleep, sit and move without worrying about leaks at the back. 10 in a pack.',
    detail:
      'Pack contains 10 ultra-thin extra-long sanitary pads (8 + 2 free pads). 360mm length with wings that hug you tight for heavy days and long nights.',
    sizes: ['360mm · 10 per pack'],
    variantLabel: 'Pack',
    image: '/assets/aistudio/360mm_sanitary_pads_a002c51f.png',
    alt: 'ChuChu Softies Sanitary Pads – 360mm extra long, 8 + 2 free pads (10 per pack)',
    frame: 'pads360mm',
    tags: 'sanitary pads 360mm extra long heavy night 10 wings ultra thin free',
    relatedIds: ['pads-300mm', 'menstrual-pants', 'pants-pads-bundle'],
  },
]

export const selectPieces = (ids: string[]) =>
  ids.map((id) => product(id)).filter((p): p is Product => Boolean(p))

export const product = (id?: string) => pieces.find((p) => p.id === id)

export const categories = [
  'Shop all',
  'Tampons',
  'Menstrual pants',
  'Sanitary pads',
  'Bundles',
] as const

export const categorySlugs: Record<string, string> = {
  'Shop all': '/shop',
  Tampons: '/shop/tampons',
  'Menstrual pants': '/shop/menstrual-pants',
  'Sanitary pads': '/shop/sanitary-pads',
  Bundles: '/shop/bundles',
}

export const categoryPath = (category: string) => categorySlugs[category] || '/shop'

export const contactInfo = {
  domain: 'chuchusofties.com',
  siteUrl: 'https://chuchusofties.com',
  email: 'info@chuchusofties.com',
  socialsEmail: 'hello@chuchusofties.com',
  socialsCcEmail: 'info@chuchusofties.com',
  googleReviewUrl: 'https://g.page/r/CRMgg3Fpq07LEBM/review',
  phone: '+234 912 986 1697',
  phoneHref: 'tel:+2349129861697',
  whatsappNumber: '2349129861697',
  whatsappHref: 'https://wa.me/2349129861697',
  address: '3rd Avenue, Gwarinpa, Opposite Tastia Restaurant (Tipper Garage Market), FCT, Abuja.',
  hours: 'Monday – Friday, 9:00 AM – 5:00 PM (WAT)',
  responseWindow: 'Typical reply within 6 to 24 hours',
  mission:
    'To make menstrual hygiene more accessible to all women by manufacturing high-quality and affordable period care products designed by women for women, because every woman deserves comfy and leak-free periods.',
  vision:
    'To build a period-positive world where no woman or girl misses out on education, work, or daily life because of her period.',
  isoCertification: 'ICR/VC/HM2407152',
  socials: ['Instagram', 'TikTok', 'Facebook', 'LinkedIn'],
} as const

export const socialLinks = [
  {
    id: 'instagram',
    name: 'Instagram',
    handle: '@chuchu_softies',
    href: 'https://www.instagram.com/chuchu_softies/',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handle: '@chuchusofties',
    href: 'https://www.tiktok.com/@chuchusofties',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'ChuChu Softies',
    href: 'https://www.facebook.com/share/1B46xHDy4F/?mibextid=wwXIfr',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    handle: 'ChuChu Softies',
    href: 'https://www.linkedin.com/company/chuchu-softies/',
  },
] as const

export type Partner = {
  name: string
  shortLabel: string
  role: string
  logo: string
  featured?: boolean
}

export const partners: Partner[] = [
  {
    name: 'Mastercard Foundation',
    shortLabel: 'Mastercard Foundation',
    role: 'Health Entrepreneurship cohort & impact support',
    logo: '/assets/partners/mcf-logo.png',
    featured: true,
  },
  {
    name: 'The Coca-Cola Foundation',
    shortLabel: 'Coca-Cola Foundation',
    role: 'Community impact & foundation backer',
    logo: '/assets/partners/cocacola-foundation-logo.png',
    featured: true,
  },
  {
    name: 'African Impact Initiative',
    shortLabel: 'African Impact Initiative',
    role: 'Health challenge winner & investor partner',
    logo: '/assets/partners/aic-logo.png',
    featured: true,
  },
  {
    name: 'Health Innovation Hub (H2i)',
    shortLabel: 'H2i',
    role: 'Health innovation & venture mentorship',
    logo: '/assets/partners/h2i-logo.png',
    featured: true,
  },
  {
    name: 'Global Business School Network',
    shortLabel: 'GBSN',
    role: '2023 Africa Business Concept champions',
    logo: '/assets/partners/gbsn-logo.png',
    featured: true,
  },
  {
    name: 'The Anzisha Prize',
    shortLabel: 'Anzisha Prize',
    role: 'Young African entrepreneur recognition',
    logo: '/assets/partners/anzisha-logo.jpg',
    featured: true,
  },
  {
    name: "3E's 4 Africa",
    shortLabel: "3E's 4 Africa",
    role: 'Climate-conscious startup recognition',
    logo: '/assets/partners/3es-logo.png',
  },
  {
    name: 'AL for Health',
    shortLabel: 'AL for Health',
    role: 'African leadership for health network',
    logo: '/assets/partners/al-for-health-logo.jpg',
  },
  {
    name: 'ICUBE UTM',
    shortLabel: 'ICUBE UTM',
    role: 'Social entrepreneurship & incubator hub',
    logo: '/assets/partners/icube-utm-logo.png',
  },
  {
    name: 'PeopleSense GH',
    shortLabel: 'PeopleSense GH',
    role: 'Ecosystem & talent partner in Ghana',
    logo: '/assets/partners/peoplesense-logo.png',
  },
  {
    name: 'League of Innovators',
    shortLabel: 'LOI',
    role: 'Youth founder accelerator community',
    logo: '/assets/partners/loi-logo.jpg',
  },
  {
    name: 'Blacks in Technology',
    shortLabel: 'BIT',
    role: 'Community & technology network backer',
    logo: '/assets/partners/bit-logo.jpg',
  },
  {
    name: 'Ashesi University',
    shortLabel: 'Ashesi University',
    role: 'Early institutional supporter & campus roots',
    logo: '/assets/partners/ashesi-logo.png',
  },
  {
    name: 'University of Toronto Entrepreneurship',
    shortLabel: 'U of T Entrepreneurship',
    role: 'Venture acceleration & ecosystem support',
    logo: '/assets/partners/ute-logo.png',
  },
  {
    name: 'Nobellum',
    shortLabel: 'Nobellum',
    role: 'Startup backing & innovation ecosystem',
    logo: '/assets/partners/nobellum-logo.webp',
  },
  {
    name: 'CcHUB (Co-Creation Hub)',
    shortLabel: 'CcHUB',
    role: 'Mastercard x CcHUB Venture Fellowship 2026',
    logo: '/assets/partners/cchub-logo.png',
  },
  {
    name: 'Equitech Futures',
    shortLabel: 'Equitech Futures',
    role: 'Supporter & innovation ecosystem partner',
    logo: '/assets/partners/equitech-futures-logo.svg',
  },
  {
    name: 'Rise for the World UK',
    shortLabel: 'Rise for the World UK',
    role: 'Rise Impact Challenge UK 2026',
    logo: '/assets/partners/rise-logo.svg',
  },
]

export const customerReviews = [
  {
    name: 'Habiba',
    location: 'Ghana',
    productId: 'tampons-medium',
    quote:
      'The absorbency, secure fit, and comfort completely changed my period experience. I feel protected and confident every single day.',
  },
  {
    name: 'Deborah',
    location: 'Nigeria',
    productId: 'pads-360mm',
    quote:
      'Affordable, reliable, and built with long wings that actually stay secure without shifting. It gives real peace of mind.',
  },
  {
    name: 'Hannah',
    location: 'Ghana',
    productId: 'menstrual-pants',
    quote:
      'The menstrual pants help prevent nighttime leaks and stained laundry so I can finally sleep soundly through my period.',
  },
] as const

export function searchPieces(query: string) {
  const terms = query
    .toLowerCase()
    .replaceAll(/['’]s\b/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!terms.length) return pieces
  return pieces.filter((p) => {
    const words = [p.name, p.line, p.packContents, p.optionValue, p.tags, p.description, p.detail]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
    return terms.every((term) => words.some((word) => word.startsWith(term)))
  })
}
