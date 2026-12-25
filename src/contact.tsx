import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { contactInfo, socialLinks } from './collection'
import { Icon } from './ui'

const topics = [
  { value: 'order', label: 'Order & delivery' },
  { value: 'partnership', label: 'NGO / CSR partnership' },
  { value: 'creator', label: 'Creator & influencer gift pack' },
  { value: 'general', label: 'General inquiry' },
] as const

export function ContactPage() {
  const [params] = useSearchParams()
  const initialTopic = topics.some((t) => t.value === params.get('topic'))
    ? (params.get('topic') as (typeof topics)[number]['value'])
    : 'order'

  const [topic, setTopic] = useState(initialTopic)
  const [name, setName] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [prepared, setPrepared] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const targetEmail = topic === 'creator' ? contactInfo.socialsEmail : contactInfo.email
  const topicLabel = topics.find((t) => t.value === topic)?.label || 'General inquiry'

  const mailtoHref = `mailto:${targetEmail}?subject=${encodeURIComponent(
    `ChuChu Softies — ${topicLabel}`,
  )}&body=${encodeURIComponent(
    [
      'Hello ChuChu Softies,',
      '',
      message.trim() || 'I would like to get in touch regarding ChuChu Softies.',
      '',
      name.trim() ? `Name: ${name.trim()}` : '',
      replyTo.trim() ? `Reply to: ${replyTo.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )}`

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !replyTo.trim() || !message.trim()) {
      setError('Please enter your name, email or phone number, and a short message.')
      return
    }
    setError('')
    setPrepared(mailtoHref)
    window.location.href = mailtoHref
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email)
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
          collaborations? Reach the ChuChu Softies team directly.
        </p>
      </div>

      <div className="contact-layout">
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          <h2>Send a message</h2>
          <p className="muted">
            Messages route directly to{' '}
            <a className="underline" href={`mailto:${targetEmail}`}>
              {targetEmail}
            </a>
            . {contactInfo.responseWindow}.
          </p>

          <label>
            Inquiry type
            <select value={topic} onChange={(e) => setTopic(e.target.value as typeof topic)}>
              {topics.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <div className="contact-row-2">
            <label>
              Your name
              <input
                type="text"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label>
              Email or phone
              <input
                type="text"
                placeholder="you@example.com or +234 ..."
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                required
              />
            </label>
          </div>

          <label>
            Message
            <textarea
              rows={5}
              placeholder="Tell us how we can help—product questions, bulk outreach packs, or delivery details."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </label>

          {error && (
            <p className="contact-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="solid row">
            Send message to ChuChu Softies <Icon name="upRight" />
          </button>

          {prepared && (
            <div className="contact-confirm" role="status">
              <p>
                Your message is ready to send to <strong>{targetEmail}</strong>. If your email app
                did not open automatically, click below or copy our email address.
              </p>
              <div className="confirm-actions">
                <a className="underline" href={prepared}>
                  Open email draft
                </a>
                <button type="button" className="underline" onClick={() => copyEmail(targetEmail)}>
                  {copied ? 'Email copied' : 'Copy email address'}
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
                className="underline"
                href={contactInfo.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Chat on WhatsApp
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
              <a className="underline" href={`mailto:${contactInfo.socialsEmail}`}>
                {contactInfo.socialsEmail}
              </a>
            </p>
            <p className="muted">
              Micro-influencers (500+ followers on Instagram, TikTok, or Facebook) are welcome to
              request gift packs and product samples.
            </p>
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
                  <span>{social.name}</span>
                  <span className="muted">{social.handle}</span>
                </a>
              ))}
            </div>
            <Link className="arrow" to="/impact">
              Explore Period Bank partnerships <Icon name="upRight" />
            </Link>
          </div>
        </aside>
      </div>
    </section>
  )
}
