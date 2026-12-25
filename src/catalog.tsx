import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { pieces as fallbackPieces, type CategoryLine, type Product } from './collection'
import { isSafeMediaUrl, isSupabaseConfigured, supabase, type DbProduct } from './supabase'

export type CatalogSource = 'supabase' | 'fallback'

type CatalogContextValue = {
  products: Product[]
  loading: boolean
  error: string | null
  source: CatalogSource
  refreshCatalog: () => Promise<void>
  findProduct: (id?: string) => Product | undefined
  searchProducts: (query: string) => Product[]
  selectProductsByIds: (ids: string[]) => Product[]
}

const CatalogContext = createContext<CatalogContextValue | null>(null)

function inferCategory(name: string): CategoryLine {
  const lower = name.toLowerCase()
  if (lower.includes('bundle') || (lower.includes('pants') && lower.includes('pad'))) return 'Bundles'
  if (lower.includes('tampon')) return 'Tampons'
  if (lower.includes('pant')) return 'Menstrual pants'
  return 'Sanitary pads'
}

function matchFallbackByName(rowName: string): Product | undefined {
  const normalized = rowName.trim().toLowerCase()
  return fallbackPieces.find(
    (p) =>
      p.name.toLowerCase() === normalized ||
      normalized.includes(p.id.replaceAll('-', ' ')) ||
      (p.id === 'tampons-medium' && normalized.includes('tampon') && normalized.includes('medium')) ||
      (p.id === 'tampons-large' && normalized.includes('tampon') && normalized.includes('large')) ||
      (p.id === 'pads-300mm' && normalized.includes('300mm')) ||
      (p.id === 'pads-360mm' && normalized.includes('360mm')) ||
      (p.id === 'pants-pads-bundle' && normalized.includes('bundle')) ||
      (p.id === 'menstrual-pants' &&
        normalized.includes('menstrual pant') &&
        !normalized.includes('bundle')),
  )
}

function mapDbProductToStoreProduct(row: DbProduct, index: number): Product {
  const matched = matchFallbackByName(row.name)
  const numericPrice = Number(row.price)
  const safePrice = Number.isFinite(numericPrice) && numericPrice >= 0 ? numericPrice : null
  const numericGhs =
    row.price_ghs !== null && row.price_ghs !== undefined ? Number(row.price_ghs) : Number.NaN
  const safeGhsPrice = Number.isFinite(numericGhs) && numericGhs >= 0 ? numericGhs : null
  const safeImage = isSafeMediaUrl(row.image_url || '')
    ? row.image_url.trim()
    : matched?.image || '/assets/aistudio/_300mm_sanitary_pads_cb689215.png'

  const rawCat = row.category?.trim()
  const resolvedLine: CategoryLine =
    rawCat === 'Tampons' ||
    rawCat === 'Menstrual pants' ||
    rawCat === 'Sanitary pads' ||
    rawCat === 'Bundles'
      ? rawCat
      : matched?.line || inferCategory(row.name || '')

  return {
    id: row.id,
    name: row.name?.trim() || 'ChuChu Softies Product',
    line: resolvedLine,
    packContents: matched?.packContents || 'Retail pack',
    optionLabel: matched?.optionLabel || 'Option',
    optionValue: matched?.optionValue || 'Standard',
    pricing: {
      NG: {
        price: safePrice,
        compareAt: matched?.pricing.NG.compareAt ?? null,
      },
      GH: {
        price: safeGhsPrice,
      },
    },
    priceUnit: matched?.priceUnit || 'per pack',
    inventoryStatus: row.in_stock ? 'in_stock' : 'out_of_stock',
    featured: matched?.featured ?? false,
    sortOrder: matched?.sortOrder ?? index + 10,
    description: row.description?.trim() || matched?.description || '',
    detail: matched?.detail || row.description?.trim() || 'ChuChu Softies period care essential.',
    sizes: matched?.sizes || ['Standard'],
    variantLabel: matched?.variantLabel || 'Option',
    sizeNote: matched?.sizeNote,
    image: safeImage,
    alt: row.name?.trim() || matched?.alt || 'ChuChu Softies product',
    frame: matched?.frame || 'pads300mm',
    tags: `${matched?.tags || ''} ${row.name || ''} ${row.description || ''}`.toLowerCase(),
    relatedIds: matched?.relatedIds || [],
  }
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(fallbackPieces)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<CatalogSource>('fallback')

  const refreshCatalog = useCallback(async () => {
    if (!supabase) {
      setProducts(fallbackPieces)
      setSource('fallback')
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      let rows: DbProduct[] = []
      const extRes = await supabase
        .from('products')
        .select('id, name, price, description, image_url, in_stock, category, price_ghs')
        .order('name', { ascending: true })

      if (!extRes.error) {
        rows = (extRes.data || []) as DbProduct[]
      } else {
        const coreRes = await supabase
          .from('products')
          .select('id, name, price, description, image_url, in_stock')
          .order('name', { ascending: true })
        if (coreRes.error) throw coreRes.error
        rows = (coreRes.data || []) as DbProduct[]
      }

      if (rows.length > 0) {
        const mapped = rows
          .map((row, idx) => mapDbProductToStoreProduct(row, idx))
          .sort((a, b) => a.sortOrder - b.sortOrder)
        setProducts(mapped)
        setSource('supabase')
      } else {
        // Keep storefront browsable if Supabase table is empty before first seed in /admin
        setProducts(fallbackPieces)
        setSource('fallback')
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load live products from Supabase.'
      setError(message)
      setProducts(fallbackPieces)
      setSource('fallback')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshCatalog()
  }, [refreshCatalog])

  const value = useMemo<CatalogContextValue>(() => {
    const findProduct = (id?: string) => products.find((p) => p.id === id)
    const selectProductsByIds = (ids: string[]) => {
      const explicit = ids.map((id) => findProduct(id)).filter((p): p is Product => Boolean(p))
      if (explicit.length >= 3) return explicit.slice(0, 3)
      const extras = products.filter((p) => !ids.includes(p.id))
      return [...explicit, ...extras].slice(0, 3)
    }
    const searchProducts = (query: string) => {
      const terms = query
        .toLowerCase()
        .replaceAll(/['’]s\b/g, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
      if (!terms.length) return products
      return products.filter((p) => {
        const words = [p.name, p.line, p.packContents, p.optionValue, p.tags, p.description, p.detail]
          .join(' ')
          .toLowerCase()
          .split(/[^a-z0-9-]+/)
        return terms.every((term) => words.some((word) => word.startsWith(term)))
      })
    }

    return {
      products,
      loading,
      error,
      source,
      refreshCatalog,
      findProduct,
      searchProducts,
      selectProductsByIds,
    }
  }, [products, loading, error, source, refreshCatalog])

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) {
    throw new Error('useCatalog must be used within a CatalogProvider')
  }
  return ctx
}
