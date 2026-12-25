import {
  normalizeAdminRole,
  supabase,
  type AdminRole,
  type AuditSeverity,
  type DbAdminUser,
  type DbAuditLog,
  type DbSecurityEvent,
  type SecurityEventType,
} from './supabase'

export const BOOTSTRAP_OWNER_EMAIL = 'splendourkalu0@gmail.com'
export const MAX_LOGIN_ATTEMPTS = 5
export const LOCKOUT_MS = 5 * 60 * 1000
export const DEFAULT_IDLE_MINUTES = 15

export type RolePermissions = {
  label: string
  description: string
  canManageProducts: boolean
  canDeleteProducts: boolean
  canManageOrders: boolean
  canManageCustomers: boolean
  canManageSubscriptions: boolean
  canManageSecurity: boolean
  canManageTeam: boolean
  canExportBackups: boolean
}

export const ROLE_MATRIX: Record<AdminRole, RolePermissions> = {
  super_admin: {
    label: 'Super Admin',
    description: 'Full access across catalog, orders, subscriptions, backups, and team roles.',
    canManageProducts: true,
    canDeleteProducts: true,
    canManageOrders: true,
    canManageCustomers: true,
    canManageSubscriptions: true,
    canManageSecurity: true,
    canManageTeam: true,
    canExportBackups: true,
  },
  operations: {
    label: 'Operations',
    description: 'Manage products, stock availability, order fulfillment, and deliveries.',
    canManageProducts: true,
    canDeleteProducts: false,
    canManageOrders: true,
    canManageCustomers: true,
    canManageSubscriptions: true,
    canManageSecurity: false,
    canManageTeam: false,
    canExportBackups: true,
  },
  support: {
    label: 'Customer Support',
    description: 'Review customer orders, update fulfillment status, and assist subscribers.',
    canManageProducts: false,
    canDeleteProducts: false,
    canManageOrders: true,
    canManageCustomers: true,
    canManageSubscriptions: true,
    canManageSecurity: false,
    canManageTeam: false,
    canExportBackups: false,
  },
  analyst: {
    label: 'Analyst',
    description: 'Read-only access to revenue analytics, orders, customers, and subscriptions.',
    canManageProducts: false,
    canDeleteProducts: false,
    canManageOrders: false,
    canManageCustomers: false,
    canManageSubscriptions: false,
    canManageSecurity: false,
    canManageTeam: false,
    canExportBackups: false,
  },
}

export type AdminAccessResolution =
  | {
      authorized: true
      role: AdminRole
      fullName: string
      mfaEnforced: boolean
      fromDirectory: boolean
    }
  | {
      authorized: false
      reason: string
    }

export async function resolveAdminAccess(email: string): Promise<AdminAccessResolution> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail) {
    return { authorized: false, reason: 'No authenticated email was found on this session.' }
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('admin_users')
        .select('id, email, full_name, role, is_active, mfa_enforced')
        .ilike('email', cleanEmail)
        .maybeSingle()

      if (!error) {
        if (data) {
          const row = data as Partial<DbAdminUser>
          if (row.is_active === false) {
            return {
              authorized: false,
              reason: 'This administrator account has been deactivated by a Super Admin.',
            }
          }
          return {
            authorized: true,
            role: normalizeAdminRole(row.role),
            fullName: row.full_name?.trim() || cleanEmail,
            mfaEnforced: Boolean(row.mfa_enforced),
            fromDirectory: true,
          }
        }
        // Table exists, user is not listed. Allow owner bootstrap email only.
        if (cleanEmail === BOOTSTRAP_OWNER_EMAIL) {
          return {
            authorized: true,
            role: 'super_admin',
            fullName: 'Founder & Admin',
            mfaEnforced: false,
            fromDirectory: false,
          }
        }
        return {
          authorized: false,
          reason: `Access denied. "${cleanEmail}" is not registered in the authorized administrators directory.`,
        }
      }
    } catch {
      // Fall through to bootstrap check when admin_users table has not been provisioned yet.
    }
  }

  if (cleanEmail === BOOTSTRAP_OWNER_EMAIL) {
    return {
      authorized: true,
      role: 'super_admin',
      fullName: 'Store Owner',
      mfaEnforced: false,
      fromDirectory: false,
    }
  }

  return {
    authorized: false,
    reason: `Access denied. Only authorized ChuChu Softies administrators may access this console.`,
  }
}

/* ============================================================================
   Login Rate Limiting & Temporary Lockout
   ============================================================================ */

const ATTEMPT_KEY = 'chuchusofties.admin.attempts.v1'

type AttemptRecord = {
  count: number
  lockedUntil: number
  lastAttempt: number
}

function readAttemptMap(): Record<string, AttemptRecord> {
  try {
    const raw = window.localStorage.getItem(ATTEMPT_KEY)
    return raw ? (JSON.parse(raw) as Record<string, AttemptRecord>) : {}
  } catch {
    return {}
  }
}

function writeAttemptMap(map: Record<string, AttemptRecord>) {
  try {
    window.localStorage.setItem(ATTEMPT_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage unavailability
  }
}

export function getLoginLockStatus(email: string): {
  locked: boolean
  remainingMs: number
  failedCount: number
} {
  const key = email.trim().toLowerCase() || '_default'
  const map = readAttemptMap()
  const rec = map[key]
  if (!rec) return { locked: false, remainingMs: 0, failedCount: 0 }
  const now = Date.now()
  if (rec.lockedUntil > now) {
    return { locked: true, remainingMs: rec.lockedUntil - now, failedCount: rec.count }
  }
  if (rec.lockedUntil > 0 && rec.lockedUntil <= now) {
    delete map[key]
    writeAttemptMap(map)
    return { locked: false, remainingMs: 0, failedCount: 0 }
  }
  return { locked: false, remainingMs: 0, failedCount: rec.count }
}

export function recordFailedLoginAttempt(email: string): {
  locked: boolean
  remainingAttempts: number
  lockedUntil: number
} {
  const key = email.trim().toLowerCase() || '_default'
  const map = readAttemptMap()
  const prev = map[key]
  const now = Date.now()
  const nextCount = prev && now - prev.lastAttempt < LOCKOUT_MS ? prev.count + 1 : 1
  const locked = nextCount >= MAX_LOGIN_ATTEMPTS
  const lockedUntil = locked ? now + LOCKOUT_MS : 0
  map[key] = { count: nextCount, lockedUntil, lastAttempt: now }
  writeAttemptMap(map)
  return {
    locked,
    remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount),
    lockedUntil,
  }
}

export function clearFailedLoginAttempts(email: string) {
  const key = email.trim().toLowerCase() || '_default'
  const map = readAttemptMap()
  if (map[key]) {
    delete map[key]
    writeAttemptMap(map)
  }
}

/* ============================================================================
   Supabase Multi-Factor Authentication (TOTP)
   ============================================================================ */

export type MfaFactorSummary = {
  id: string
  friendlyName: string
  status: 'verified' | 'unverified'
  createdAt: string
}

export type MfaState = {
  currentLevel: 'aal1' | 'aal2' | null
  nextLevel: 'aal1' | 'aal2' | null
  needsVerification: boolean
  verifiedFactors: MfaFactorSummary[]
  allFactors: MfaFactorSummary[]
}

export async function getMfaState(): Promise<MfaState> {
  if (!supabase) {
    return {
      currentLevel: null,
      nextLevel: null,
      needsVerification: false,
      verifiedFactors: [],
      allFactors: [],
    }
  }

  try {
    const [aalRes, factorsRes] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ])

    const totpList = (factorsRes.data?.totp || []).map((f) => ({
      id: f.id,
      friendlyName: f.friendly_name || 'Authenticator App',
      status: (f.status === 'verified' ? 'verified' : 'unverified') as 'verified' | 'unverified',
      createdAt: f.created_at || '',
    }))
    const verifiedFactors = totpList.filter((f) => f.status === 'verified')
    const currentLevel = (aalRes.data?.currentLevel ?? null) as 'aal1' | 'aal2' | null
    const nextLevel = (aalRes.data?.nextLevel ?? null) as 'aal1' | 'aal2' | null

    return {
      currentLevel,
      nextLevel,
      needsVerification: verifiedFactors.length > 0 && currentLevel !== 'aal2',
      verifiedFactors,
      allFactors: totpList,
    }
  } catch {
    return {
      currentLevel: null,
      nextLevel: null,
      needsVerification: false,
      verifiedFactors: [],
      allFactors: [],
    }
  }
}

export async function enrollTotpFactor(friendlyName = 'ChuChu Softies Admin'): Promise<{
  factorId?: string
  qrCode?: string
  secret?: string
  error?: string
}> {
  if (!supabase) return { error: 'Supabase not configured.' }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName,
  })
  if (error || !data) {
    return { error: error?.message || 'Unable to start MFA enrollment.' }
  }
  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
  }
}

export async function challengeAndVerifyTotp(
  factorId: string,
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' }
  const cleanCode = code.replace(/\s+/g, '')
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Enter the 6-digit code from your authenticator app.' }
  }

  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
    factorId,
  })
  if (challengeError || !challengeData) {
    return { ok: false, error: challengeError?.message || 'Could not create MFA challenge.' }
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code: cleanCode,
  })
  if (verifyError) {
    return { ok: false, error: verifyError.message }
  }
  return { ok: true }
}

export async function unenrollTotpFactor(factorId: string): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' }
  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

/* ============================================================================
   Audit Logs & Security Event Feed (Supabase + Session Resilience)
   ============================================================================ */

const SESSION_AUDIT_KEY = 'chuchusofties.admin.audit.session.v1'
const SESSION_SEC_KEY = 'chuchusofties.admin.security.session.v1'

export function getSessionAuditLogs(): DbAuditLog[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_AUDIT_KEY)
    return raw ? (JSON.parse(raw) as DbAuditLog[]) : []
  } catch {
    return []
  }
}

export function getSessionSecurityEvents(): DbSecurityEvent[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_SEC_KEY)
    return raw ? (JSON.parse(raw) as DbSecurityEvent[]) : []
  } catch {
    return []
  }
}

export async function recordAuditLog(entry: {
  actorEmail: string
  actorRole: string
  action: string
  targetType: string
  targetId: string
  details?: Record<string, unknown>
  severity?: AuditSeverity
}) {
  const row: DbAuditLog = {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor_email: entry.actorEmail,
    actor_role: entry.actorRole,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId,
    details: entry.details || {},
    severity: entry.severity || 'info',
    created_at: new Date().toISOString(),
    source: 'session',
  }

  try {
    const existing = getSessionAuditLogs()
    window.sessionStorage.setItem(SESSION_AUDIT_KEY, JSON.stringify([row, ...existing].slice(0, 100)))
  } catch {
    // ignore storage errors
  }

  if (supabase) {
    try {
      await supabase.from('audit_logs').insert({
        actor_email: row.actor_email,
        actor_role: row.actor_role,
        action: row.action,
        target_type: row.target_type,
        target_id: row.target_id,
        details: row.details,
        severity: row.severity,
      })
    } catch {
      // Table may not be provisioned yet; session buffer retains the event
    }
  }
}

export async function recordSecurityEvent(entry: {
  email: string
  eventType: SecurityEventType
  detail: string
}) {
  const row: DbSecurityEvent = {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email: entry.email.trim().toLowerCase() || 'unknown',
    event_type: entry.eventType,
    detail: entry.detail,
    created_at: new Date().toISOString(),
    source: 'session',
  }

  try {
    const existing = getSessionSecurityEvents()
    window.sessionStorage.setItem(SESSION_SEC_KEY, JSON.stringify([row, ...existing].slice(0, 100)))
  } catch {
    // ignore
  }

  if (supabase) {
    try {
      await supabase.from('security_events').insert({
        email: row.email,
        event_type: row.event_type,
        detail: row.detail,
      })
    } catch {
      // Table may not be provisioned yet; session buffer retains the event
    }
  }
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ')
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${neutralized.replaceAll('"', '""')}"`
}
