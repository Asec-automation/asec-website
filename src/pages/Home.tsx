import React, { useState } from 'react'
import { Link } from '../lib/router'
import { Img, Icon, Arrow, SectionHead, StatusBadge, CTASection, EmptyState, Stats, PartnerTile, responsive } from '../components/ui'
import { company, facts, REVIEW_MODE } from '../content/company'
import { services } from '../content/expertise'
import { solutions, industries, countries, projects, partners, sustainabilityThemes } from '../content/catalogue'
import { WorldMap } from '../components/WorldMap'
import { LuChevronLeft, LuChevronRight, LuCalendarDays, LuImage } from 'react-icons/lu'
import { news } from '../content/news'
import { getLang } from '../i18n'

function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__bg"><Img id="HOME_HERO_01" priority /></div>
      <div className="container hero__content">
        <p className="hero__brand">{company.officialTagline.value}</p>
        <h1 id="hero-title" className="display hero__title">
          <span className="line"><span>We automate industry.</span></span>
          <span className="line"><span className="accent">You run it better.</span></span>
        </h1>
        <p className="hero__sub">Automation and electrical engineering for some of the world’s most demanding heavy industries — since {facts.founded}.</p>
        <div className="btn-row">
          <Link to="/projects" className="btn btn--primary">View Our Projects <Arrow /></Link>
          <Link to="/about" className="btn btn--ghost">Discover ASEC</Link>
        </div>
        {REVIEW_MODE && <div style={{ marginTop: 24 }}><StatusBadge status="proposed" label="Headline: proposed marketing copy" /></div>}
      </div>
      <span className="scroll-cue" aria-hidden>Scroll</span>
    </section>
  )
}

function WhoWeAre() {
  return (
    <section className="section" aria-labelledby="who-title">
      <div className="container split" style={{ alignItems: 'start' }}>
        <div className="reveal" style={{ display: 'grid', gap: 24 }}>
          <span className="eyebrow">Who we are</span>
          <h2 id="who-title" className="h2">A regional pioneer since {facts.founded}.</h2>
          {facts.intro.map((t) => t.replace(/ from Mexico to the Philippines, while remaining a leader in the MENA region\./, ' for heavy industry.')).map((t) => <p key={t} className="lead">{t}</p>)}
          <p className="muted">Industrial focus: <strong style={{ color: 'var(--ink)' }}>{facts.focus.join(', ')}</strong> — {facts.focusExtra}.</p>
          <div className="btn-row"><Link to="/about" className="btn btn--blue">Discover Our Story <Arrow /></Link></div>
        </div>
        <div className="reveal" style={{ display: 'grid', gap: 18 }}>
          <div className="stats-2x2"><Stats items={facts.stats.filter((x) => !/countr|business units/i.test(x.label))} /></div>
          <div className="cert-strip"><strong>CERTIFIED</strong>{facts.certifications.map((c) => <span key={c}>{c}</span>)}</div>
        </div>
      </div>
    </section>
  )
}

/** Sliding news screen: one big story at a time, moving on every 6 s (paused on hover/focus). */
const SLIDE_MS = 6000
function NewsScreen() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = React.useRef<number | null>(null)
  const items = news.filter((p) => p.title)
  const n = items.length
  const go = (k: number) => setI(((k % n) + n) % n)
  const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(getLang() === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  if (!n) return null
  return (
    <section className="section" aria-labelledby="news-title">
      <div className="container">
        <SectionHead eyebrow="News & highlights" title={<span id="news-title">What’s new <span className="accent">at ASEC.</span></span>} />
        <div
          className={`news-screen news-screen--bottom reveal ${paused ? 'is-paused' : ''}`} style={{ ['--news-ms' as string]: `${SLIDE_MS}ms` }}
          role="region" aria-roledescription="carousel" aria-label="Latest news"
          onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
          onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); touchX.current = null }}
        >
          {items.map((p, k) => (
            <article key={p.slug} className={`news-slide ${k === i ? 'is-on' : ''}`} aria-roledescription="slide" aria-label={`${k + 1} of ${n}`} aria-hidden={k !== i}>
              {p.image
                ? <img src={p.image} alt={p.title} loading={k === 0 ? 'eager' : 'lazy'} decoding="async" />
                : <div className="news-slide__empty" aria-hidden><LuImage /><span>Photo</span></div>}
              {p.title ? (
                <div className="news-slide__body">
                  <div className="news-slide__meta"><span className={`news-chip news-chip--${p.category.toLowerCase()}`}>{p.category}</span>{p.date && <span><LuCalendarDays aria-hidden style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />{fmt(p.date)}</span>}</div>
                  <h3>{p.title}</h3>
                  {p.excerpt && <p>{p.excerpt}</p>}
                </div>
              ) : (
                <div className="news-slide__body news-slide__body--empty">
                  <div className="news-slide__meta"><span className="news-chip news-chip--empty">Category</span><span>Date</span></div>
                  <h3>News title {k + 1}</h3>
                  <p>A short line about the news will appear here.</p>
                </div>
              )}
            </article>
          ))}
          {n > 1 && <div className="news-controls">
            <div className="news-dots">
              {items.map((p, k) => (
                <button key={p.slug} className={`news-dot ${k === i ? 'is-on' : k < i ? 'is-done' : ''}`} aria-label={`Show news ${k + 1}`} aria-current={k === i} onClick={() => go(k)}>
                  <i key={k === i ? `on-${i}` : 'off'} onAnimationEnd={() => go(i + 1)} />
                </button>
              ))}
            </div>
            <span className="news-count"><strong>{String(i + 1).padStart(2, '0')}</strong> / {String(n).padStart(2, '0')}</span>
            <button className="news-arrow" aria-label="Previous news" onClick={() => go(i - 1)}><LuChevronLeft aria-hidden /></button>
            <button className="news-arrow" aria-label="Next news" onClick={() => go(i + 1)}><LuChevronRight aria-hidden /></button>
          </div>}
        </div>
      </div>
    </section>
  )
}

function FeaturedProjects() {
  const featured = projects.filter((p) => p.featured).slice(0, 3)
  if (projects.length === 0) return null
  return (
    <section className="section section--soft" aria-labelledby="proj-title">
      <div className="container">
        <SectionHead eyebrow="Featured projects" title={<span id="proj-title">{facts.stats[1].value}+ projects delivered.</span>} lead="A selection from ASEC’s project portfolio across cement, steel, solar, infrastructure and more." aside={<Link to="/projects" className="btn btn--outline">All projects <Arrow /></Link>} />
        {featured.length === 0 ? (
          <EmptyState icon="folder" title="Case studies are being prepared"
            text="Approved project case studies — with scope, technologies and results — will appear here. No project is shown until it has been reviewed and approved for publication, including client-name permission."
            skeleton />
        ) : (
          <div className="grid grid-3">{featured.map((p) => { const logo = p.clientVisible ? p.photos?.find((x) => x.includes('/logos/')) : undefined; return (
            <Link key={p.slug} to={`/projects#${p.slug}`} className={`tile reveal${logo ? ' tile--logo' : ''}`} style={{ aspectRatio: '4/5' }}>
              {logo ? <div className="media media--logo"><img src={logo} alt={`${p.clientName} logo`} loading="lazy" /></div> : p.photo ? <div className="media"><img src={p.photo} {...responsive(p.photo)} alt="" loading="lazy" style={{ objectPosition: p.photoFocus }} /></div> : <Img id={p.image} size="compact" />}
              {p.illustrative && <span className="illus-tag">Illustration</span>}
              <div className="tile__body"><span className="eyebrow" style={{ color: 'var(--cyan)' }}>{[p.clientVisible && p.clientName, p.country, p.period ?? p.year].filter(Boolean).join(' · ')}</span><h3 className="h3">{p.title}</h3><p>{p.summary}</p></div>
            </Link>
          )})}</div>
        )}
      </div>
    </section>
  )
}

function Partners() {
  return (
    <section className="section section--tight" aria-labelledby="partners-title">
      <div className="container">
        <SectionHead eyebrow="Partners & technologies" title={<span id="partners-title">Certified by industry leaders.</span>}
          lead="ASEC Automation is a Siemens System Integrator and a Schneider Electric certified panel builder." />
        <div className="partner-cards">
          {partners.map((p) => (
            <PartnerTile key={p.name} name={p.name} description={p.description} logo={p.logo} />
          ))}
        </div>
      </div>
    </section>
  )
}

const KEY_CLIENTS = ['LafargeHolcim', 'CEMEX', 'Heidelberg Materials', 'Titan Cement', 'Italcementi', 'FLSmidth', 'ENPPI', 'TAQA Arabia', 'GE Vernova', 'Elsewedy Electric', 'Samsung', 'Saint-Gobain', 'Ezz Steel', 'Jotun', 'Air Liquide']

function Clients() {
  const row = [...KEY_CLIENTS, ...KEY_CLIENTS]
  return (
    <section className="clients-strip" aria-labelledby="clients-title">
      <div className="container clients-strip__head">
        <span className="eyebrow" id="clients-title">Selected clients</span>
        <Link to="/projects#clients" className="clients-strip__all">See all clients <Arrow /></Link>
      </div>
      <div className="clients-strip__track" aria-hidden>
        <ul>{row.map((n, i) => <li key={i}>{n}</li>)}</ul>
      </div>
      <ul className="sr-only">{KEY_CLIENTS.map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <WhoWeAre />
      <NewsScreen />
      <FeaturedProjects />
      <Partners />
      <Clients />
      <CTASection />
    </>
  )
}
