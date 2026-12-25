import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    /^https?:\/\//i.test(supabaseUrl) &&
    !supabaseUrl.includes('YOUR_SUPABASE'),
)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'paid'
  | 'completed'
  | 'delivered'
  | 'cancelled'
  | 'refunded'

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'processing',
  'paid',
  'completed',
  'delivered',
  'cancelled',
  'refunded',
]

export type DbProduct = {
  id: string
  name: string
  price: number
  description: string
  image_url: string
  in_stock: boolean
  category?: string
  price_ghs?: number | null
  stock_qty?: number | null
  created_at?: string
}

export type DbProductInput = Omit<DbProduct, 'id' | 'created_at'>

export type OrderItemJson = {
  product_id: string
  name: string
  size: string
  qty: number
  unit_price: number | null
}

export type DbOrder = {
  id: string
  customer_name: string
  customer_email: string
  customer_phone: string
  items: OrderItemJson[]
  total_amount: number
  payment_reference: string
  status: OrderStatus
  currency?: string
  created_at?: string
}

export type DbOrderInsert = Omit<DbOrder, 'id' | 'created_at'>

export type AdminRole = 'super_admin' | 'operations' | 'support' | 'analyst'

export const ADMIN_ROLES: readonly AdminRole[] = [
  'super_admin',
  'operations',
  'support',
  'analyst',
]

export type DbAdminUser = {
  id: string
  email: string
  full_name: string
  role: AdminRole
  is_active: boolean
  mfa_enforced: boolean
  last_login_at?: string | null
  created_at?: string
}

export type SubscriptionStatus = 'active' | 'past_due' | 'paused' | 'cancelled' | 'expired'

export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  'active',
  'past_due',
  'paused',
  'cancelled',
  'expired',
]

export type SubscriptionCadence = 'monthly' | 'quarterly'

export type DbSubscription = {
  id: string
  customer_name: string
  customer_email: string
  customer_phone: string
  plan_name: string
  product_name: string
  cadence: SubscriptionCadence
  amount: number
  currency: 'NGN' | 'GHS'
  status: SubscriptionStatus
  next_billing_at: string
  created_at?: string
}

export type AuditSeverity = 'info' | 'warning' | 'critical'

export type DbAuditLog = {
  id: string
  actor_email: string
  actor_role: string
  action: string
  target_type: string
  target_id: string
  details: Record<string, unknown>
  severity: AuditSeverity
  created_at: string
  source?: 'database' | 'session'
}

export type SecurityEventType =
  | 'login_success'
  | 'login_failed'
  | 'lockout_triggered'
  | 'mfa_verified'
  | 'mfa_enrolled'
  | 'session_timeout'
  | 'unauthorized_attempt'

export type DbSecurityEvent = {
  id: string
  email: string
  event_type: SecurityEventType
  detail: string
  created_at: string
  source?: 'database' | 'session'
}

export type ContactTopic = 'order' | 'partnership' | 'creator' | 'general'
export type ContactMessageStatus = 'new' | 'in_progress' | 'replied' | 'archived'

export const CONTACT_MESSAGE_STATUSES: readonly ContactMessageStatus[] = [
  'new',
  'in_progress',
  'replied',
  'archived',
]

export type DbContactMessage = {
  id: string
  reference_code: string
  topic: ContactTopic
  target_email: string
  sender_name: string
  sender_email: string
  sender_phone: string
  message: string
  status: ContactMessageStatus
  created_at: string
}

export type DbContactMessageInsert = Omit<DbContactMessage, 'id' | 'created_at'>

export function normalizeContactMessageStatus(raw: unknown): ContactMessageStatus {
  const val = String(raw ?? '').toLowerCase()
  if (val === 'in_progress') return 'in_progress'
  if (val === 'replied') return 'replied'
  if (val === 'archived') return 'archived'
  return 'new'
}

export function isSafeMediaUrl(raw: string): boolean {
  const value = raw.trim()
  if (!value) return false
  if (value.startsWith('/') && !value.startsWith('//')) return true
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function normalizeOrderItems(raw: unknown): OrderItemJson[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      product_id: String(entry.product_id ?? entry.id ?? ''),
      name: String(entry.name ?? 'Product'),
      size: String(entry.size ?? 'Standard'),
      qty: Math.max(1, Number(entry.qty ?? 1) || 1),
      unit_price:
        typeof entry.unit_price === 'number' && Number.isFinite(entry.unit_price)
          ? entry.unit_price
          : null,
    }))
}

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const val = String(raw ?? '').toLowerCase()
  if (val === 'processing') return 'processing'
  if (val === 'paid') return 'paid'
  if (val === 'completed') return 'completed'
  if (val === 'delivered') return 'delivered'
  if (val === 'cancelled') return 'cancelled'
  if (val === 'refunded') return 'refunded'
  return 'pending'
}

export function normalizeSubscriptionStatus(raw: unknown): SubscriptionStatus {
  const val = String(raw ?? '').toLowerCase()
  if (val === 'active') return 'active'
  if (val === 'past_due') return 'past_due'
  if (val === 'paused') return 'paused'
  if (val === 'cancelled') return 'cancelled'
  if (val === 'expired') return 'expired'
  return 'active'
}

export function normalizeAdminRole(raw: unknown): AdminRole {
  const val = String(raw ?? '').toLowerCase()
  if (val === 'super_admin') return 'super_admin'
  if (val === 'operations') return 'operations'
  if (val === 'support') return 'support'
  return 'analyst'
}

export async function uploadProductMedia(file: File): Promise<{ url?: string; error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured.' }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4']
  if (!allowed.includes(file.type)) {
    return { error: 'Supported formats: JPG, PNG, WebP, GIF, or MP4.' }
  }
  if (file.size > 10 * 1024 * 1024) {
    return { error: 'File must be 10MB or smaller.' }
  }
  const cleanExt = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png'
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${cleanExt}`

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(path, file, { cacheControl: '3600', upsert: false })

  if (uploadError) {
    return {
      error: `${uploadError.message}. Ensure a public Storage bucket named "product-images" exists in Supabase, or paste a direct image URL below.`,
    }
  }

  const { data } = supabase.storage.from('product-images').getPublicUrl(path)
  return { url: data.publicUrl }
}
