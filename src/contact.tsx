import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { contactInfo, socialLinks } from './collection'
import { supabase, type ContactTopic, type DbContactMessageInsert } from './supabase'
import { BrandLogo, Icon } from './ui'

const topics: Array<{ value: ContactTopic; label: string }> = [
  { value: 'order', label: 'Order & delivery' },
  { value: 'partnership', label: 'NGO / CSR partnership' },
  { value: 'creator', label: 'Creator & influencer gift pack' },
  { value: 'general', label: 'General inquiry' },
]

const COOLDOWN_MS = 45 * 1000
const COOLDOWN_KEY = 'chuchusofties.contact.lastSent.v1'

type FieldErrors = {
  name?: string
  email?: string
  phone?: string
  message?: string
  challenge?: string
}

type ChallengePair = { a: number; b: number }

function createChallenge(): ChallengePair {
  return {
    a: 2 + Math.floor(Math.random() * 7),
    b: 1 + Math.floor(Math.random() * 8),
  }
}

function generateMessageRef(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5)
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5)
  return `MSG-${stamp}${rand}`
}

export function ContactPage() {
  const [params] = useSearchParams()
  const initialTopic: ContactTopic = topics.some((t) => t.value === params.get('topic'))
    ? (params.get('topic') as ContactTopic)
    : 'order'

  const loadedAtRef = useRef(Date.now())
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)
  const challengeRef = useRef<HTMLInputElement>(null)

  const [topic, setTopic] = useState<ContactTopic>(initialTopic)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('') // Honeypot trap for bots
  const [challenge, setChallenge] = useState<ChallengePair>(createChallenge)
  const [challengeAnswer, setChallengeAnswer] = useState('')

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deliveryResult, setDeliveryResult] = useState<{
    reference: string
    targetEmail: string
    savedToInbox: boolean
    emailed: boolean
  } | null>(null)
  const [copied, setCopied] = useState(false)

  const targetEmail = topic === 'creator' ? contactInfo.socialsEmail : contactInfo.email
  const ccEmail = topic === 'creator' ? contactInfo.socialsCcEmail : undefined
  const topicLabel = topics.find((t) => t.value === topic)?.label || 'General inquiry'

  const mailtoHref = `mailto:${targetEmail}?${ccEmail ? `cc=${encodeURIComponent(ccEmail)}&` : ''}subject=${encodeURIComponent(
    `ChuChu Softies — ${topicLabel}`,
  )}&body=${encodeURIComponent(
    [
      'Hello ChuChu Softies,',
      '',
      message.trim() || 'I would like to get in touch regarding ChuChu Softies.',
      '',
      name.trim() ? `Name: ${name.trim()}` : '',
      email.trim() ? `Email: ${email.trim()}` : '',
      phone.trim() ? `Phone: ${phone.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )}`

  function validateForm(): FieldErrors {
    const errors: FieldErrors = {}
    const cleanName = name.trim()
    const cleanEmail = email.trim()
    const cleanPhone = phone.trim()
    const cleanMsg = message.trim()

    if (cleanName.length < 2 || cleanName.length > 120) {
      errors.name = 'Enter your full name (2–120 characters).'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || cleanEmail.length > 160) {
      errors.email = 'Enter a valid email address so we can reply to you.'
    }
    if (cleanPhone && !/^[+\d\s()-]{7,20}$/.test(cleanPhone)) {
      errors.phone = 'Enter a valid phone or WhatsApp number (7–20 digits).'
    }
    if (cleanMsg.length < 10 || cleanMsg.length > 3000) {
      errors.message = 'Please write at least 10 characters (max 3000).'
    }
    const parsedAns = Number.parseInt(challengeAnswer.trim(), 10)
    if (parsedAns !== challenge.a + challenge.b) {
      errors.challenge = `Please answer ${challenge.a} + ${challenge.b} correctly.`
    }
    return errors
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitError('')
    setDeliveryResult(null)

    // 1. Silent honeypot rejection if automated bot fills hidden field
    if (website.trim().length > 0) {
      setSubmitError('Automated submission blocked. Please clear autofill extensions and retry.')
      return
    }

    // 2. Minimum human dwell-time guard
    const dwellMs = Date.now() - loadedAtRef.current
    if (dwellMs < 2000) {
      setSubmitError('Please take a moment to review your details before sending.')
      return
    }

    // 3. Field validation
    const errors = validateForm()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      if (errors.name) nameRef.current?.focus()
      else if (errors.email) emailRef.current?.focus()
      else if (errors.phone) phoneRef.current?.focus()
      else if (errors.message) messageRef.current?.focus()
      else if (errors.challenge) challengeRef.current?.focus()
      return
    }

    // 4. Cooldown check against rapid duplicate/spam submissions
    try {
      const lastSent = Number(window.sessionStorage.getItem(COOLDOWN_KEY) || 0)
      const waitMs = COOLDOWN_MS - (Date.now() - lastSent)
      if (waitMs > 0) {
        const secs = Math.ceil(waitMs / 1000)
        setSubmitError(
          `Your previous message was just sent. Please wait ${secs}s before sending another.`,
        )
        return
      }
    } catch {
      // Ignore storage access errors in private browsing
    }

    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    const cleanPhone = phone.trim()
    const cleanMessage = message.trim()
    const referenceCode = generateMessageRef()

    setSubmitting(true)
    try {
      const apiPromise = fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          message: cleanMessage,
          website,
          dwellMs,
          referenceCode,
        }),
      }).then(async (res) => {
        let data: { ok?: boolean; emailDelivered?: boolean; error?: string } = {}
        try {
          data = (await res.json()) as typeof data
        } catch {
          // Non-JSON response in static preview dev mode (e.g. 404/HTML)
        }
        if (res.status === 400 || res.status === 429) {
          throw new Error(data.error || 'Submission rejected by spam protection.')
        }
        return {
          reachable: res.ok,
          emailDelivered: Boolean(res.ok && data.emailDelivered),
          error: !res.ok && res.status >= 500 ? data.error : undefined,
        }
      })

      const dbPromise = (async () => {
        if (!supabase) return { saved: false, error: 'Database client not configured.' }
        const row: DbContactMessageInsert = {
          reference_code: referenceCode,
          topic,
          target_email: targetEmail,
          sender_name: cleanName,
          sender_email: cleanEmail,
          sender_phone: cleanPhone,
          message: cleanMessage,
          status: 'new',
        }
        const { error } = await supabase.from('contact_messages').insert(row)
        if (error) return { saved: false, error: error.message }
        return { saved: true }
      })()

      const [apiOutcome, dbOutcome] = await Promise.allSettled([apiPromise, dbPromise])

      // Propagate explicit spam / rate-limit errors from server API immediately
      if (apiOutcome.status === 'rejected') {
        throw apiOutcome.reason
      }

      const emailDelivered =
        apiOutcome.status === 'fulfilled' && apiOutcome.value.emailDelivered
      const savedToInbox =
        dbOutcome.status === 'fulfilled' && dbOutcome.value.saved

      if (!emailDelivered && !savedToInbox) {
        const reason =
          (dbOutcome.status === 'fulfilled' && dbOutcome.value.error) ||
          (apiOutcome.status === 'fulfilled' && apiOutcome.value.error) ||
          'Message delivery service is temporarily unavailable.'
        throw new Error(reason)
      }

      try {
        window.sessionStorage.setItem(COOLDOWN_KEY, String(Date.now()))
      } catch {
        // Ignore storage errors
      }

      setDeliveryResult({
        reference: referenceCode,
        targetEmail,
        savedToInbox,
        emailed: emailDelivered,
      })
      setName('')
      setEmail('')
      setPhone('')
      setMessage('')
      setChallenge(createChallenge())
      setChallengeAnswer('')
      setFieldErrors({})
      loadedAtRef.current = Date.now()
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message} You can also reach us instantly on WhatsApp (${contactInfo.phone}) or open your email app below.`
          : 'Could not send your message right now. Please try WhatsApp or email directly.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function copyEmail(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2400)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="contact-page">
      <div className="contact-hero">
        <h1>Contact us</h1>
        <p>
          Questions about an order, delivery across Nigeria and Ghana, NGO partnerships, or creator
          collaborations? Send a message directly to the ChuChu Softies team.
        </p>
      </div>

      <div className="contact-layout">
        <form className="contact-form" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
          <h2>Send a message</h2>
          <p className="muted">
            Messages route to{' '}
            <a
              className="underline"
              href={`mailto:${targetEmail}${ccEmail ? `?cc=${encodeURIComponent(ccEmail)}` : ''}`}
            >
              {targetEmail}
            </a>
            {ccEmail ? ` (CC: ${ccEmail})` : ''} and our support desk. {contactInfo.responseWindow}.
          </p>

          {/* Invisible honeypot field against automated bots */}
          <div className="contact-honeypot" aria-hidden="true">
            <label htmlFor="contact-website">Leave this blank</label>
            <input
              id="contact-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <label>
            Inquiry type
            <select
              value={topic}
              disabled={submitting}
              onChange={(e) => setTopic(e.target.value as ContactTopic)}
            >
              {topics.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <div className="contact-row-2">
            <label>
              Your name <span className="contact-req">*</span>
              <input
                ref={nameRef}
                type="text"
                autoComplete="name"
                placeholder="Full name"
                value={name}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'err-name' : undefined}
                className={fieldErrors.name ? 'is-invalid' : undefined}
                onChange={(e) => {
                  setName(e.target.value)
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }))
                }}
                required
              />
              {fieldErrors.name && (
                <span id="err-name" className="contact-field-error" role="alert">
                  {fieldErrors.name}
                </span>
              )}
            </label>

            <label>
              Email address <span className="contact-req">*</span>
              <input
                ref={emailRef}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'err-email' : undefined}
                className={fieldErrors.email ? 'is-invalid' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }))
                }}
                required
              />
              {fieldErrors.email && (
                <span id="err-email" className="contact-field-error" role="alert">
                  {fieldErrors.email}
                </span>
              )}
            </label>
          </div>

          <label>
            Phone or WhatsApp (optional)
            <input
              ref={phoneRef}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+234 912 986 1697"
              value={phone}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? 'err-phone' : undefined}
              className={fieldErrors.phone ? 'is-invalid' : undefined}
              onChange={(e) => {
                setPhone(e.target.value)
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }))
              }}
            />
            {fieldErrors.phone && (
              <span id="err-phone" className="contact-field-error" role="alert">
                {fieldErrors.phone}
              </span>
            )}
          </label>

          <label>
            <span className="contact-label-row">
              <span>
                Message <span className="contact-req">*</span>
              </span>
              <span className="contact-char-count tabular">{message.trim().length} / 3000</span>
            </span>
            <textarea
              ref={messageRef}
              rows={5}
              maxLength={3000}
              placeholder="Tell us how we can help—product questions, bulk outreach packs, or delivery details."
              value={message}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={fieldErrors.message ? 'err-message' : undefined}
              className={fieldErrors.message ? 'is-invalid' : undefined}
              onChange={(e) => {
                setMessage(e.target.value)
                if (fieldErrors.message) setFieldErrors((p) => ({ ...p, message: undefined }))
              }}
              required
            />
            {fieldErrors.message && (
              <span id="err-message" className="contact-field-error" role="alert">
                {fieldErrors.message}
              </span>
            )}
          </label>

          <div className="contact-spam-check">
            <label>
              Quick spam check: What is {challenge.a} + {challenge.b}?{' '}
              <span className="contact-req">*</span>
              <input
                ref={challengeRef}
                type="text"
                inputMode="numeric"
                maxLength={3}
                placeholder="Answer"
                value={challengeAnswer}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.challenge)}
                aria-describedby={fieldErrors.challenge ? 'err-challenge' : undefined}
                className={fieldErrors.challenge ? 'is-invalid' : undefined}
                onChange={(e) => {
                  setChallengeAnswer(e.target.value.replace(/[^\d]/g, ''))
                  if (fieldErrors.challenge) setFieldErrors((p) => ({ ...p, challenge: undefined }))
                }}
                required
              />
              {fieldErrors.challenge && (
                <span id="err-challenge" className="contact-field-error" role="alert">
                  {fieldErrors.challenge}
                </span>
              )}
            </label>
          </div>

          {submitError && (
            <div className="contact-error-box" role="alert">
              <p className="contact-error">{submitError}</p>
              <div className="confirm-actions">
                <a
                  className="underline"
                  href={`${contactInfo.whatsappHref}?text=${encodeURIComponent(
                    `Hello ChuChu Softies (${topicLabel}),\n\n${message.trim() || ''}\n\nName: ${name}\nEmail: ${email}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="inline-brand-link">
                    <BrandLogo id="whatsapp" size={16} />
                    <span>Send via WhatsApp instead</span>
                  </span>
                </a>
                <a className="underline" href={mailtoHref}>
                  Open email app
                </a>
              </div>
            </div>
          )}

          <button type="submit" className="solid row contact-submit-btn" disabled={submitting}>
            {submitting ? (
              <>
                <span>Sending message…</span>
                <Loader2 size={18} className="contact-spin" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>Send message to ChuChu Softies</span>
                <Icon name="upRight" />
              </>
            )}
          </button>

          {deliveryResult && (
            <div className="contact-confirm" role="status" aria-live="polite">
              <div className="contact-confirm-head">
                <CheckCircle2 size={20} className="contact-ok-icon" aria-hidden="true" />
                <strong>Message received ({deliveryResult.reference})</strong>
              </div>
              <p>
                Thank you! Your inquiry has been{' '}
                {deliveryResult.emailed && deliveryResult.savedToInbox
                  ? `emailed to ${deliveryResult.targetEmail} and logged in our support inbox`
                  : deliveryResult.emailed
                    ? `delivered directly to ${deliveryResult.targetEmail}`
                    : `saved securely in our support inbox for ${deliveryResult.targetEmail}`}
                . {contactInfo.responseWindow}.
              </p>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="underline"
                  onClick={() => setDeliveryResult(null)}
                >
                  Send another message
                </button>
                <button
                  type="button"
                  className="underline"
                  onClick={() => copyEmail(deliveryResult.targetEmail)}
                >
                  {copied ? 'Email copied' : `Copy ${deliveryResult.targetEmail}`}
                </button>
              </div>
            </div>
          )}
        </form>

        <aside className="contact-details" aria-label="Direct contact information">
          <div className="detail-block">
            <h3>Orders &amp; general support</h3>
            <p>
              <a className="underline" href={`mailto:${contactInfo.email}`}>
                {contactInfo.email}
              </a>
            </p>
            <p>
              Phone &amp; WhatsApp:{' '}
              <a className="underline" href={contactInfo.phoneHref}>
                {contactInfo.phone}
              </a>
            </p>
            <p className="muted">
              <a
                className="underline inline-brand-link"
                href={contactInfo.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrandLogo id="whatsapp" size={16} />
                <span>Chat on WhatsApp</span>
              </a>
            </p>
          </div>

          <div className="detail-block">
            <h3>Abuja office</h3>
            <p>{contactInfo.address}</p>
            <p className="muted">Serving customers and communities across Nigeria and Ghana</p>
          </div>

          <div className="detail-block">
            <h3>Business hours</h3>
            <p>{contactInfo.hours}</p>
            <p className="muted">{contactInfo.responseWindow}</p>
          </div>

          <div className="detail-block">
            <h3>Creators &amp; collaborations</h3>
            <p>
              <a
                className="underline"
                href={`mailto:${contactInfo.socialsEmail}?cc=${encodeURIComponent(contactInfo.socialsCcEmail)}`}
              >
                {contactInfo.socialsEmail}
              </a>
              <br />
              <span className="muted">Copy (CC): {contactInfo.socialsCcEmail}</span>
            </p>
            <p className="muted">
              Micro-influencers (500+ followers on Instagram, TikTok, or Facebook) are welcome to
              request gift packs and product samples.
            </p>
            <div className="creator-platforms-row" aria-label="Creator platforms">
              <span>
                <BrandLogo id="instagram" size={15} /> Instagram
              </span>
              <span>
                <BrandLogo id="tiktok" size={15} /> TikTok
              </span>
              <span>
                <BrandLogo id="facebook" size={15} /> Facebook
              </span>
            </div>
          </div>

          <div className="detail-block">
            <h3>Follow ChuChu Softies</h3>
            <div className="social-links-grid">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  className="social-link-item"
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <BrandLogo id={social.id} size={22} />
                  <span className="social-link-copy">
                    <span>{social.name}</span>
                    <span className="muted">{social.handle}</span>
                  </span>
                </a>
              ))}
            </div>
            <Link className="arrow" to="/impact">
              Explore Period Bank Canada partnerships <Icon name="upRight" />
            </Link>
          </div>
        </aside>
      </div>
    </section>
  )
}
