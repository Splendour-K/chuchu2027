import { Link } from 'react-router-dom'
import { contactInfo, socialLinks } from './collection'
import { getMarketPricing, useRegion } from './region'
import { useCatalog } from './catalog'
import { BrandLogo, Icon } from './ui'

const deliveryOptions = [
  {
    title: 'Abuja & Gwarinpa',
    copy: 'Dispatched from our office at 3rd Avenue, Gwarinpa, Opposite Tastia Restaurant (Tipper Garage Market), FCT, Abuja. Local rider delivery and pickup availability are confirmed as soon as you message your order on WhatsApp.',
  },
  {
    title: 'Interstate Nigeria',
    copy: 'We coordinate reliable dispatch to states across Nigeria. Share your city and state at checkout and our team will confirm the delivery fee and estimated arrival before you pay.',
  },
  {
    title: 'Ghana orders',
    copy: 'Serving customers and Period Bank Canada outreach communities in Ghana too. Reach us on WhatsApp or email for local availability, shipping quotes, and GHS payment guidance.',
  },
  {
    title: 'Discreet packaging',
    copy: 'Every order is packed securely and neatly to keep your period care products clean, sealed, and private from dispatch to doorstep.',
  },
] as const

export function DeliveryPage() {
  return (
    <section className="trust-page">
      <div className="trust-hero">
        <h1>Shipping &amp; delivery</h1>
        <p>
          Clear, personal order confirmation from our Abuja team—so you know exact delivery fees,
          availability, and timing before making payment.
        </p>
      </div>

      <div className="trust-grid">
        {deliveryOptions.map((item) => (
          <article key={item.title} className="trust-card">
            <h2>{item.title}</h2>
            <p>{item.copy}</p>
          </article>
        ))}
      </div>

      <div className="trust-callout">
        <div>
          <h2>How ordering &amp; payment work</h2>
          <p>
            Add items to your bag and tap <strong>Order on WhatsApp</strong> to send your itemized
            summary directly to <strong>{contactInfo.phone}</strong>. Our team confirms your total
            (including delivery), size fit if ordering Menstrual Pants, and transfer/card payment
            details during business hours ({contactInfo.hours}).
          </p>
        </div>
        <div className="trust-actions">
          <a
            className="solid whatsapp-cta row"
            href={contactInfo.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="btn-label-with-logo">
              <BrandLogo id="whatsapp" size={16} framed />
              <span>Confirm delivery on WhatsApp</span>
            </span>{' '}
            <Icon name="upRight" />
          </a>
          <Link className="secondary-btn row" to="/returns">
            Returns &amp; hygiene policy <Icon name="upRight" />
          </Link>
        </div>
      </div>

      <nav className="trust-crosslinks" aria-label="Customer care pages">
        <Link className="arrow" to="/faq">
          Read FAQ <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/contact">
          Contact us <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/shop">
          Back to shop <Icon name="right" />
        </Link>
      </nav>
    </section>
  )
}

export function FaqPage() {
  const { market, config, formatMoney } = useRegion()
  const { products } = useCatalog()
  const pants = products.find((p) => p.line === 'Menstrual pants')
  const bundle = products.find((p) => p.line === 'Bundles')
  const pantsPricing = pants ? getMarketPricing(pants.pricing, market) : null
  const bundlePricing = bundle ? getMarketPricing(bundle.pricing, market) : null

  const faqs = [
    {
      q: 'Are ChuChu Softies products certified and safe for sensitive skin?',
      a: `Yes. ChuChu Softies packaging carries ISO Certification (${contactInfo.isoCertification}) and is designed to be odour-free, infection-free, super-absorbent, and gentle on skin with soft cotton comfort.`,
    },
    {
      q: 'Which ChuChu Softies product should I pick for heavy flow or overnight?',
      a: 'For heavy daytime flow, try Tampons – Large (green, 20 per pack) or Sanitary Pads – 360mm (extra long with wings). For leak-free sleep with zero pad shifting, our disposable Menstrual Pants (20 per pack) give 360° leak guard protection.',
    },
    {
      q: 'How do Menstrual Pants sizes work?',
      a: `Our online listing shows S, L, and XL (${pantsPricing?.price !== null && pantsPricing ? `all ${formatMoney(pantsPricing.price)}` : `same price in ${config.currency}`} per pack of 20). Some Menstrual Pantier boxes show S (95), M (100), and L (105) printed on the pack. If you are between sizes, message us on WhatsApp before dispatch and we will confirm the exact box size in stock for your best fit.`,
    },
    {
      q: 'How much do I save with the Pants + Pads Bundle?',
      a:
        bundlePricing &&
        bundlePricing.price !== null &&
        bundlePricing.compareAt !== null &&
        bundlePricing.savings !== null
          ? `The Pants + Pads Bundle is ${formatMoney(bundlePricing.price)} for 20 disposable menstrual pants + 10 sanitary pads—saving you ${formatMoney(bundlePricing.savings)} compared with buying them separately (${formatMoney(bundlePricing.compareAt)}).`
          : `The Pants + Pads Bundle combines 20 disposable menstrual pants + 10 sanitary pads at one discounted bundle price in ${config.currency} (${config.symbol}). Message us on WhatsApp for your local quote.`,
    },
    {
      q: 'How do I pay and receive my order?',
      a: `No account is required—check out as a guest in seconds. Online payments are built around Bachs.io (${market === 'GH' ? 'MTN MoMo, Telecel & AirtelTigo' : 'bank transfer, Visa/Mastercard & OPay'}) once live merchant keys are connected, and you can always order right now via WhatsApp (${contactInfo.phone}) or email (${contactInfo.email}). We confirm your delivery fee (${config.deliverySummary}) before dispatch.`,
    },
    {
      q: 'Is packaging discreet?',
      a: 'Yes. Every ChuChu Softies order is sealed neatly and packed discreetly for safe, private delivery.',
    },
    {
      q: 'Can NGOs, schools, or brands order in bulk for outreach?',
      a: 'Yes! Through Period Bank Canada, we offer discounted bulk pricing, optional co-branded packaging, reusable antibacterial cloth pads for community outreach, and menstrual health leaflets. Reach out via our Contact page with topic "NGO / CSR partnership".',
    },
    {
      q: 'Will diapers and panty liners be available soon?',
      a: 'Yes—diapers and panty liners are coming soon. Message us on WhatsApp or follow us on Instagram (@chuchu_softies) and TikTok (@chuchusofties) for launch updates.',
    },
  ] as const
  return (
    <section className="trust-page">
      <div className="trust-hero">
        <h1>Frequently asked questions</h1>
        <p>
          Honest answers about product comfort, ISO certification, sizing, delivery across Nigeria
          and Ghana, and bulk partnerships.
        </p>
      </div>

      <div className="faq-list">
        {faqs.map((item, i) => (
          <details key={item.q} open={i === 0}>
            <summary>
              <span>{item.q}</span>
              <Icon name="plus" />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>

      <div className="trust-callout">
        <div>
          <h2>Still have a question?</h2>
          <p>
            Chat directly with our Abuja team on WhatsApp or send us an email. We typically respond
            within 6 to 24 hours ({contactInfo.hours}).
          </p>
        </div>
        <div className="trust-actions">
          <a
            className="solid whatsapp-cta row"
            href={contactInfo.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="btn-label-with-logo">
              <BrandLogo id="whatsapp" size={16} framed />
              <span>Chat on WhatsApp</span>
            </span>{' '}
            <Icon name="upRight" />
          </a>
          <Link className="secondary-btn row" to="/contact">
            Send a message <Icon name="upRight" />
          </Link>
        </div>
      </div>

      <nav className="trust-crosslinks" aria-label="Customer care pages">
        <Link className="arrow" to="/delivery">
          Shipping &amp; delivery <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/returns">
          Returns &amp; hygiene policy <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/shop">
          Back to shop <Icon name="right" />
        </Link>
      </nav>
    </section>
  )
}

export function ReturnsPage() {
  return (
    <section className="trust-page">
      <div className="trust-hero">
        <h1>Returns, hygiene &amp; privacy</h1>
        <p>
          Because menstrual care products are personal hygiene items, we follow strict sealing and
          safety standards to protect every customer.
        </p>
      </div>

      <div className="trust-grid">
        <article className="trust-card">
          <h2>Intimate care hygiene rule</h2>
          <p>
            For health and safety reasons, opened or unsealed packs of tampons, sanitary pads, or
            menstrual pants cannot be returned or resold once the outer seal is broken.
          </p>
        </article>
        <article className="trust-card">
          <h2>Damaged or wrong orders</h2>
          <p>
            If your order arrives damaged, missing an item, or in the wrong size/variant, contact us
            within <strong>48 hours</strong> of delivery with a clear photo on WhatsApp (
            {contactInfo.phone}) or email ({contactInfo.email}). We will resolve it promptly.
          </p>
        </article>
        <article className="trust-card">
          <h2>Changes &amp; cancellations</h2>
          <p>
            Need to adjust a Menstrual Pants size, add packs, or cancel an order? Message us on
            WhatsApp before dispatch and our team will update your order right away.
          </p>
        </article>
        <article className="trust-card">
          <h2>Privacy &amp; shopping bag data</h2>
          <p>
            Your shopping bag is stored locally in your browser so you can return to it anytime.
            This storefront does not run ad-tracking cookies or store payment card details.
          </p>
        </article>
      </div>

      <div className="trust-callout">
        <div>
          <h2>Follow &amp; verify us online</h2>
          <p>
            See real customer reviews, Softy Tribe shoots, and Period Bank Canada updates on our
            official channels.
          </p>
          <div className="social-links-inline">
            {socialLinks.map((social) => (
              <a
                key={social.name}
                className="underline"
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrandLogo id={social.id} size={17} />
                <span>{social.name}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="trust-actions">
          <a
            className="solid whatsapp-cta row"
            href={contactInfo.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="btn-label-with-logo">
              <BrandLogo id="whatsapp" size={16} framed />
              <span>Message support on WhatsApp</span>
            </span>{' '}
            <Icon name="upRight" />
          </a>
          <Link className="secondary-btn row" to="/faq">
            Read FAQ <Icon name="upRight" />
          </Link>
        </div>
      </div>

      <nav className="trust-crosslinks" aria-label="Customer care pages">
        <Link className="arrow" to="/delivery">
          Shipping &amp; delivery <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/contact">
          Contact us <Icon name="upRight" />
        </Link>
        <Link className="arrow" to="/shop">
          Back to shop <Icon name="right" />
        </Link>
      </nav>
    </section>
  )
}
