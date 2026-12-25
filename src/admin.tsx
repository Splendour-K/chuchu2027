import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Download,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { categories, pieces as seedTemplates } from './collection'
import { formatMarketMoney } from './region'
import { useCatalog } from './catalog'
import {
  ADMIN_ROLES,
  CONTACT_MESSAGE_STATUSES,
  isSafeMediaUrl,
  isSupabaseConfigured,
  normalizeAdminRole,
  normalizeContactMessageStatus,
  normalizeOrderItems,
  normalizeOrderStatus,
  normalizeSubscriptionStatus,
  ORDER_STATUSES,
  SUBSCRIPTION_STATUSES,
  supabase,
  uploadProductMedia,
  type AdminRole,
  type ContactMessageStatus,
  type DbAdminUser,
  type DbAuditLog,
  type DbContactMessage,
  type DbOrder,
  type DbProduct,
  type DbSecurityEvent,
  type DbSubscription,
  type OrderStatus,
  type SubscriptionCadence,
  type SubscriptionStatus,
} from './supabase'
import {
  challengeAndVerifyTotp,
  clearFailedLoginAttempts,
  DEFAULT_IDLE_MINUTES,
  enrollTotpFactor,
  getLoginLockStatus,
  getMfaState,
  getSessionAuditLogs,
  getSessionSecurityEvents,
  recordAuditLog,
  recordFailedLoginAttempt,
  recordSecurityEvent,
  resolveAdminAccess,
  ROLE_MATRIX,
  sanitizeCsvCell,
  unenrollTotpFactor,
  type AdminAccessResolution,
  type MfaState,
} from './adminSecurity'
import { RevenueChart, StatusBreakdown } from './adminCharts'
import './admin.css'

type AdminSection =
  | 'overview'
  | 'orders'
  | 'messages'
  | 'products'
  | 'customers'
  | 'subscriptions'
  | 'security'
  | 'settings'

type ProductFormState = {
  name: string
  category: string
  price: string
  price_ghs: string
  stock_qty: string
  description: string
  image_url: string
  in_stock: boolean
}

type SubscriptionFormState = {
  customer_name: string
  customer_email: string
  customer_phone: string
  plan_name: string
  product_name: string
  cadence: SubscriptionCadence
  amount: string
  currency: 'NGN' | 'GHS'
  status: SubscriptionStatus
  next_billing_at: string
}

type CustomerProfile = {
  email: string
  name: string
  phone: string
  orderCount: number
  totalSpent: number
  lastStatus: OrderStatus | 'subscriber'
  orders: DbOrder[]
  subscriptions: DbSubscription[]
}

const emptyProductForm: ProductFormState = {
  name: '',
  category: 'Sanitary pads',
  price: '',
  price_ghs: '',
  stock_qty: '',
  description: '',
  image_url: '',
  in_stock: true,
}

const emptySubForm: SubscriptionFormState = {
  customer_name: '',
  customer_email: '',
  customer_phone: '',
  plan_name: 'Monthly Softy Cycle Box',
  product_name: 'Pants + Pads Bundle',
  cadence: 'monthly',
  amount: '14900',
  currency: 'NGN',
  status: 'active',
  next_billing_at: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
}

const STARTER_PLANS = [
  {
    name: 'Monthly Softy Cycle Box',
    product: 'Pants + Pads Bundle',
    cadence: 'monthly' as const,
    amount: 14900,
    detail: '20 disposable menstrual pants + 10 sanitary pads delivered every cycle.',
  },
  {
    name: 'Heavy Flow Shield Plan',
    product: 'Tampons – Large (green) + 360mm Pads',
    cadence: 'monthly' as const,
    amount: 10200,
    detail: '20 super heavy flow tampons + 10 extra-long 360mm overnight pads.',
  },
  {
    name: 'Quarterly Softy Stock-Up',
    product: '3x Sanitary Pads – 300mm + Menstrual Pants',
    cadence: 'quarterly' as const,
    amount: 39500,
    detail: '90-day supply with priority dispatch and 8% recurring savings.',
  },
] as const

const IDLE_STORAGE_KEY = 'chuchusofties.admin.idleMinutes.v1'

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AdminPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [access, setAccess] = useState<AdminAccessResolution | null>(null)
  const [mfa, setMfa] = useState<MfaState | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [lockRemainingSec, setLockRemainingSec] = useState(0)

  const [mfaCode, setMfaCode] = useState('')
  const [mfaError, setMfaError] = useState('')
  const [mfaVerifying, setMfaVerifying] = useState(false)

  useEffect(() => {
    document.title = 'Admin Console — ChuChu Softies'
  }, [])

  const evaluateSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession)
    if (!nextSession?.user?.email) {
      setAccess(null)
      setMfa(null)
      setAuthReady(true)
      return
    }
    const [resolved, mfaState] = await Promise.all([
      resolveAdminAccess(nextSession.user.email),
      getMfaState(),
    ])
    setAccess(resolved)
    setMfa(mfaState)
    setAuthReady(true)

    if (!resolved.authorized) {
      void recordSecurityEvent({
        email: nextSession.user.email,
        eventType: 'unauthorized_attempt',
        detail: resolved.reason,
      })
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      void evaluateSession(data.session)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void evaluateSession(nextSession)
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [evaluateSession])

  useEffect(() => {
    const checkLock = () => {
      const status = getLoginLockStatus(email)
      setLockRemainingSec(status.locked ? Math.ceil(status.remainingMs / 1000) : 0)
    }
    checkLock()
    const timer = window.setInterval(checkLock, 1000)
    return () => window.clearInterval(timer)
  }, [email])

  async function handleSignIn(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setAuthError('')

    const lock = getLoginLockStatus(email)
    if (lock.locked) {
      const mins = Math.ceil(lock.remainingMs / 60000)
      setAuthError(`Too many failed attempts. Please wait ${mins} minute(s) before trying again.`)
      return
    }

    setAuthSubmitting(true)
    try {
      const cleanEmail = email.trim().toLowerCase()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })

      if (error) {
        const failInfo = recordFailedLoginAttempt(cleanEmail)
        void recordSecurityEvent({
          email: cleanEmail,
          eventType: failInfo.locked ? 'lockout_triggered' : 'login_failed',
          detail: failInfo.locked
            ? '5 failed sign-in attempts triggered a 5-minute temporary lockout.'
            : `${error.message} (${failInfo.remainingAttempts} attempt(s) remaining before lockout).`,
        })
        setAuthError(
          failInfo.locked
            ? 'Too many failed sign-in attempts. Access temporarily locked for 5 minutes.'
            : `${error.message}. ${failInfo.remainingAttempts} attempt(s) left before temporary lockout.`,
        )
        return
      }

      clearFailedLoginAttempts(cleanEmail)
      setPassword('')
      void recordSecurityEvent({
        email: cleanEmail,
        eventType: 'login_success',
        detail: 'Signed in via Supabase password authentication.',
      })
      if (data.session) {
        await evaluateSession(data.session)
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setAuthSubmitting(false)
    }
  }

  async function handleMfaVerify(e: FormEvent) {
    e.preventDefault()
    if (!mfa?.verifiedFactors[0]) return
    setMfaError('')
    setMfaVerifying(true)
    try {
      const result = await challengeAndVerifyTotp(mfa.verifiedFactors[0].id, mfaCode)
      if (!result.ok) {
        setMfaError(result.error || 'Invalid verification code.')
        return
      }
      setMfaCode('')
      const nextMfa = await getMfaState()
      setMfa(nextMfa)
      if (session?.user?.email) {
        void recordSecurityEvent({
          email: session.user.email,
          eventType: 'mfa_verified',
          detail: 'TOTP multi-factor verification upgraded session to AAL2.',
        })
      }
    } finally {
      setMfaVerifying(false)
    }
  }

  async function handleSignOut(reason?: string) {
    if (!supabase) return
    if (reason && session?.user?.email) {
      await recordSecurityEvent({
        email: session.user.email,
        eventType: 'session_timeout',
        detail: reason,
      })
    }
    await supabase.auth.signOut()
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="adm-gate">
        <div className="adm-gate-card">
          <div className="adm-gate-brand">
            <ShieldCheck size={20} />
            <span>ChuChu Softies · Admin Console</span>
          </div>
          <h1>Connect Supabase environment</h1>
          <p className="adm-muted">
            Add these public client variables to your AI Studio / Vercel environment settings to
            activate live database &amp; authentication protection:
          </p>
          <ul className="adm-code-list">
            <li>
              <code>VITE_SUPABASE_URL</code>
            </li>
            <li>
              <code>VITE_SUPABASE_ANON_KEY</code>
            </li>
          </ul>
          <div className="adm-gate-actions">
            <Link to="/" className="adm-btn adm-btn-secondary">
              Return to storefront
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!authReady) {
    return (
      <div className="adm-gate">
        <div className="adm-gate-card">
          <p className="adm-muted">Verifying administrator session &amp; security level…</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="adm-gate">
        <form className="adm-gate-card" onSubmit={handleSignIn}>
          <div className="adm-gate-brand">
            <Lock size={18} />
            <span>ChuChu Softies · Protected Admin</span>
          </div>
          <h1>Administrator sign in</h1>
          <p className="adm-muted">
            Access is restricted to authorized ChuChu Softies administrators. Failed logins are
            rate-limited and audited.
          </p>

          <div className="adm-field-stack">
            <label>
              Admin email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@chuchusofties.com"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </label>
          </div>

          {lockRemainingSec > 0 && (
            <p className="adm-alert adm-alert-err" role="alert">
              Account temporarily locked for {Math.floor(lockRemainingSec / 60)}:
              {String(lockRemainingSec % 60).padStart(2, '0')} due to repeated failed attempts.
            </p>
          )}

          {authError && lockRemainingSec === 0 && (
            <p className="adm-alert adm-alert-err" role="alert">
              {authError}
            </p>
          )}

          <button
            type="submit"
            className="adm-btn adm-btn-primary adm-btn-full"
            disabled={authSubmitting || lockRemainingSec > 0}
          >
            {authSubmitting ? 'Authenticating…' : 'Sign in securely'}
          </button>

          <div className="adm-gate-foot">
            <Link to="/" className="adm-link">
              Back to storefront
            </Link>
            <span className="adm-muted">Protected by Supabase Auth &amp; RLS</span>
          </div>
        </form>
      </div>
    )
  }

  if (access && !access.authorized) {
    return (
      <div className="adm-gate">
        <div className="adm-gate-card">
          <div className="adm-gate-brand adm-brand-err">
            <AlertTriangle size={18} />
            <span>Unauthorized Access Blocked</span>
          </div>
          <h1>Admin permission required</h1>
          <p className="adm-muted">{access.reason}</p>
          <p className="adm-muted">
            Signed-in account: <span className="adm-mono">{session.user.email}</span>
          </p>
          <div className="adm-gate-actions">
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={() => void handleSignOut()}
            >
              Sign out
            </button>
            <Link to="/" className="adm-btn adm-btn-secondary">
              Go to storefront
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (mfa?.needsVerification) {
    return (
      <div className="adm-gate">
        <form className="adm-gate-card" onSubmit={handleMfaVerify}>
          <div className="adm-gate-brand">
            <KeyRound size={18} />
            <span>Two-Factor Verification</span>
          </div>
          <h1>Verify authenticator code</h1>
          <p className="adm-muted">
            Enter the 6-digit code from your authenticator app for{' '}
            <span className="adm-mono">{session.user.email}</span> to unlock the dashboard.
          </p>
          <div className="adm-field-stack">
            <label>
              6-digit verification code
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="000000"
                className="adm-otp-input"
              />
            </label>
          </div>
          {mfaError && (
            <p className="adm-alert adm-alert-err" role="alert">
              {mfaError}
            </p>
          )}
          <div className="adm-gate-actions">
            <button
              type="submit"
              className="adm-btn adm-btn-primary"
              disabled={mfaVerifying || mfaCode.length !== 6}
            >
              {mfaVerifying ? 'Verifying…' : 'Verify & enter console'}
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-secondary"
              onClick={() => void handleSignOut()}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <AdminConsole
      userEmail={session.user.email || 'admin@chuchusofties.com'}
      role={access?.role || 'super_admin'}
      fullName={access?.fullName || 'Administrator'}
      mfaState={mfa}
      onRefreshMfa={async () => setMfa(await getMfaState())}
      onSignOut={handleSignOut}
    />
  )
}

function AdminConsole({
  userEmail,
  role,
  fullName,
  mfaState,
  onRefreshMfa,
  onSignOut,
}: {
  userEmail: string
  role: AdminRole
  fullName: string
  mfaState: MfaState | null
  onRefreshMfa: () => Promise<void>
  onSignOut: (reason?: string) => Promise<void>
}) {
  const { refreshCatalog } = useCatalog()
  const perms = ROLE_MATRIX[role]

  const [section, setSection] = useState<AdminSection>('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // Live Supabase state
  const [products, setProducts] = useState<DbProduct[]>([])
  const [orders, setOrders] = useState<DbOrder[]>([])
  const [subscriptions, setSubscriptions] = useState<DbSubscription[]>([])
  const [contactMessages, setContactMessages] = useState<DbContactMessage[]>([])
  const [adminTeam, setAdminTeam] = useState<DbAdminUser[]>([])
  const [auditLogs, setAuditLogs] = useState<DbAuditLog[]>([])
  const [securityEvents, setSecurityEvents] = useState<DbSecurityEvent[]>([])
  const [schemaFlags, setSchemaFlags] = useState({
    extendedProducts: false,
    extendedOrders: false,
    subscriptionsTable: false,
    messagesTable: false,
    adminUsersTable: false,
    auditTable: false,
  })

  // Idle session lock management
  const [idleMinutes, setIdleMinutes] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(IDLE_STORAGE_KEY))
      return [10, 15, 30].includes(saved) ? saved : DEFAULT_IDLE_MINUTES
    } catch {
      return DEFAULT_IDLE_MINUTES
    }
  })
  const [idleWarningSec, setIdleWarningSec] = useState<number | null>(null)
  const lastActivityRef = useRef(Date.now())

  // Filters & drawers
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all')
  const [selectedOrder, setSelectedOrder] = useState<DbOrder | null>(null)

  const [productSearch, setProductSearch] = useState('')
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>(
    'all',
  )
  const [productDrawerOpen, setProductDrawerOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [productForm, setProductForm] = useState<ProductFormState>(emptyProductForm)
  const [savingProduct, setSavingProduct] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null)
  const [seedingCatalog, setSeedingCatalog] = useState(false)

  const [customerSearch, setCustomerSearch] = useState('')
  const [customerFilter, setCustomerFilter] = useState<'all' | 'repeat' | 'subscribers'>('all')
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null)

  const [subFilter, setSubFilter] = useState<'all' | SubscriptionStatus>('all')
  const [subDrawerOpen, setSubDrawerOpen] = useState(false)
  const [subForm, setSubForm] = useState<SubscriptionFormState>(emptySubForm)
  const [savingSub, setSavingSub] = useState(false)

  const [msgSearch, setMsgSearch] = useState('')
  const [msgFilter, setMsgFilter] = useState<'all' | ContactMessageStatus>('all')
  const [selectedMessage, setSelectedMessage] = useState<DbContactMessage | null>(null)

  // Security / MFA / Team states
  const [enrollData, setEnrollData] = useState<{
    factorId: string
    qrCode: string
    secret: string
  } | null>(null)
  const [enrollCode, setEnrollCode] = useState('')
  const [enrollSubmitting, setEnrollSubmitting] = useState(false)
  const [teamEmail, setTeamEmail] = useState('')
  const [teamName, setTeamName] = useState('')
  const [teamRole, setTeamRole] = useState<AdminRole>('operations')
  const [savingTeam, setSavingTeam] = useState(false)

  const loadAllData = useCallback(async () => {
    if (!supabase) return
    setLoading(true)
    try {
      // 1. Products (probe extended columns, fall back seamlessly to core columns)
      let loadedProducts: DbProduct[] = []
      let hasExtProducts = false
      const extProdRes = await supabase
        .from('products')
        .select('id, name, price, description, image_url, in_stock, category, price_ghs, stock_qty, created_at')
        .order('name', { ascending: true })

      if (!extProdRes.error) {
        hasExtProducts = true
        loadedProducts = (extProdRes.data || []) as DbProduct[]
      } else {
        const coreProdRes = await supabase
          .from('products')
          .select('id, name, price, description, image_url, in_stock')
          .order('name', { ascending: true })
        if (coreProdRes.error) throw coreProdRes.error
        loadedProducts = (coreProdRes.data || []) as DbProduct[]
      }

      // 2. Orders (probe extended columns, fall back seamlessly to core columns)
      let loadedOrders: DbOrder[] = []
      let hasExtOrders = false
      const extOrdRes = await supabase
        .from('orders')
        .select(
          'id, customer_name, customer_email, customer_phone, items, total_amount, payment_reference, status, currency, created_at',
        )
        .order('created_at', { ascending: false })

      const rawOrders = !extOrdRes.error
        ? ((hasExtOrders = true), extOrdRes.data || [])
        : ((
            await supabase
              .from('orders')
              .select(
                'id, customer_name, customer_email, customer_phone, items, total_amount, payment_reference, status',
              )
          ).data || [])

      loadedOrders = (rawOrders as Array<Record<string, unknown>>).map((row) => ({
        id: String(row.id ?? ''),
        customer_name: String(row.customer_name ?? ''),
        customer_email: String(row.customer_email ?? ''),
        customer_phone: String(row.customer_phone ?? ''),
        items: normalizeOrderItems(row.items),
        total_amount: Number(row.total_amount ?? 0) || 0,
        payment_reference: String(row.payment_reference ?? ''),
        status: normalizeOrderStatus(row.status),
        currency: row.currency ? String(row.currency) : 'NGN',
        created_at: row.created_at ? String(row.created_at) : undefined,
      }))

      // 3. Optional SaaS tables (subscriptions, contact_messages, admin_users, audit_logs, security_events)
      const [subsRes, msgsRes, teamRes, auditRes, secRes] = await Promise.all([
        supabase
          .from('subscriptions')
          .select(
            'id, customer_name, customer_email, customer_phone, plan_name, product_name, cadence, amount, currency, status, next_billing_at, created_at',
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('contact_messages')
          .select(
            'id, reference_code, topic, target_email, sender_name, sender_email, sender_phone, message, status, created_at',
          )
          .order('created_at', { ascending: false })
          .limit(120),
        supabase
          .from('admin_users')
          .select('id, email, full_name, role, is_active, mfa_enforced, last_login_at, created_at')
          .order('created_at', { ascending: true }),
        supabase
          .from('audit_logs')
          .select('id, actor_email, actor_role, action, target_type, target_id, details, severity, created_at')
          .order('created_at', { ascending: false })
          .limit(80),
        supabase
          .from('security_events')
          .select('id, email, event_type, detail, created_at')
          .order('created_at', { ascending: false })
          .limit(60),
      ])

      setProducts(loadedProducts)
      setOrders(loadedOrders)

      if (!subsRes.error && Array.isArray(subsRes.data)) {
        setSubscriptions(
          subsRes.data.map((s) => ({
            ...(s as DbSubscription),
            amount: Number((s as DbSubscription).amount || 0),
            status: normalizeSubscriptionStatus((s as DbSubscription).status),
          })),
        )
      }

      if (!msgsRes.error && Array.isArray(msgsRes.data)) {
        setContactMessages(
          msgsRes.data.map((m) => ({
            ...(m as DbContactMessage),
            status: normalizeContactMessageStatus((m as DbContactMessage).status),
          })),
        )
      }

      if (!teamRes.error && Array.isArray(teamRes.data)) {
        setAdminTeam(
          teamRes.data.map((u) => ({
            ...(u as DbAdminUser),
            role: normalizeAdminRole((u as DbAdminUser).role),
          })),
        )
      }

      const dbAudits =
        !auditRes.error && Array.isArray(auditRes.data)
          ? (auditRes.data as DbAuditLog[]).map((a) => ({ ...a, source: 'database' as const }))
          : []
      const sessAudits = getSessionAuditLogs()
      const mergedAudits = dbAudits.length > 0 ? dbAudits : sessAudits

      const dbSec =
        !secRes.error && Array.isArray(secRes.data)
          ? (secRes.data as DbSecurityEvent[]).map((s) => ({ ...s, source: 'database' as const }))
          : []
      const sessSec = getSessionSecurityEvents()
      const mergedSec = dbSec.length > 0 ? dbSec : sessSec

      setAuditLogs(mergedAudits)
      setSecurityEvents(mergedSec)

      setSchemaFlags({
        extendedProducts: hasExtProducts,
        extendedOrders: hasExtOrders,
        subscriptionsTable: !subsRes.error,
        messagesTable: !msgsRes.error,
        adminUsersTable: !teamRes.error,
        auditTable: !auditRes.error && !secRes.error,
      })
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load Supabase admin records.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAllData()
  }, [loadAllData])

  // Idle session monitoring & automatic logout
  useEffect(() => {
    const touch = () => {
      lastActivityRef.current = Date.now()
      setIdleWarningSec(null)
    }
    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll']
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }))

    const interval = window.setInterval(() => {
      const elapsedMs = Date.now() - lastActivityRef.current
      const limitMs = idleMinutes * 60 * 1000
      const remaining = limitMs - elapsedMs
      if (remaining <= 0) {
        window.clearInterval(interval)
        void onSignOut(`Automatic logout after ${idleMinutes} minutes of inactivity.`)
      } else if (remaining <= 60 * 1000) {
        setIdleWarningSec(Math.ceil(remaining / 1000))
      }
    }, 1000)

    return () => {
      window.clearInterval(interval)
      events.forEach((ev) => window.removeEventListener(ev, touch))
    }
  }, [idleMinutes, onSignOut])

  // Derived customer profiles from live orders & subscriptions
  const customers = useMemo<CustomerProfile[]>(() => {
    const map = new Map<string, CustomerProfile>()

    for (const order of orders) {
      const key = order.customer_email.trim().toLowerCase() || order.customer_phone.trim() || order.id
      const existing = map.get(key) || {
        email: order.customer_email || '—',
        name: order.customer_name || 'Guest Customer',
        phone: order.customer_phone || '—',
        orderCount: 0,
        totalSpent: 0,
        lastStatus: order.status,
        orders: [],
        subscriptions: [],
      }
      existing.orderCount += 1
      if (order.status !== 'cancelled' && order.status !== 'refunded') {
        existing.totalSpent += order.total_amount
      }
      if (!existing.name && order.customer_name) existing.name = order.customer_name
      if (!existing.phone && order.customer_phone) existing.phone = order.customer_phone
      existing.orders.push(order)
      map.set(key, existing)
    }

    for (const sub of subscriptions) {
      const key = sub.customer_email.trim().toLowerCase()
      if (!key) continue
      const existing = map.get(key) || {
        email: sub.customer_email,
        name: sub.customer_name || 'Subscriber',
        phone: sub.customer_phone || '—',
        orderCount: 0,
        totalSpent: 0,
        lastStatus: 'subscriber',
        orders: [],
        subscriptions: [],
      }
      existing.subscriptions.push(sub)
      map.set(key, existing)
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent)
  }, [orders, subscriptions])

  // Live business metrics
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
        .reduce((sum, o) => sum + o.total_amount, 0),
    [orders],
  )
  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'processing',
  ).length
  const inStockCount = products.filter((p) => p.in_stock).length
  const activeSubs = subscriptions.filter((s) => s.status === 'active')
  const monthlyRecurringRev = activeSubs.reduce(
    (sum, s) => sum + (s.cadence === 'quarterly' ? s.amount / 3 : s.amount),
    0,
  )

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase()
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false
      if (!q) return true
      return (
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_email.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.payment_reference.toLowerCase().includes(q)
      )
    })
  }, [orders, orderSearch, orderStatusFilter])

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase()
    return products.filter((p) => {
      if (productStockFilter === 'in_stock' && !p.in_stock) return false
      if (productStockFilter === 'out_of_stock' && p.in_stock) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      )
    })
  }, [products, productSearch, productStockFilter])

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase()
    return customers.filter((c) => {
      if (customerFilter === 'repeat' && c.orderCount < 2) return false
      if (customerFilter === 'subscribers' && c.subscriptions.length === 0) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      )
    })
  }, [customers, customerSearch, customerFilter])

  const filteredSubscriptions = useMemo(() => {
    if (subFilter === 'all') return subscriptions
    return subscriptions.filter((s) => s.status === subFilter)
  }, [subscriptions, subFilter])

  const unreadMessagesCount = contactMessages.filter((m) => m.status === 'new').length

  const filteredMessages = useMemo(() => {
    const q = msgSearch.trim().toLowerCase()
    return contactMessages.filter((m) => {
      if (msgFilter !== 'all' && m.status !== msgFilter) return false
      if (!q) return true
      return (
        m.sender_name.toLowerCase().includes(q) ||
        m.sender_email.toLowerCase().includes(q) ||
        m.reference_code.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      )
    })
  }, [contactMessages, msgSearch, msgFilter])

  // Handlers
  function openCreateProduct() {
    if (!perms.canManageProducts) return
    setEditingProductId(null)
    setProductForm(emptyProductForm)
    setProductDrawerOpen(true)
  }

  function openEditProduct(item: DbProduct) {
    if (!perms.canManageProducts) return
    setEditingProductId(item.id)
    setProductForm({
      name: item.name,
      category: item.category || 'Sanitary pads',
      price: String(item.price),
      price_ghs: item.price_ghs !== null && item.price_ghs !== undefined ? String(item.price_ghs) : '',
      stock_qty: item.stock_qty !== null && item.stock_qty !== undefined ? String(item.stock_qty) : '',
      description: item.description || '',
      image_url: item.image_url || '',
      in_stock: Boolean(item.in_stock),
    })
    setProductDrawerOpen(true)
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !perms.canManageProducts) return
    setNotice(null)

    const cleanName = productForm.name.trim()
    const cleanPrice = Number(productForm.price)
    const cleanImage = productForm.image_url.trim()
    const cleanDesc = productForm.description.trim()

    if (!cleanName || cleanName.length > 140) {
      setNotice({ kind: 'err', text: 'Enter a valid product name (1–140 characters).' })
      return
    }
    if (!Number.isFinite(cleanPrice) || cleanPrice < 0) {
      setNotice({ kind: 'err', text: 'Enter a valid non-negative NGN price.' })
      return
    }
    if (cleanImage && !isSafeMediaUrl(cleanImage)) {
      setNotice({ kind: 'err', text: 'Image URL must use https://, http://, or a local /assets/... path.' })
      return
    }

    const basePayload = {
      name: cleanName,
      price: cleanPrice,
      description: cleanDesc,
      image_url: cleanImage,
      in_stock: productForm.in_stock,
    }

    const extendedPayload = schemaFlags.extendedProducts
      ? {
          ...basePayload,
          category: productForm.category || 'Sanitary pads',
          price_ghs: productForm.price_ghs.trim() ? Number(productForm.price_ghs) : null,
          stock_qty: productForm.stock_qty.trim() ? Math.max(0, parseInt(productForm.stock_qty, 10)) : null,
        }
      : basePayload

    setSavingProduct(true)
    try {
      if (editingProductId) {
        const { error } = await supabase
          .from('products')
          .update(extendedPayload)
          .eq('id', editingProductId)
        if (error) throw error
        await recordAuditLog({
          actorEmail: userEmail,
          actorRole: role,
          action: 'product.update',
          targetType: 'product',
          targetId: editingProductId,
          details: { name: cleanName, price: cleanPrice, in_stock: productForm.in_stock },
        })
        setNotice({ kind: 'ok', text: `Saved changes to "${cleanName}".` })
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert(extendedPayload)
          .select('id')
          .single()
        if (error) throw error
        await recordAuditLog({
          actorEmail: userEmail,
          actorRole: role,
          action: 'product.create',
          targetType: 'product',
          targetId: String((data as { id?: string } | null)?.id || cleanName),
          details: { name: cleanName, price: cleanPrice },
        })
        setNotice({ kind: 'ok', text: `Added "${cleanName}" to live catalog.` })
      }
      setProductDrawerOpen(false)
      setEditingProductId(null)
      setProductForm(emptyProductForm)
      await Promise.all([loadAllData(), refreshCatalog()])
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Could not save product.' })
    } finally {
      setSavingProduct(false)
    }
  }

  async function handleImageUpload(file: File | undefined) {
    if (!file) return
    setUploadingImage(true)
    setNotice(null)
    const result = await uploadProductMedia(file)
    setUploadingImage(false)
    if (result.error) {
      setNotice({ kind: 'err', text: result.error })
    } else if (result.url) {
      setProductForm((prev) => ({ ...prev, image_url: result.url! }))
      setNotice({ kind: 'ok', text: 'Media uploaded to Supabase Storage.' })
    }
  }

  async function handleToggleStock(item: DbProduct) {
    if (!supabase || !perms.canManageProducts) return
    const nextVal = !item.in_stock
    setProducts((prev) => prev.map((p) => (p.id === item.id ? { ...p, in_stock: nextVal } : p)))
    const { error } = await supabase.from('products').update({ in_stock: nextVal }).eq('id', item.id)
    if (error) {
      setProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, in_stock: item.in_stock } : p)),
      )
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'product.stock_toggle',
      targetType: 'product',
      targetId: item.id,
      details: { name: item.name, in_stock: nextVal },
    })
    await Promise.all([loadAllData(), refreshCatalog()])
  }

  async function handleDeleteProduct(item: DbProduct) {
    if (!supabase || !perms.canDeleteProducts) return
    const { error } = await supabase.from('products').delete().eq('id', item.id)
    if (error) {
      setNotice({ kind: 'err', text: error.message })
      return
    }
    setConfirmDeleteProductId(null)
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'product.delete',
      targetType: 'product',
      targetId: item.id,
      severity: 'warning',
      details: { name: item.name },
    })
    setNotice({ kind: 'ok', text: `Deleted "${item.name}".` })
    await Promise.all([loadAllData(), refreshCatalog()])
  }

  async function handleSeedCatalog() {
    if (!supabase || !perms.canManageProducts || products.length > 0) return
    setSeedingCatalog(true)
    try {
      const rows = seedTemplates.map((p) => ({
        name: p.name,
        price: p.pricing.NG.price ?? 0,
        description: p.description,
        image_url: p.image,
        in_stock: p.inventoryStatus !== 'out_of_stock',
      }))
      const { error } = await supabase.from('products').insert(rows)
      if (error) throw error
      await recordAuditLog({
        actorEmail: userEmail,
        actorRole: role,
        action: 'product.seed_catalog',
        targetType: 'catalog',
        targetId: 'starter-6',
        details: { count: rows.length },
      })
      setNotice({ kind: 'ok', text: `Imported ${rows.length} ChuChu Softies products.` })
      await Promise.all([loadAllData(), refreshCatalog()])
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to seed products.' })
    } finally {
      setSeedingCatalog(false)
    }
  }

  async function handleOrderStatus(order: DbOrder, nextStatus: OrderStatus) {
    if (!supabase || !perms.canManageOrders || order.status === nextStatus) return
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o)))
    if (selectedOrder?.id === order.id) {
      setSelectedOrder({ ...order, status: nextStatus })
    }
    const { error } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', order.id)
    if (error) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: order.status } : o)),
      )
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'order.status_change',
      targetType: 'order',
      targetId: order.id,
      severity: nextStatus === 'refunded' || nextStatus === 'cancelled' ? 'warning' : 'info',
      details: { ref: order.payment_reference, from: order.status, to: nextStatus },
    })
    setNotice({
      kind: 'ok',
      text: `Order ${order.payment_reference || order.id.slice(0, 8)} marked ${nextStatus}.`,
    })
    await loadAllData()
  }

  async function handleSaveSubscription(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !perms.canManageSubscriptions) return
    if (!schemaFlags.subscriptionsTable) {
      setNotice({
        kind: 'err',
        text: 'Run the updated supabase_setup.sql script in Supabase SQL Editor to enable the subscriptions table.',
      })
      return
    }
    setSavingSub(true)
    try {
      const amountNum = Number(subForm.amount)
      if (!Number.isFinite(amountNum) || amountNum < 0) {
        setNotice({ kind: 'err', text: 'Enter a valid subscription amount.' })
        return
      }
      const { error } = await supabase.from('subscriptions').insert({
        customer_name: subForm.customer_name.trim(),
        customer_email: subForm.customer_email.trim().toLowerCase(),
        customer_phone: subForm.customer_phone.trim(),
        plan_name: subForm.plan_name.trim(),
        product_name: subForm.product_name.trim(),
        cadence: subForm.cadence,
        amount: amountNum,
        currency: subForm.currency,
        status: subForm.status,
        next_billing_at: subForm.next_billing_at,
      })
      if (error) throw error
      await recordAuditLog({
        actorEmail: userEmail,
        actorRole: role,
        action: 'subscription.create',
        targetType: 'subscription',
        targetId: subForm.customer_email.trim(),
        details: { plan: subForm.plan_name, amount: amountNum, cadence: subForm.cadence },
      })
      setSubDrawerOpen(false)
      setSubForm(emptySubForm)
      setNotice({ kind: 'ok', text: 'Subscription record created.' })
      await loadAllData()
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to save subscription.',
      })
    } finally {
      setSavingSub(false)
    }
  }

  async function handleSubscriptionStatus(sub: DbSubscription, nextStatus: SubscriptionStatus) {
    if (!supabase || !perms.canManageSubscriptions || sub.status === nextStatus) return
    const { error } = await supabase
      .from('subscriptions')
      .update({ status: nextStatus })
      .eq('id', sub.id)
    if (error) {
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'subscription.status_change',
      targetType: 'subscription',
      targetId: sub.id,
      details: { customer: sub.customer_email, from: sub.status, to: nextStatus },
    })
    setNotice({ kind: 'ok', text: `Subscription for ${sub.customer_name} marked ${nextStatus}.` })
    await loadAllData()
  }

  async function handleContactMessageStatus(
    msg: DbContactMessage,
    nextStatus: ContactMessageStatus,
  ) {
    if (!supabase || !perms.canManageOrders || msg.status === nextStatus) return
    setContactMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, status: nextStatus } : m)),
    )
    if (selectedMessage?.id === msg.id) {
      setSelectedMessage({ ...msg, status: nextStatus })
    }
    const { error } = await supabase
      .from('contact_messages')
      .update({ status: nextStatus })
      .eq('id', msg.id)
    if (error) {
      setContactMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: msg.status } : m)),
      )
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'contact.status_change',
      targetType: 'contact_message',
      targetId: msg.reference_code,
      details: { from: msg.status, to: nextStatus },
    })
    setNotice({ kind: 'ok', text: `Message ${msg.reference_code} marked ${nextStatus.replace('_', ' ')}.` })
  }

  async function handleStartMfaEnroll() {
    setNotice(null)
    const res = await enrollTotpFactor('ChuChu Softies Authenticator')
    if (res.error || !res.factorId || !res.qrCode || !res.secret) {
      setNotice({ kind: 'err', text: res.error || 'Unable to start MFA enrollment.' })
      return
    }
    setEnrollData({ factorId: res.factorId, qrCode: res.qrCode, secret: res.secret })
  }

  async function handleConfirmMfaEnroll(e: FormEvent) {
    e.preventDefault()
    if (!enrollData) return
    setEnrollSubmitting(true)
    const res = await challengeAndVerifyTotp(enrollData.factorId, enrollCode)
    setEnrollSubmitting(false)
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error || 'Verification failed.' })
      return
    }
    setEnrollData(null)
    setEnrollCode('')
    await recordSecurityEvent({
      email: userEmail,
      eventType: 'mfa_enrolled',
      detail: 'TOTP multi-factor authentication enabled for admin account.',
    })
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'security.mfa_enrolled',
      targetType: 'admin_account',
      targetId: userEmail,
      severity: 'info',
    })
    await onRefreshMfa()
    setNotice({ kind: 'ok', text: 'Two-factor authentication is now active on your account.' })
    await loadAllData()
  }

  async function handleDisableMfa(factorId: string) {
    const res = await unenrollTotpFactor(factorId)
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error || 'Unable to remove MFA factor.' })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'security.mfa_removed',
      targetType: 'admin_account',
      targetId: userEmail,
      severity: 'warning',
    })
    await onRefreshMfa()
    setNotice({ kind: 'ok', text: 'Authenticator factor removed.' })
    await loadAllData()
  }

  async function handleAddAdminMember(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !perms.canManageTeam) return
    const cleanEmail = teamEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setNotice({ kind: 'err', text: 'Enter a valid team member email.' })
      return
    }
    setSavingTeam(true)
    try {
      const { error } = await supabase.from('admin_users').upsert(
        {
          email: cleanEmail,
          full_name: teamName.trim() || cleanEmail,
          role: teamRole,
          is_active: true,
          mfa_enforced: true,
        },
        { onConflict: 'email' },
      )
      if (error) throw error
      await recordAuditLog({
        actorEmail: userEmail,
        actorRole: role,
        action: 'admin.team_upsert',
        targetType: 'admin_user',
        targetId: cleanEmail,
        severity: 'warning',
        details: { assignedRole: teamRole },
      })
      setTeamEmail('')
      setTeamName('')
      setNotice({ kind: 'ok', text: `Authorized ${cleanEmail} as ${ROLE_MATRIX[teamRole].label}.` })
      await loadAllData()
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to save team user.' })
    } finally {
      setSavingTeam(false)
    }
  }

  async function handleUpdateTeamRole(member: DbAdminUser, nextRole: AdminRole) {
    if (!supabase || !perms.canManageTeam) return
    const { error } = await supabase
      .from('admin_users')
      .update({ role: nextRole })
      .eq('id', member.id)
    if (error) {
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'admin.role_change',
      targetType: 'admin_user',
      targetId: member.email,
      severity: 'warning',
      details: { from: member.role, to: nextRole },
    })
    await loadAllData()
  }

  async function handleToggleTeamActive(member: DbAdminUser) {
    if (!supabase || !perms.canManageTeam) return
    if (member.email.toLowerCase() === userEmail.toLowerCase()) {
      setNotice({ kind: 'err', text: 'You cannot deactivate your own active admin session.' })
      return
    }
    const { error } = await supabase
      .from('admin_users')
      .update({ is_active: !member.is_active })
      .eq('id', member.id)
    if (error) {
      setNotice({ kind: 'err', text: error.message })
      return
    }
    await recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'admin.status_toggle',
      targetType: 'admin_user',
      targetId: member.email,
      severity: 'critical',
      details: { is_active: !member.is_active },
    })
    await loadAllData()
  }

  function handleExportOrdersCsv() {
    const header = ['Order ID', 'Reference', 'Customer', 'Email', 'Phone', 'Total', 'Status', 'Items']
    const rows = filteredOrders.map((o) =>
      [
        o.id,
        o.payment_reference,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.total_amount,
        o.status,
        o.items.map((i) => `${i.name} (${i.size}) x${i.qty}`).join('; '),
      ]
        .map(sanitizeCsvCell)
        .join(','),
    )
    downloadBlob(
      `chuchusofties-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8',
    )
    void recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'backup.orders_csv_export',
      targetType: 'orders',
      targetId: `${filteredOrders.length}-rows`,
    })
  }

  function handleExportJsonBackup() {
    if (!perms.canExportBackups) return
    const snapshot = {
      exported_at: new Date().toISOString(),
      exported_by: userEmail,
      platform: 'ChuChu Softies',
      counts: {
        products: products.length,
        orders: orders.length,
        subscriptions: subscriptions.length,
        audit_logs: auditLogs.length,
      },
      data: {
        products,
        orders,
        subscriptions,
        audit_logs: auditLogs,
      },
    }
    downloadBlob(
      `chuchusofties-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json;charset=utf-8',
    )
    void recordAuditLog({
      actorEmail: userEmail,
      actorRole: role,
      action: 'backup.full_json_export',
      targetType: 'database',
      targetId: 'snapshot',
      details: snapshot.counts,
    })
    setNotice({ kind: 'ok', text: 'Full JSON backup snapshot downloaded.' })
  }

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'subscriptions', label: 'Subscriptions', icon: Repeat },
    { id: 'security', label: 'Security & Audit', icon: ShieldCheck },
    { id: 'settings', label: 'Settings & Backup', icon: Settings },
  ]

  const sectionTitle = navItems.find((n) => n.id === section)?.label || 'Overview'

  return (
    <div className="adm-shell">
      {sidebarOpen && (
        <div
          className="adm-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={sidebarOpen ? 'adm-sidebar open' : 'adm-sidebar'} aria-label="Admin navigation">
        <div className="adm-sidebar-top">
          <Link to="/admin" className="adm-brand" onClick={() => setSection('overview')}>
            <img
              src="/assets/aistudio/chuchu_softies_logo_backgroundless_2c2254bc.png"
              alt="ChuChu Softies"
              width="32"
              height="32"
            />
            <span>ChuChu Softies</span>
          </Link>
          <button
            type="button"
            className="adm-icon-btn adm-mobile-only"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="adm-nav">
          {navItems.map((item) => {
            const NavIcon = item.icon
            const badge =
              item.id === 'orders' && pendingOrdersCount > 0
                ? pendingOrdersCount
                : item.id === 'messages' && unreadMessagesCount > 0
                  ? unreadMessagesCount
                  : item.id === 'security' && (!mfaState || mfaState.verifiedFactors.length === 0)
                    ? '!'
                    : null
            return (
              <button
                key={item.id}
                type="button"
                className={section === item.id ? 'adm-nav-item active' : 'adm-nav-item'}
                onClick={() => {
                  setSection(item.id)
                  setSidebarOpen(false)
                }}
              >
                <NavIcon size={17} />
                <span>{item.label}</span>
                {badge !== null && <span className="adm-nav-count">{badge}</span>}
              </button>
            )
          })}
        </nav>

        <div className="adm-sidebar-foot">
          <div className="adm-user-block">
            <strong>{fullName}</strong>
            <span>
              {ROLE_MATRIX[role].label} · {mfaState?.currentLevel === 'aal2' ? 'MFA AAL2' : 'AAL1'}
            </span>
          </div>
          <Link to="/shop" className="adm-foot-link">
            <span>View live storefront</span>
            <ArrowUpRight size={15} />
          </Link>
          <button type="button" className="adm-foot-link" onClick={() => void onSignOut()}>
            <span>Sign out</span>
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-icon-btn adm-mobile-only"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={19} />
            </button>
            <div className="adm-breadcrumb">
              <span className="adm-muted">Admin</span>
              <span aria-hidden="true">/</span>
              <strong>{sectionTitle}</strong>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <button
              type="button"
              className="adm-btn adm-btn-secondary"
              onClick={() => void loadAllData()}
              disabled={loading}
            >
              <RefreshCw size={15} />
              <span>{loading ? 'Syncing' : 'Refresh'}</span>
            </button>
            {perms.canManageProducts && (
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                onClick={() => {
                  setSection('products')
                  openCreateProduct()
                }}
              >
                <Plus size={15} />
                <span>Add product</span>
              </button>
            )}
          </div>
        </header>

        <main className="adm-content">
          {idleWarningSec !== null && (
            <div className="adm-alert adm-alert-warn" role="alert">
              <span>
                Inactivity lock: signing out in <strong>{idleWarningSec}s</strong> for session security.
                Move your mouse or click to stay signed in.
              </span>
            </div>
          )}

          {mfaState && mfaState.verifiedFactors.length === 0 && section !== 'security' && (
            <div className="adm-alert adm-alert-info">
              <span>
                Protect this admin account with Two-Factor Authentication (TOTP Authenticator).
              </span>
              <button
                type="button"
                className="adm-link"
                onClick={() => setSection('security')}
              >
                Enable MFA now
              </button>
            </div>
          )}

          {notice && (
            <div
              className={
                notice.kind === 'err' ? 'adm-alert adm-alert-err' : 'adm-alert adm-alert-ok'
              }
              role={notice.kind === 'err' ? 'alert' : 'status'}
            >
              <span>{notice.text}</span>
              <button type="button" className="adm-link" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          )}

          {/* ======================== OVERVIEW ======================== */}
          {section === 'overview' && (
            <div className="adm-stack">
              <div className="adm-kpis">
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Total order revenue</span>
                  <strong className="adm-kpi-val adm-mono">
                    {formatMarketMoney(totalRevenue, 'NG')}
                  </strong>
                  <span className="adm-kpi-sub">
                    From {orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded').length}{' '}
                    non-cancelled orders
                  </span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Total orders</span>
                  <strong className="adm-kpi-val adm-mono">{orders.length}</strong>
                  <span className="adm-kpi-sub">{pendingOrdersCount} awaiting action</span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Subscription MRR</span>
                  <strong className="adm-kpi-val adm-mono">
                    {formatMarketMoney(Math.round(monthlyRecurringRev), 'NG')}
                  </strong>
                  <span className="adm-kpi-sub">
                    {activeSubs.length} active {activeSubs.length === 1 ? 'subscriber' : 'subscribers'}
                  </span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Catalog &amp; customers</span>
                  <strong className="adm-kpi-val adm-mono">
                    {inStockCount}/{products.length} in stock
                  </strong>
                  <span className="adm-kpi-sub">{customers.length} unique customers</span>
                </article>
              </div>

              <div className="adm-grid-2-1">
                <RevenueChart orders={orders} />
                <StatusBreakdown orders={orders} />
              </div>

              <div className="adm-quick-strip" aria-label="Quick actions">
                <span className="adm-quick-label">Quick actions</span>
                <div className="adm-quick-btns">
                  {perms.canManageProducts && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary"
                      onClick={() => {
                        setSection('products')
                        openCreateProduct()
                      }}
                    >
                      <Plus size={15} /> New product
                    </button>
                  )}
                  <button
                    type="button"
                    className="adm-btn adm-btn-secondary"
                    onClick={() => {
                      setOrderStatusFilter('pending')
                      setSection('orders')
                    }}
                  >
                    <ShoppingBag size={15} /> Review pending ({pendingOrdersCount})
                  </button>
                  {perms.canExportBackups && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary"
                      onClick={handleExportJsonBackup}
                    >
                      <Download size={15} /> Download backup
                    </button>
                  )}
                  <button
                    type="button"
                    className="adm-btn adm-btn-secondary"
                    onClick={() => setSection('security')}
                  >
                    <ShieldCheck size={15} /> Security &amp; MFA
                  </button>
                </div>
              </div>

              <div className="adm-grid-2">
                <section className="adm-panel">
                  <div className="adm-panel-head">
                    <h3>Recent orders</h3>
                    <button
                      type="button"
                      className="adm-link"
                      onClick={() => setSection('orders')}
                    >
                      View all orders
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="adm-empty-inline">
                      No orders yet. Orders submitted on checkout appear here immediately.
                    </p>
                  ) : (
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Ref</th>
                            <th>Status</th>
                            <th className="adm-num">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orders.slice(0, 5).map((o) => (
                            <tr
                              key={o.id}
                              onClick={() => {
                                setSelectedOrder(o)
                                setSection('orders')
                              }}
                              className="adm-row-click"
                            >
                              <td>{o.customer_name || 'Customer'}</td>
                              <td className="adm-mono">{o.payment_reference || o.id.slice(0, 8)}</td>
                              <td>
                                <span className={`adm-status status-${o.status}`}>{o.status}</span>
                              </td>
                              <td className="adm-num adm-mono">
                                {formatMarketMoney(o.total_amount, 'NG')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="adm-panel">
                  <div className="adm-panel-head">
                    <h3>Recent security &amp; audit events</h3>
                    <button
                      type="button"
                      className="adm-link"
                      onClick={() => setSection('security')}
                    >
                      Open logbook
                    </button>
                  </div>
                  {auditLogs.length === 0 && securityEvents.length === 0 ? (
                    <p className="adm-empty-inline">
                      Administrative edits, login attempts, and MFA checks appear here in real time.
                    </p>
                  ) : (
                    <ul className="adm-activity-list">
                      {auditLogs.slice(0, 5).map((log) => (
                        <li key={log.id}>
                          <div>
                            <strong>{log.action}</strong>
                            <span>
                              {log.actor_email} · {log.target_type} ({log.target_id.slice(0, 14)})
                            </span>
                          </div>
                          <span className="adm-mono">{formatDateTime(log.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ======================== ORDERS ======================== */}
          {section === 'orders' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <div className="adm-search-box">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Search customer name, email, phone, or reference…"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                  />
                </div>
                <div className="adm-toolbar-right">
                  {perms.canExportBackups && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary"
                      onClick={handleExportOrdersCsv}
                    >
                      <Download size={15} /> Export CSV
                    </button>
                  )}
                </div>
              </div>

              <div className="adm-filter-strip" role="group" aria-label="Filter orders by status">
                {(['all', ...ORDER_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={orderStatusFilter === st ? 'adm-filter active' : 'adm-filter'}
                    onClick={() => setOrderStatusFilter(st)}
                  >
                    {st === 'all' ? `All (${orders.length})` : st}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="adm-empty-box">
                  <p>No orders match your current filter.</p>
                </div>
              ) : (
                <section className="adm-panel">
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Customer</th>
                          <th>Items</th>
                          <th>Status</th>
                          <th className="adm-num">Total</th>
                          <th className="adm-num">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="adm-mono">
                              {order.payment_reference || order.id.slice(0, 8)}
                            </td>
                            <td>
                              <div className="adm-cell-stack">
                                <strong>{order.customer_name || 'Guest'}</strong>
                                <span>{order.customer_email || order.customer_phone}</span>
                              </div>
                            </td>
                            <td>
                              {order.items.reduce((sum, i) => sum + i.qty, 0)} item(s)
                            </td>
                            <td>
                              {perms.canManageOrders ? (
                                <select
                                  aria-label={`Status for order ${order.payment_reference || order.id}`}
                                  className={`adm-status-select status-${order.status}`}
                                  value={order.status}
                                  onChange={(e) =>
                                    void handleOrderStatus(order, e.target.value as OrderStatus)
                                  }
                                >
                                  {ORDER_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={`adm-status status-${order.status}`}>
                                  {order.status}
                                </span>
                              )}
                            </td>
                            <td className="adm-num adm-mono">
                              {formatMarketMoney(order.total_amount, 'NG')}
                            </td>
                            <td className="adm-num">
                              <button
                                type="button"
                                className="adm-link"
                                onClick={() => setSelectedOrder(order)}
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ======================== PRODUCTS ======================== */}
          {section === 'products' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <div className="adm-search-box">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Search products by name, category, or description…"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                  />
                </div>
                <div className="adm-toolbar-right">
                  {products.length === 0 && perms.canManageProducts && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary"
                      disabled={seedingCatalog}
                      onClick={() => void handleSeedCatalog()}
                    >
                      {seedingCatalog ? 'Importing…' : 'Import 6 starter products'}
                    </button>
                  )}
                  {perms.canManageProducts && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-primary"
                      onClick={openCreateProduct}
                    >
                      <Plus size={15} /> Add product
                    </button>
                  )}
                </div>
              </div>

              <div className="adm-filter-strip" role="group" aria-label="Stock filter">
                {(
                  [
                    ['all', `All (${products.length})`],
                    ['in_stock', `In stock (${inStockCount})`],
                    ['out_of_stock', `Out of stock (${products.length - inStockCount})`],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={productStockFilter === val ? 'adm-filter active' : 'adm-filter'}
                    onClick={() => setProductStockFilter(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="adm-empty-box">
                  <p>No products in Supabase match this view.</p>
                  {perms.canManageProducts && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-primary"
                      onClick={openCreateProduct}
                    >
                      Add first product
                    </button>
                  )}
                </div>
              ) : (
                <section className="adm-panel">
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Price (NGN)</th>
                          <th>Availability</th>
                          <th className="adm-num">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((item) => (
                          <tr key={item.id}>
                            <td>
                              <div className="adm-prod-cell">
                                <div className="adm-thumb">
                                  {item.image_url && isSafeMediaUrl(item.image_url) ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.name}
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <span>Img</span>
                                  )}
                                </div>
                                <div className="adm-cell-stack">
                                  <strong>{item.name}</strong>
                                  <span>{item.description || 'No description'}</span>
                                </div>
                              </div>
                            </td>
                            <td className="adm-mono">
                              {formatMarketMoney(Number(item.price), 'NG')}
                              {item.price_ghs ? (
                                <small className="adm-sub-price">
                                  GH₵{Number(item.price_ghs).toLocaleString('en-US')}
                                </small>
                              ) : null}
                            </td>
                            <td>
                              {perms.canManageProducts ? (
                                <button
                                  type="button"
                                  className={
                                    item.in_stock ? 'adm-stock-toggle on' : 'adm-stock-toggle off'
                                  }
                                  onClick={() => void handleToggleStock(item)}
                                >
                                  {item.in_stock ? 'In stock' : 'Out of stock'}
                                </button>
                              ) : (
                                <span
                                  className={`adm-status ${item.in_stock ? 'status-paid' : 'status-cancelled'}`}
                                >
                                  {item.in_stock ? 'In stock' : 'Out of stock'}
                                </span>
                              )}
                            </td>
                            <td className="adm-num">
                              <div className="adm-row-actions">
                                {perms.canManageProducts && (
                                  <button
                                    type="button"
                                    className="adm-link"
                                    onClick={() => openEditProduct(item)}
                                  >
                                    Edit
                                  </button>
                                )}
                                {perms.canDeleteProducts &&
                                  (confirmDeleteProductId === item.id ? (
                                    <span className="adm-del-confirm">
                                      <button
                                        type="button"
                                        className="adm-link-danger"
                                        onClick={() => void handleDeleteProduct(item)}
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        className="adm-link"
                                        onClick={() => setConfirmDeleteProductId(null)}
                                      >
                                        Cancel
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      className="adm-icon-danger"
                                      aria-label={`Delete ${item.name}`}
                                      onClick={() => setConfirmDeleteProductId(item.id)}
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ======================== CUSTOMERS ======================== */}
          {section === 'customers' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <div className="adm-search-box">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Search customers by name, email, or phone…"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                </div>
                <div className="adm-filter-strip" role="group" aria-label="Filter customers">
                  {(
                    [
                      ['all', `All (${customers.length})`],
                      ['repeat', 'Repeat buyers'],
                      ['subscribers', 'Subscribers'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={customerFilter === val ? 'adm-filter active' : 'adm-filter'}
                      onClick={() => setCustomerFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="adm-empty-box">
                  <p>
                    No customer profiles yet. Customer profiles build automatically as orders and
                    subscriptions come in.
                  </p>
                </div>
              ) : (
                <section className="adm-panel">
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Phone</th>
                          <th className="adm-num">Orders</th>
                          <th className="adm-num">Subscriptions</th>
                          <th className="adm-num">Lifetime spend</th>
                          <th className="adm-num">Profile</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCustomers.map((c) => (
                          <tr key={c.email + c.phone}>
                            <td>
                              <div className="adm-cell-stack">
                                <strong>{c.name}</strong>
                                <span>{c.email}</span>
                              </div>
                            </td>
                            <td className="adm-mono">{c.phone}</td>
                            <td className="adm-num adm-mono">{c.orderCount}</td>
                            <td className="adm-num adm-mono">{c.subscriptions.length}</td>
                            <td className="adm-num adm-mono">
                              {formatMarketMoney(c.totalSpent, 'NG')}
                            </td>
                            <td className="adm-num">
                              <button
                                type="button"
                                className="adm-link"
                                onClick={() => setSelectedCustomer(c)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ======================== SUBSCRIPTIONS ======================== */}
          {section === 'subscriptions' && (
            <div className="adm-stack">
              <div className="adm-kpis">
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Active subscriptions</span>
                  <strong className="adm-kpi-val adm-mono">{activeSubs.length}</strong>
                  <span className="adm-kpi-sub">Auto-renewing plans</span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Monthly recurring revenue</span>
                  <strong className="adm-kpi-val adm-mono">
                    {formatMarketMoney(Math.round(monthlyRecurringRev), 'NG')}
                  </strong>
                  <span className="adm-kpi-sub">Normalized MRR</span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Past due / Paused</span>
                  <strong className="adm-kpi-val adm-mono">
                    {
                      subscriptions.filter((s) => s.status === 'past_due' || s.status === 'paused')
                        .length
                    }
                  </strong>
                  <span className="adm-kpi-sub">Requires follow-up</span>
                </article>
                <article className="adm-kpi">
                  <span className="adm-kpi-label">Expired / Cancelled</span>
                  <strong className="adm-kpi-val adm-mono">
                    {
                      subscriptions.filter(
                        (s) => s.status === 'expired' || s.status === 'cancelled',
                      ).length
                    }
                  </strong>
                  <span className="adm-kpi-sub">Retention opportunities</span>
                </article>
              </div>

              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h3>Subscription plans (SaaS recurring catalog)</h3>
                    <p className="adm-muted">
                      Plans designed for automated recurring billing via Bachs.io once customer
                      subscriptions go live.
                    </p>
                  </div>
                  {perms.canManageSubscriptions && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-primary"
                      onClick={() => setSubDrawerOpen(true)}
                    >
                      <Plus size={15} /> Add subscriber
                    </button>
                  )}
                </div>
                <div className="adm-plans-grid">
                  {STARTER_PLANS.map((plan) => (
                    <article key={plan.name} className="adm-plan-card">
                      <strong>{plan.name}</strong>
                      <p className="adm-plan-price adm-mono">
                        {formatMarketMoney(plan.amount, 'NG')} <span>/ {plan.cadence}</span>
                      </p>
                      <p className="adm-muted">{plan.detail}</p>
                    </article>
                  ))}
                </div>
              </section>

              <div className="adm-filter-strip" role="group" aria-label="Filter subscriptions">
                {(['all', ...SUBSCRIPTION_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={subFilter === st ? 'adm-filter active' : 'adm-filter'}
                    onClick={() => setSubFilter(st)}
                  >
                    {st === 'all' ? `All (${subscriptions.length})` : st.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {!schemaFlags.subscriptionsTable ? (
                <div className="adm-empty-box">
                  <p>
                    Your Supabase <code>subscriptions</code> table is not provisioned yet. Run the
                    updated <code>supabase_setup.sql</code> in Supabase SQL Editor to store and
                    manage recurring subscriptions here.
                  </p>
                  <button
                    type="button"
                    className="adm-btn adm-btn-secondary"
                    onClick={() => setSection('settings')}
                  >
                    View SQL setup
                  </button>
                </div>
              ) : filteredSubscriptions.length === 0 ? (
                <div className="adm-empty-box">
                  <p>No subscriptions found in this status.</p>
                </div>
              ) : (
                <section className="adm-panel">
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Subscriber</th>
                          <th>Plan</th>
                          <th>Cadence</th>
                          <th>Next renewal</th>
                          <th>Status</th>
                          <th className="adm-num">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSubscriptions.map((sub) => (
                          <tr key={sub.id}>
                            <td>
                              <div className="adm-cell-stack">
                                <strong>{sub.customer_name}</strong>
                                <span>{sub.customer_email}</span>
                              </div>
                            </td>
                            <td>{sub.plan_name}</td>
                            <td>{sub.cadence}</td>
                            <td className="adm-mono">{sub.next_billing_at}</td>
                            <td>
                              {perms.canManageSubscriptions ? (
                                <select
                                  aria-label={`Subscription status for ${sub.customer_name}`}
                                  className={`adm-status-select status-${sub.status}`}
                                  value={sub.status}
                                  onChange={(e) =>
                                    void handleSubscriptionStatus(
                                      sub,
                                      e.target.value as SubscriptionStatus,
                                    )
                                  }
                                >
                                  {SUBSCRIPTION_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st.replace('_', ' ')}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={`adm-status status-${sub.status}`}>
                                  {sub.status}
                                </span>
                              )}
                            </td>
                            <td className="adm-num adm-mono">
                              {formatMarketMoney(sub.amount, sub.currency === 'GHS' ? 'GH' : 'NG')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ======================== CONTACT MESSAGES ======================== */}
          {section === 'messages' && (
            <div className="adm-stack">
              <div className="adm-toolbar">
                <div className="adm-search-box">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Search sender name, email, reference, or message…"
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="adm-filter-strip" role="group" aria-label="Filter contact messages">
                {(['all', ...CONTACT_MESSAGE_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={msgFilter === st ? 'adm-filter active' : 'adm-filter'}
                    onClick={() => setMsgFilter(st)}
                  >
                    {st === 'all' ? `All (${contactMessages.length})` : st.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {!schemaFlags.messagesTable ? (
                <div className="adm-empty-box">
                  <p>
                    Run the updated <code>supabase_setup.sql</code> in Supabase SQL Editor to
                    activate the <code>contact_messages</code> inbox table.
                  </p>
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="adm-empty-box">
                  <p>No customer messages match your filter.</p>
                </div>
              ) : (
                <section className="adm-panel">
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Sender</th>
                          <th>Topic</th>
                          <th>Status</th>
                          <th>Received</th>
                          <th className="adm-num">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMessages.map((msg) => (
                          <tr key={msg.id}>
                            <td className="adm-mono">{msg.reference_code}</td>
                            <td>
                              <div className="adm-cell-stack">
                                <strong>{msg.sender_name}</strong>
                                <span>{msg.sender_email}</span>
                              </div>
                            </td>
                            <td>{msg.topic}</td>
                            <td>
                              {perms.canManageOrders ? (
                                <select
                                  aria-label={`Status for message ${msg.reference_code}`}
                                  className={`adm-status-select status-${msg.status}`}
                                  value={msg.status}
                                  onChange={(e) =>
                                    void handleContactMessageStatus(
                                      msg,
                                      e.target.value as ContactMessageStatus,
                                    )
                                  }
                                >
                                  {CONTACT_MESSAGE_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st.replace('_', ' ')}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={`adm-status status-${msg.status}`}>
                                  {msg.status.replace('_', ' ')}
                                </span>
                              )}
                            </td>
                            <td className="adm-mono">{formatDateTime(msg.created_at)}</td>
                            <td className="adm-num">
                              <button
                                type="button"
                                className="adm-link"
                                onClick={() => setSelectedMessage(msg)}
                              >
                                Read
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ======================== SECURITY & AUDIT ======================== */}
          {section === 'security' && (
            <div className="adm-stack">
              <div className="adm-grid-2">
                {/* MFA Manager */}
                <section className="adm-panel">
                  <div className="adm-panel-head">
                    <div>
                      <h3>Multi-Factor Authentication (TOTP)</h3>
                      <p className="adm-muted">
                        Require a 6-digit authenticator code whenever signing into this admin
                        account.
                      </p>
                    </div>
                  </div>

                  {mfaState && mfaState.verifiedFactors.length > 0 ? (
                    <div className="adm-mfa-active">
                      <div className="adm-mfa-row">
                        <CheckCircle2 size={18} className="adm-ok-icon" />
                        <div>
                          <strong>MFA enabled ({mfaState.currentLevel?.toUpperCase() || 'AAL2'})</strong>
                          <p className="adm-muted">
                            Active factor: {mfaState.verifiedFactors[0].friendlyName}
                          </p>
                        </div>
                      </div>
                      {perms.canManageSecurity && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-secondary"
                          onClick={() => void handleDisableMfa(mfaState.verifiedFactors[0].id)}
                        >
                          Remove authenticator
                        </button>
                      )}
                    </div>
                  ) : enrollData ? (
                    <form className="adm-mfa-enroll" onSubmit={handleConfirmMfaEnroll}>
                      <p className="adm-muted">
                        1. Scan this QR code in Google Authenticator, Authy, or 1Password:
                      </p>
                      <div className="adm-qr-box">
                        <img src={enrollData.qrCode} alt="TOTP MFA QR code" />
                      </div>
                      <p className="adm-muted">
                        Or enter secret manually: <code className="adm-mono">{enrollData.secret}</code>
                      </p>
                      <label className="adm-inline-field">
                        2. Enter 6-digit verification code
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={enrollCode}
                          onChange={(e) => setEnrollCode(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="123456"
                        />
                      </label>
                      <div className="adm-row-actions">
                        <button
                          type="submit"
                          className="adm-btn adm-btn-primary"
                          disabled={enrollSubmitting || enrollCode.length !== 6}
                        >
                          {enrollSubmitting ? 'Verifying…' : 'Verify & activate MFA'}
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn-secondary"
                          onClick={() => setEnrollData(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div>
                      <p className="adm-muted">
                        No TOTP authenticator is currently enrolled for{' '}
                        <span className="adm-mono">{userEmail}</span>.
                      </p>
                      <button
                        type="button"
                        className="adm-btn adm-btn-primary"
                        onClick={() => void handleStartMfaEnroll()}
                      >
                        <KeyRound size={15} /> Set up Authenticator MFA
                      </button>
                    </div>
                  )}
                </section>

                {/* Role-Based Access Control (Team) */}
                <section className="adm-panel">
                  <div className="adm-panel-head">
                    <div>
                      <h3>Admin team &amp; roles (RBAC)</h3>
                      <p className="adm-muted">
                        Control which accounts can enter `/admin` and what actions each role permits.
                      </p>
                    </div>
                  </div>

                  {!schemaFlags.adminUsersTable ? (
                    <p className="adm-muted">
                      Bootstrap owner mode active (<span className="adm-mono">{userEmail}</span> ·
                      Super Admin). Run <code>supabase_setup.sql</code> to manage multi-admin RBAC
                      roles in the database.
                    </p>
                  ) : (
                    <>
                      {perms.canManageTeam && (
                        <form className="adm-team-form" onSubmit={handleAddAdminMember}>
                          <input
                            type="email"
                            required
                            placeholder="teammate@chuchusofties.com"
                            value={teamEmail}
                            onChange={(e) => setTeamEmail(e.target.value)}
                          />
                          <input
                            type="text"
                            placeholder="Full name"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                          />
                          <select
                            aria-label="Assign role"
                            value={teamRole}
                            onChange={(e) => setTeamRole(e.target.value as AdminRole)}
                          >
                            {ADMIN_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_MATRIX[r].label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="adm-btn adm-btn-primary"
                            disabled={savingTeam}
                          >
                            {savingTeam ? 'Saving…' : 'Authorize'}
                          </button>
                        </form>
                      )}

                      <ul className="adm-team-list">
                        {adminTeam.map((member) => (
                          <li key={member.id}>
                            <div>
                              <strong>{member.full_name}</strong>
                              <span>
                                {member.email} · {member.is_active ? 'Active' : 'Suspended'}
                              </span>
                            </div>
                            <div className="adm-row-actions">
                              {perms.canManageTeam ? (
                                <>
                                  <select
                                    aria-label={`Role for ${member.email}`}
                                    value={member.role}
                                    onChange={(e) =>
                                      void handleUpdateTeamRole(member, e.target.value as AdminRole)
                                    }
                                  >
                                    {ADMIN_ROLES.map((r) => (
                                      <option key={r} value={r}>
                                        {ROLE_MATRIX[r].label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="adm-link"
                                    onClick={() => void handleToggleTeamActive(member)}
                                  >
                                    {member.is_active ? 'Suspend' : 'Restore'}
                                  </button>
                                </>
                              ) : (
                                <span className="adm-muted">{ROLE_MATRIX[member.role].label}</span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              </div>

              {/* Security Monitoring Feed */}
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h3>Security monitoring</h3>
                    <p className="adm-muted">
                      Tracks failed sign-in attempts, 5-strike lockouts, MFA verifications, idle
                      timeouts, and blocked unauthorized attempts.
                    </p>
                  </div>
                </div>
                {securityEvents.length === 0 ? (
                  <p className="adm-empty-inline">No security alerts recorded yet.</p>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Account</th>
                          <th>Detail</th>
                          <th className="adm-num">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {securityEvents.slice(0, 20).map((ev) => (
                          <tr key={ev.id}>
                            <td className="adm-mono">{ev.event_type}</td>
                            <td>{ev.email}</td>
                            <td>{ev.detail}</td>
                            <td className="adm-num adm-mono">{formatDateTime(ev.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Audit Logs */}
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h3>Audit trail</h3>
                    <p className="adm-muted">
                      Immutable record of product, pricing, order, subscription, team, and backup
                      actions.
                    </p>
                  </div>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="adm-empty-inline">No administrative changes logged yet.</p>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Action</th>
                          <th>Actor</th>
                          <th>Target</th>
                          <th>Details</th>
                          <th className="adm-num">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.slice(0, 30).map((log) => (
                          <tr key={log.id}>
                            <td className="adm-mono">{log.action}</td>
                            <td>
                              {log.actor_email} ({log.actor_role})
                            </td>
                            <td className="adm-mono">
                              {log.target_type}:{log.target_id.slice(0, 12)}
                            </td>
                            <td className="adm-mono">
                              {Object.keys(log.details || {}).length > 0
                                ? JSON.stringify(log.details)
                                : '—'}
                            </td>
                            <td className="adm-num adm-mono">{formatDateTime(log.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ======================== SETTINGS & BACKUP ======================== */}
          {section === 'settings' && (
            <div className="adm-stack">
              <div className="adm-grid-2">
                <section className="adm-panel">
                  <h3>Session &amp; password security</h3>
                  <p className="adm-muted">
                    Supabase Auth hashes all passwords server-side using bcrypt/argon2 and stores zero
                    secrets in the browser.
                  </p>
                  <div className="adm-setting-row">
                    <label htmlFor="idle-timeout-select">Automatic inactivity sign-out</label>
                    <select
                      id="idle-timeout-select"
                      value={idleMinutes}
                      onChange={(e) => {
                        const mins = Number(e.target.value)
                        setIdleMinutes(mins)
                        try {
                          window.localStorage.setItem(IDLE_STORAGE_KEY, String(mins))
                        } catch {
                          // ignore
                        }
                        setNotice({
                          kind: 'ok',
                          text: `Idle auto-logout set to ${mins} minutes.`,
                        })
                      }}
                    >
                      <option value={10}>10 minutes</option>
                      <option value={15}>15 minutes (Recommended)</option>
                      <option value={30}>30 minutes</option>
                    </select>
                  </div>
                  <div className="adm-setting-row">
                    <div>
                      <strong>Global session revocation</strong>
                      <p className="adm-muted">Invalidate refresh tokens across all open devices.</p>
                    </div>
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary"
                      onClick={async () => {
                        if (!supabase) return
                        await supabase.auth.signOut({ scope: 'global' })
                      }}
                    >
                      Sign out all devices
                    </button>
                  </div>
                </section>

                <section className="adm-panel">
                  <h3>Backup &amp; recovery</h3>
                  <p className="adm-muted">
                    Export a complete JSON snapshot of products, orders, subscriptions, and audit
                    logs anytime. Supabase also provides scheduled database backups in Project
                    Settings → Database → Backups.
                  </p>
                  <div className="adm-row-actions">
                    {perms.canExportBackups && (
                      <>
                        <button
                          type="button"
                          className="adm-btn adm-btn-primary"
                          onClick={handleExportJsonBackup}
                        >
                          <Download size={15} /> Download JSON snapshot
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn-secondary"
                          onClick={handleExportOrdersCsv}
                        >
                          <Download size={15} /> Orders CSV
                        </button>
                      </>
                    )}
                  </div>
                </section>
              </div>

              <section className="adm-panel">
                <div className="adm-panel-head">
                  <div>
                    <h3>Database &amp; payment readiness</h3>
                    <p className="adm-muted">
                      Live status of your Supabase tables and Bachs.io payment gateway readiness.
                    </p>
                  </div>
                </div>
                <div className="adm-readiness-grid">
                  <div>
                    <span>Core Products &amp; Orders</span>
                    <strong className="adm-ok-text">Connected</strong>
                  </div>
                  <div>
                    <span>Subscriptions Table</span>
                    <strong className={schemaFlags.subscriptionsTable ? 'adm-ok-text' : 'adm-warn-text'}>
                      {schemaFlags.subscriptionsTable ? 'Active' : 'Run SQL setup'}
                    </strong>
                  </div>
                  <div>
                    <span>RBAC Admin Directory</span>
                    <strong className={schemaFlags.adminUsersTable ? 'adm-ok-text' : 'adm-warn-text'}>
                      {schemaFlags.adminUsersTable ? 'Active' : 'Owner bootstrap'}
                    </strong>
                  </div>
                  <div>
                    <span>Audit &amp; Security Tables</span>
                    <strong className={schemaFlags.auditTable ? 'adm-ok-text' : 'adm-warn-text'}>
                      {schemaFlags.auditTable ? 'Active' : 'Session buffer'}
                    </strong>
                  </div>
                  <div>
                    <span>Contact Inbox Table</span>
                    <strong className={schemaFlags.messagesTable ? 'adm-ok-text' : 'adm-warn-text'}>
                      {schemaFlags.messagesTable ? 'Active' : 'Run SQL setup'}
                    </strong>
                  </div>
                  <div>
                    <span>Payment Gateway</span>
                    <strong>
                      <CreditCard size={14} /> Bachs.io (NGN &amp; GHS)
                    </strong>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* ======================== ORDER DETAIL DRAWER ======================== */}
      {selectedOrder && (
        <div className="adm-drawer-backdrop" onClick={() => setSelectedOrder(null)}>
          <aside
            className="adm-drawer"
            aria-label="Order details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <div>
                <span className="adm-muted">Order reference</span>
                <h2>{selectedOrder.payment_reference || selectedOrder.id.slice(0, 8)}</h2>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="adm-drawer-body">
              <div className="adm-detail-block">
                <span className="adm-muted">Customer</span>
                <strong>{selectedOrder.customer_name}</strong>
                <a className="adm-link" href={`mailto:${selectedOrder.customer_email}`}>
                  {selectedOrder.customer_email}
                </a>
                <a className="adm-link" href={`tel:${selectedOrder.customer_phone}`}>
                  {selectedOrder.customer_phone}
                </a>
              </div>

              {perms.canManageOrders && (
                <div className="adm-detail-block">
                  <label>
                    Update order status
                    <select
                      value={selectedOrder.status}
                      onChange={(e) =>
                        void handleOrderStatus(selectedOrder, e.target.value as OrderStatus)
                      }
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="adm-detail-block">
                <span className="adm-muted">Line items</span>
                <ul className="adm-line-items">
                  {selectedOrder.items.map((line, i) => (
                    <li key={`${selectedOrder.id}-line-${i}`}>
                      <span>
                        {line.name} ({line.size}) × {line.qty}
                      </span>
                      <span className="adm-mono">
                        {line.unit_price !== null
                          ? formatMarketMoney(line.unit_price * line.qty, 'NG')
                          : 'Quote'}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="adm-line-total">
                  <strong>Total</strong>
                  <strong className="adm-mono">
                    {formatMarketMoney(selectedOrder.total_amount, 'NG')}
                  </strong>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ======================== PRODUCT CREATE/EDIT DRAWER ======================== */}
      {productDrawerOpen && (
        <div className="adm-drawer-backdrop" onClick={() => setProductDrawerOpen(false)}>
          <aside
            className="adm-drawer"
            aria-label={editingProductId ? 'Edit product' : 'Add product'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <h2>{editingProductId ? 'Edit product' : 'Add new product'}</h2>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close product form"
                onClick={() => setProductDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form className="adm-drawer-body adm-form-stack" onSubmit={handleSaveProduct}>
              <label>
                Product name
                <input
                  required
                  value={productForm.name}
                  onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Sanitary Pads – 300mm"
                />
              </label>

              <div className="adm-grid-2-tight">
                <label>
                  Price (NGN)
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={productForm.price}
                    onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
                    placeholder="2400"
                  />
                </label>
                <label>
                  Category
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm((f) => ({ ...f, category: e.target.value }))}
                  >
                    {categories
                      .filter((c) => c !== 'Shop all')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {schemaFlags.extendedProducts && (
                <div className="adm-grid-2-tight">
                  <label>
                    Price (GHS, optional)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.price_ghs}
                      onChange={(e) => setProductForm((f) => ({ ...f, price_ghs: e.target.value }))}
                      placeholder="Pending"
                    />
                  </label>
                  <label>
                    Stock quantity (optional)
                    <input
                      type="number"
                      min="0"
                      value={productForm.stock_qty}
                      onChange={(e) => setProductForm((f) => ({ ...f, stock_qty: e.target.value }))}
                      placeholder="e.g. 120"
                    />
                  </label>
                </div>
              )}

              <label>
                Image or video URL
                <input
                  value={productForm.image_url}
                  onChange={(e) => setProductForm((f) => ({ ...f, image_url: e.target.value }))}
                  placeholder="/assets/... or https://..."
                />
              </label>

              <div className="adm-upload-row">
                <label className="adm-upload-btn">
                  <Upload size={14} />
                  <span>{uploadingImage ? 'Uploading…' : 'Upload to Supabase Storage'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,video/mp4"
                    disabled={uploadingImage}
                    onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              {productForm.image_url && isSafeMediaUrl(productForm.image_url) && (
                <div className="adm-media-preview">
                  <img
                    src={productForm.image_url.trim()}
                    alt="Product preview"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              <label>
                Description
                <textarea
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Customer-facing product summary"
                />
              </label>

              <label className="adm-check-row">
                <input
                  type="checkbox"
                  checked={productForm.in_stock}
                  onChange={(e) => setProductForm((f) => ({ ...f, in_stock: e.target.checked }))}
                />
                <span>In stock (available for immediate purchase)</span>
              </label>

              <div className="adm-drawer-foot">
                <button
                  type="submit"
                  className="adm-btn adm-btn-primary"
                  disabled={savingProduct}
                >
                  {savingProduct ? 'Saving…' : editingProductId ? 'Save changes' : 'Create product'}
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setProductDrawerOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* ======================== CUSTOMER PROFILE DRAWER ======================== */}
      {selectedCustomer && (
        <div className="adm-drawer-backdrop" onClick={() => setSelectedCustomer(null)}>
          <aside
            className="adm-drawer"
            aria-label="Customer profile"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <div>
                <span className="adm-muted">Customer profile</span>
                <h2>{selectedCustomer.name}</h2>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close customer profile"
                onClick={() => setSelectedCustomer(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div className="adm-detail-block">
                <a className="adm-link" href={`mailto:${selectedCustomer.email}`}>
                  {selectedCustomer.email}
                </a>
                <span className="adm-mono">{selectedCustomer.phone}</span>
                <p className="adm-muted">
                  Lifetime spend:{' '}
                  <strong className="adm-mono">
                    {formatMarketMoney(selectedCustomer.totalSpent, 'NG')}
                  </strong>{' '}
                  across {selectedCustomer.orderCount} order(s)
                </p>
              </div>

              <div className="adm-detail-block">
                <span className="adm-muted">Order history</span>
                <ul className="adm-line-items">
                  {selectedCustomer.orders.map((o) => (
                    <li key={o.id}>
                      <span>
                        <strong className="adm-mono">{o.payment_reference || o.id.slice(0, 8)}</strong>{' '}
                        · {o.status}
                      </span>
                      <span className="adm-mono">{formatMarketMoney(o.total_amount, 'NG')}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ======================== NEW SUBSCRIPTION DRAWER ======================== */}
      {subDrawerOpen && (
        <div className="adm-drawer-backdrop" onClick={() => setSubDrawerOpen(false)}>
          <aside
            className="adm-drawer"
            aria-label="Add subscriber"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <h2>Add subscriber</h2>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close subscription form"
                onClick={() => setSubDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="adm-drawer-body adm-form-stack" onSubmit={handleSaveSubscription}>
              <label>
                Customer name
                <input
                  required
                  value={subForm.customer_name}
                  onChange={(e) => setSubForm((s) => ({ ...s, customer_name: e.target.value }))}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={subForm.customer_email}
                  onChange={(e) => setSubForm((s) => ({ ...s, customer_email: e.target.value }))}
                />
              </label>
              <label>
                Phone
                <input
                  required
                  value={subForm.customer_phone}
                  onChange={(e) => setSubForm((s) => ({ ...s, customer_phone: e.target.value }))}
                />
              </label>
              <label>
                Plan
                <select
                  value={subForm.plan_name}
                  onChange={(e) => {
                    const matched = STARTER_PLANS.find((p) => p.name === e.target.value)
                    setSubForm((s) => ({
                      ...s,
                      plan_name: e.target.value,
                      product_name: matched?.product || s.product_name,
                      cadence: matched?.cadence || s.cadence,
                      amount: matched ? String(matched.amount) : s.amount,
                    }))
                  }}
                >
                  {STARTER_PLANS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="adm-grid-2-tight">
                <label>
                  Amount
                  <input
                    type="number"
                    required
                    min="0"
                    value={subForm.amount}
                    onChange={(e) => setSubForm((s) => ({ ...s, amount: e.target.value }))}
                  />
                </label>
                <label>
                  Next billing date
                  <input
                    type="date"
                    required
                    value={subForm.next_billing_at}
                    onChange={(e) => setSubForm((s) => ({ ...s, next_billing_at: e.target.value }))}
                  />
                </label>
              </div>
              <div className="adm-drawer-foot">
                <button type="submit" className="adm-btn adm-btn-primary" disabled={savingSub}>
                  {savingSub ? 'Saving…' : 'Save subscription'}
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setSubDrawerOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* ======================== MESSAGE DETAIL DRAWER ======================== */}
      {selectedMessage && (
        <div className="adm-drawer-backdrop" onClick={() => setSelectedMessage(null)}>
          <aside
            className="adm-drawer"
            aria-label="Customer message"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-drawer-head">
              <div>
                <span className="adm-muted">Message reference</span>
                <h2>{selectedMessage.reference_code}</h2>
              </div>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Close message"
                onClick={() => setSelectedMessage(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div className="adm-detail-block">
                <span className="adm-muted">From</span>
                <strong>{selectedMessage.sender_name}</strong>
                <a className="adm-link" href={`mailto:${selectedMessage.sender_email}`}>
                  {selectedMessage.sender_email}
                </a>
                {selectedMessage.sender_phone && (
                  <a className="adm-link" href={`tel:${selectedMessage.sender_phone}`}>
                    {selectedMessage.sender_phone}
                  </a>
                )}
                <span className="adm-muted">
                  Routed to {selectedMessage.target_email} · {formatDateTime(selectedMessage.created_at)}
                </span>
              </div>

              {perms.canManageOrders && (
                <div className="adm-detail-block">
                  <label>
                    Status
                    <select
                      value={selectedMessage.status}
                      onChange={(e) =>
                        void handleContactMessageStatus(
                          selectedMessage,
                          e.target.value as ContactMessageStatus,
                        )
                      }
                    >
                      {CONTACT_MESSAGE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="adm-detail-block">
                <span className="adm-muted">Message</span>
                <p className="adm-msg-body">{selectedMessage.message}</p>
              </div>

              <div className="adm-drawer-foot">
                <a
                  className="adm-btn adm-btn-primary"
                  href={`mailto:${selectedMessage.sender_email}?subject=${encodeURIComponent(
                    `Re: ChuChu Softies (${selectedMessage.reference_code})`,
                  )}`}
                >
                  Reply via email
                </a>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setSelectedMessage(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
