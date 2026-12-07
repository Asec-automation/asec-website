/**
 * News & Highlights: events, projects, partnerships and milestones.
 * Newest first. featured: true puts a post in the large card at the top (use it on one post).
 * image: a path under /public (e.g. '/images/gallery/xyz.webp').
 * SAMPLE CONTENT for the preview: replace with real posts before publishing.
 */
export type NewsCategory = 'Projects' | 'Events' | 'Partnerships' | 'Milestones'
export interface NewsPost { slug: string; date: string; category: NewsCategory; title: string; excerpt: string; image: string; featured?: boolean }

export const newsCategories: NewsCategory[] = ['Projects', 'Events', 'Partnerships', 'Milestones']

export const news: NewsPost[] = [
  { slug: 'green-riyadh', date: '2026-11-20', category: 'Projects', featured: true, title: 'Powering Green Riyadh, one of the world’s largest urban greening projects', excerpt: 'Our teams are delivering mega electrical infrastructure across Riyadh, from cable networks to power distribution, as part of a landmark project for the Royal Authority.', image: '/images/gallery/project-cable-trays.webp' },
  { slug: 'siemens-partnership', date: '2026-10-28', category: 'Partnerships', title: 'Strengthening our automation partnership with Siemens', excerpt: 'A closer collaboration on PLC, DCS and drive solutions brings our clients faster delivery and certified engineering support.', image: '/images/expertise/plc-scada.webp' },
  { slug: 'exhibition-2026', date: '2026-10-05', category: 'Events', title: 'Meet our engineers at this year’s industrial automation exhibition', excerpt: 'Our team showcased control room upgrades, motor services and solar solutions to partners and clients from across the region.', image: '/images/tech/control-room.webp' },
  { slug: '400-projects', date: '2026-09-14', category: 'Milestones', title: '400+ projects delivered across 13 countries', excerpt: 'From cement plants to mega infrastructure, a milestone built by our people, our partners and the clients who trust us.', image: '/images/gallery/project-commissioning-cement.webp' },
  { slug: 'modern-ccr', date: '2026-08-22', category: 'Projects', title: 'A new central control room goes live', excerpt: 'Complete PCS migration and commissioning delivered with zero lost-time incidents and minimal production downtime.', image: '/images/gallery/project-modern-ccr.webp' },
  { slug: 'hse-day', date: '2026-07-30', category: 'Events', title: 'Safety first: our annual HSE day', excerpt: 'Engineers and site teams came together for hands-on safety training, drills and recognition of our safest sites.', image: '/images/about/hse.webp' },
  { slug: 'solar-field', date: '2026-06-18', category: 'Projects', title: 'Solar field works in full swing', excerpt: 'Piling, trenching and cabling progress on schedule for a new utility-scale solar plant.', image: '/images/gallery/solar-piling-rig.webp' },
]
