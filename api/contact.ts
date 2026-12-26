import type { IncomingMessage, ServerResponse } from 'node:http'

type VercelLikeReq = IncomingMessage & {
  body?: unknown
  headers: Record<string, string | string[] | undefined>
}

type VercelLikeRes = ServerResponse & {
  status: (code: number) => VercelLikeRes
  json: (payload: unknown) => void
}

type ContactPayload = {
  topic?: unknown
  name?: unknown
  email?: unknown
  phone?: unknown
  message?: unknown
  website?: unknown
  dwellMs?: unknown
  referenceCode?: unknown
}

const TOPIC_RECIPIENT: Record<string, { label: string; email: string; cc?: string }> = {
  order: { label: 'Order & delivery', email: 'info@chuchusofties.com' },
  partnership: { label: 'NGO / CSR partnership', email: 'info@chuchusofties.com' },
  creator: {
    label: 'Creator & influencer gift pack',
    email: 'hello@chuchusofties.com',
    cc: 'info@chuchusofties.com',
  },
  general: { label: 'General inquiry', email: 'info@chuchusofties.com' },
}

const RATE_WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 5
const ipHits = new Map<string, number[]>()

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function getClientIp(req: VercelLikeReq): string {
  const fwd = req.headers['x-forwarded-for']
  const raw = Array.isArray(fwd) ? fwd[0] : fwd || req.socket?.remoteAddress || 'unknown'
  return raw.split(',')[0]?.trim() || 'unknown'
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  const recent = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS)
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0] || now
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)),
    }
  }
  recent.push(now)
  ipHits.set(ip, recent)
  return { allowed: true, retryAfterSec: 0 }
}

async function readJsonBody(req: VercelLikeReq): Promise<ContactPayload> {
  if (req.body && typeof req.body === 'object') {
    return req.body as ContactPayload
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as ContactPayload
  }
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    if (Buffer.concat(chunks).length > 32768) {
      throw new Error('Request payload is too large.')
    }
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? (JSON.parse(text) as ContactPayload) : {}
}

export function validateContactSubmission(body: ContactPayload):
  | {
      ok: true
      data: {
        topic: 'order' | 'partnership' | 'creator' | 'general'
        topicLabel: string
        targetEmail: string
        ccEmail?: string
        name: string
        email: string
        phone: string
        message: string
        referenceCode: string
      }
    }
  | { ok: false; status: number; error: string } {
  const honeypot = typeof body.website === 'string' ? body.website.trim() : ''
  if (honeypot.length > 0) {
    return { ok: false, status: 400, error: 'Automated submission blocked.' }
  }

  const dwellMs = Number(body.dwellMs ?? 0)
  if (!Number.isFinite(dwellMs) || dwellMs < 2000) {
    return {
      ok: false,
      status: 400,
      error: 'Please take a moment to review your message before sending.',
    }
  }

  const rawTopic = typeof body.topic === 'string' ? body.topic.trim() : 'general'
  const topicCfg = TOPIC_RECIPIENT[rawTopic]
  if (!topicCfg) {
    return { ok: false, status: 400, error: 'Select a valid inquiry type.' }
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 120) {
    return { ok: false, status: 400, error: 'Please enter your name (2–120 characters).' }
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' }
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  if (phone && !/^[+\d\s()-]{7,20}$/.test(phone)) {
    return { ok: false, status: 400, error: 'Please enter a valid phone or WhatsApp number.' }
  }

  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (message.length < 10 || message.length > 3000) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a message between 10 and 3000 characters.',
    }
  }

  const refRaw = typeof body.referenceCode === 'string' ? body.referenceCode.trim() : ''
  const referenceCode = /^MSG-[A-Z0-9-]{4,24}$/.test(refRaw)
    ? refRaw
    : `MSG-${Date.now().toString(36).toUpperCase()}`

  return {
    ok: true,
    data: {
      topic: rawTopic as 'order' | 'partnership' | 'creator' | 'general',
      topicLabel: topicCfg.label,
      targetEmail: topicCfg.email,
      ccEmail: topicCfg.cc,
      name,
      email,
      phone,
      message,
      referenceCode,
    },
  }
}

function sendJson(res: VercelLikeRes, statusCode: number, payload: unknown) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload)
    return
  }
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

export default async function handler(req: VercelLikeReq, res: VercelLikeRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' })
    return
  }

  const ip = getClientIp(req)
  const limit = checkRateLimit(ip)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    sendJson(res, 429, {
      ok: false,
      error: `Too many messages sent recently. Please wait ${limit.retryAfterSec}s before trying again.`,
    })
    return
  }

  let body: ContactPayload
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' })
    return
  }

  const validated = validateContactSubmission(body)
  if (!validated.ok) {
    sendJson(res, validated.status, { ok: false, error: validated.error })
    return
  }

  const { targetEmail, ccEmail, topicLabel, name, email, phone, message, referenceCode } =
    validated.data
  const resendKey = process.env.RESEND_API_KEY?.trim()
  const fromEmail =
    process.env.CONTACT_FROM_EMAIL?.trim() || 'ChuChu Softies <onboarding@resend.dev>'

  if (!resendKey) {
    sendJson(res, 200, {
      ok: true,
      emailDelivered: false,
      targetEmail,
      referenceCode,
    })
    return
  }

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [targetEmail],
        ...(ccEmail ? { cc: [ccEmail] } : {}),
        reply_to: email,
        subject: `[${referenceCode}] ${topicLabel} — ${name}`,
        text: [
          `Reference: ${referenceCode}`,
          `Inquiry Type: ${topicLabel}`,
          `Name: ${name}`,
          `Email: ${email}`,
          phone ? `Phone / WhatsApp: ${phone}` : '',
          '',
          'Message:',
          message,
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1e0d15; line-height: 1.55;">
            <h2 style="margin: 0 0 12px; color: #d61a69;">New ChuChu Softies Message (${escapeHtml(referenceCode)})</h2>
            <p style="margin: 0 0 6px;"><strong>Inquiry type:</strong> ${escapeHtml(topicLabel)}</p>
            <p style="margin: 0 0 6px;"><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
            ${phone ? `<p style="margin: 0 0 12px;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(phone)}</p>` : ''}
            <hr style="border: 0; border-top: 1px solid #eed4e0; margin: 14px 0;" />
            <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(message)}</p>
          </div>
        `,
      }),
    })

    if (!emailRes.ok) {
      const errText = await emailRes.text()
      sendJson(res, 502, {
        ok: false,
        emailDelivered: false,
        error: `Email delivery provider returned an error (${emailRes.status}): ${errText.slice(0, 140)}`,
      })
      return
    }

    sendJson(res, 200, {
      ok: true,
      emailDelivered: true,
      targetEmail,
      referenceCode,
    })
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      emailDelivered: false,
      error: err instanceof Error ? err.message : 'Unable to reach email service.',
    })
  }
}
