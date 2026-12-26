import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { contactInfo, customerReviews, mediaVideos, socialLinks } from './collection'
import { AmbientVideo, BrandLogo, Gallery, Icon, Photo } from './ui'
import { PartnersSection } from './partners'

const chapters = [
  [
    'Origin',
    'Witnessing the gap firsthand',
    'Founded by Faith Chuby Labija, ChuChu Softies began after seeing how high school girls struggled with missed classes and health complications due to a lack of hygienic menstrual alternatives.',
    'Motivated to build a practical, dignified, and affordable solution, she launched a femHealth enterprise created by young African women, for women.',
  ],
  [
    '2022',
    'Outreach across Nigeria & Ghana',
    'Starting in 2022, ChuChu Softies partnered with NGOs, schools, corporate CSR teams, religious groups, and youth organizations to pair product access with menstrual health education.',
    'Across Abuja, Benue, Kogi, Nasarawa, and Ghana, these partnerships have supported more than 950 girls and women with sustainable care.',
  ],
  [
    'Today',
    'Comfy, leak-free protection',
    'Our online shop features everyday and heavy-flow tampons, 300mm and extra-long 360mm disposable sanitary pads, disposable menstrual pants, and Softy Tribe bundles—with diapers and panty liners coming soon.',
    'Alongside our retail range, Period Bank Canada continues community outreach with reusable antibacterial cloth pads (up to 18-month lifespan) and menstrual health education.',
  ],
] as const

const awards = [
  [
    'The African Impact Challenge',
    'Winner',
    'Awarded for advancing accessible menstrual hygiene products and community health education across West Africa.',
  ],
  [
    'GBSN Africa Business Concept Challenge',
    'Champions',
    'Crowned champions representing Ashesi University for building a scalable, high-impact femHealth venture tackling period poverty.',
  ],
  [
    'The Blacks in STEM, Trinidad and Tobago Award (Nobellum 2023)',
    '2023 Award',
    'Honoured by Nobellum through the Blacks in STEM award in Trinidad and Tobago.',
  ],
  [
    'The University of Toronto Innovathon Award (Nobellum 2024)',
    '2024 Award',
    'Recognised by Nobellum at the University of Toronto Innovathon in 2024.',
  ],
  [
    'The Anzisha Prize South Africa Venture Fellowship Award 2024',
    '2024 Venture Fellowship',
    'Selected for The Anzisha Prize South Africa Venture Fellowship Award in 2024.',
  ],
  [
    "Banking on Women's Health 2025 (Top 10)",
    'Top 10 · 2025',
    "Named among the Top 10 in Banking on Women's Health 2025.",
  ],
  [
    "3E's 4 Africa",
    'Climate startup recognition',
    "Recognized as one of Ghana's promising climate-conscious startups through reusable, waste-reducing antibacterial cloth pads.",
  ],
  [
    'The Rise Impact Challenge UK 2026',
    '2026 Recognition',
    'Recognised at The Rise Impact Challenge UK in 2026.',
  ],
  [
    'The Mastercard x CcHUB Venture Fellowship 2026',
    '2026 Venture Fellowship',
    'Selected for The Mastercard x CcHUB Venture Fellowship in 2026.',
  ],
] as const

function Testimonials() {
  const [current, setCurrent] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const move = (step: number) =>
    setCurrent((i) => (i + step + customerReviews.length) % customerReviews.length)
  return (
    <section
      className="testimonials"
      id="testimonials"
      aria-labelledby="notes-title"
      aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          move(event.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="notes-heading">
        <h2 id="notes-title">Customer voices</h2>
        <div className="notes-nav">
          <button aria-label="Previous testimonial" onClick={() => move(-1)}>
            <Icon name="left" />
          </button>
          <span>
            0{current + 1} / 0{customerReviews.length}
          </span>
          <button aria-label="Next testimonial" onClick={() => move(1)}>
            <Icon name="right" />
          </button>
        </div>
      </div>
      <div
        className="notes-spread"
        aria-live="polite"
        aria-atomic="true"
        onTouchStart={({ touches }) => {
          const { clientX: x, clientY: y } = touches[0]
          touch.current = touches.length === 1 ? { x, y } : null
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!touch.current) return
          const dx = changedTouches[0].clientX - touch.current.x
          const dy = changedTouches[0].clientY - touch.current.y
          touch.current = null
          if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1)
        }}
      >
        {customerReviews.map((review, index) => (
          <figure key={review.name} aria-hidden={index !== current}>
            <blockquote>“{review.quote}”</blockquote>
            <figcaption>
              <span>{review.name}</span>
              <span className="muted">{review.location}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="reviews-cta-band">
        <a
          className="review-cta-btn row"
          href={contactInfo.googleReviewUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <BrandLogo id="google" size={15} framed />
          <span>Leave us a review</span>
          <Icon name="upRight" stroke={2.4} />
        </a>
        <span className="muted">Rate ChuChu Softies on Google Business</span>
      </div>
    </section>
  )
}

export function About() {
  return (
    <div className="about">
      <h1>
        By women, for women
        <svg aria-hidden="true" viewBox="0 0 48 48">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M22 1h4v14h-4z" transform={`rotate(${i * 30} 24 24)`} />
          ))}
        </svg>
      </h1>
      <nav className="contents" aria-label="About sections">
        <a href="#mission">Mission</a>
        <a href="#story">Founder story</a>
        <a href="#recognition">Recognition</a>
        <a href="#partners">Partners</a>
        <a href="#testimonials">Reviews</a>
        <a href="#contact">Contact</a>
      </nav>

      <div className="about-lead" id="mission">
        <Gallery
          label="ChuChu Softies product and studio photography"
          slides={[
            <Photo key="overhead" frame="tribeOverhead" eager className="portrait-cover" />,
            <Photo key="wall" frame="portraitWall1" eager className="portrait-cover" />,
            <Photo key="picnic" frame="tribePicnic" eager className="portrait-cover" />,
          ]}
        />
        <article>
          <h2>Our mission</h2>
          <p>{contactInfo.mission}</p>
          <h3>Our vision</h3>
          <p>{contactInfo.vision}</p>
          <Link className="arrow" to="/impact">
            See Period Bank Canada <Icon name="upRight" />
          </Link>
        </article>
      </div>

      <section className="history" id="story">
        <p className="pull">
          A femHealth social enterprise supporting women and girls across Nigeria and Ghana to live,
          work and move with confidence, every day of the month.
        </p>
        <div className="chapter-columns">
          {chapters.map(([year, title, copy, ending]) => (
            <article key={year}>
              <time>{year}</time>
              <h3>{title}</h3>
              <p>{copy}</p>
              <p>{ending}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="materials wide" id="recognition">
        <div className="chapter-label">
          <h2>Awards &amp; recognition</h2>
        </div>
        <Photo frame="tribeStairs" className="portrait-cover" />
        <div className="cloth-notes">
          {awards.map(([org, distinction, summary]) => (
            <article key={org}>
              <h3>{org}</h3>
              <p>{distinction}</p>
              <div>
                <p>{summary}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="bts-band" id="behind-the-scenes" aria-labelledby="bts-title">
        <div className="chapter-label">
          <h2 id="bts-title">Behind the Softy Tribe</h2>
          <p className="muted">Real moments from our shoot team and gifting packs</p>
        </div>
        <div className="bts-grid">
          <figure className="bts-story">
            <video
              controls
              playsInline
              preload="metadata"
              poster={mediaVideos.brandStory.poster}
              src={mediaVideos.brandStory.src}
              aria-label={mediaVideos.brandStory.label}
            />
            <figcaption className="muted">
              A peek behind the camera with the ChuChu Softies team.
            </figcaption>
          </figure>
          <div className="bts-side">
            <div className="bts-card">
              <AmbientVideo
                src={mediaVideos.basketWalk.src}
                poster={mediaVideos.basketWalk.poster}
                label={mediaVideos.basketWalk.label}
              />
            </div>
            <div className="bts-card">
              <Photo frame="portraitWall2" className="portrait-cover" />
            </div>
          </div>
        </div>
      </section>

      <PartnersSection showCta />

      <Testimonials />

      <section className="contact-band" id="contact">
        <div className="chapter-label">
          <h2>Contact &amp; office</h2>
        </div>
        <div className="contact-grid">
          <article>
            <h3>General &amp; orders</h3>
            <p>
              <a className="underline" href={`mailto:${contactInfo.email}`}>
                {contactInfo.email}
              </a>
            </p>
            <p>
              <a className="underline" href={contactInfo.phoneHref}>
                {contactInfo.phone}
              </a>
            </p>
            <p className="muted">
              {contactInfo.hours}
              <br />
              {contactInfo.responseWindow}
            </p>
          </article>
          <article>
            <h3>Abuja office</h3>
            <p>{contactInfo.address}</p>
            <p className="muted">Operating across Nigeria and Ghana</p>
          </article>
          <article>
            <h3>Creators &amp; socials</h3>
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
              Micro-influencers (500+ followers) welcome for gift packs and samples.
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
            <Link className="arrow" to="/contact">
              Open Contact Us page <Icon name="upRight" />
            </Link>
          </article>
        </div>
      </section>
    </div>
  )
}
