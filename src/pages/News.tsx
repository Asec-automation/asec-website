import React, { useState } from 'react'
import { LuCalendarDays, LuArrowRight, LuLinkedin } from 'react-icons/lu'
import { PageHero, SectionHead, CTASection } from '../components/ui'
import { news, newsCategories, type NewsPost } from '../content/news'
import { company } from '../content/company'
import { getLang } from '../i18n'

const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(getLang() === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

function Meta({ p }: { p: NewsPost }) {
  return (
    <div className="news-meta">
      <span className={`news-chip news-chip--${p.category.toLowerCase()}`}>{p.category}</span>
      <span className="news-date"><LuCalendarDays aria-hidden />{fmt(p.date)}</span>
    </div>
  )
}

function NewsCard({ p, delay }: { p: NewsPost; delay: number }) {
  return (
    <article className="news-card reveal" style={{ transitionDelay: `${delay}ms` }}>
      <div className="news-card__img"><img src={p.image} alt="" loading="lazy" decoding="async" /></div>
      <div className="news-card__body">
        <Meta p={p} />
        <h3>{p.title}</h3>
        <p>{p.excerpt}</p>
        <span className="news-more">Read more <LuArrowRight aria-hidden /></span>
      </div>
    </article>
  )
}

export function News() {
  const [cat, setCat] = useState<string>('')
  const featured = news.find((p) => p.featured) ?? news[0]
  const list = news.filter((p) => p !== featured && (!cat || p.category === cat))
  const showFeatured = !cat || featured.category === cat
  return (
    <>
      <PageHero image="PROJECTS_HERO_01" eyebrow="News & Highlights" crumbs={[{ label: 'News' }]}
        title={<>Where engineering <span className="accent">makes news.</span></>}
        lead="Our latest projects, events, partnerships and milestones, from the control room to the construction site." />
      <section className="section">
        <div className="container">
          <div className="news-filters" role="tablist" aria-label="Filter news">
            {['', ...newsCategories].map((c) => (
              <button key={c || 'all'} role="tab" aria-selected={cat === c} className={`news-filter ${cat === c ? 'is-on' : ''}`} onClick={() => setCat(c)}>
                {c || 'All'}<span>{c ? news.filter((p) => p.category === c).length : news.length}</span>
              </button>
            ))}
          </div>

          {showFeatured && (
            <article className="news-featured reveal">
              <div className="news-featured__img"><img src={featured.image} alt="" decoding="async" /><span className="news-featured__tag">Featured</span></div>
              <div className="news-featured__body">
                <Meta p={featured} />
                <h2>{featured.title}</h2>
                <p>{featured.excerpt}</p>
                <span className="btn btn--blue">Read the story <LuArrowRight aria-hidden /></span>
              </div>
            </article>
          )}

          <div className="news-grid">
            {list.map((p, i) => <NewsCard key={p.slug} p={p} delay={(i % 3) * 80} />)}
          </div>
        </div>
      </section>

      <section className="section section--soft">
        <div className="container news-follow">
          <SectionHead eyebrow="Stay connected" title={<>Follow our journey <span className="accent">on LinkedIn.</span></>} lead="Site updates, project milestones and team stories, as they happen." />
          {company.social.linkedin && <a className="btn btn--blue" href={company.social.linkedin} target="_blank" rel="noopener noreferrer"><LuLinkedin aria-hidden /> Follow ASEC Automation</a>}
        </div>
      </section>
      <CTASection />
    </>
  )
}
