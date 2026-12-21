/**
 * News & Highlights: events, projects, partnerships and milestones.
 * Shown in the sliding news screen on the home page, newest first.
 * image: a path under /public (e.g. '/images/gallery/xyz.webp').
 */
export type NewsCategory = 'Projects' | 'Events' | 'Partnerships' | 'Milestones'
export interface NewsPost { slug: string; date: string; category: NewsCategory; title: string; excerpt: string; image: string; }

export const newsCategories: NewsCategory[] = ['Projects', 'Events', 'Partnerships', 'Milestones']

/** In the order shown on the site. Only stories with a title are shown. */
export const news: NewsPost[] = [
  {
    slug: 'south-valley-cement-signing',
    date: '',
    category: 'Partnerships',
    title: 'ASEC Automation signs with South Valley Cement',
    excerpt: 'Signing ceremony for the agreement to deliver a Cement Plant Expert Optimization System to South Valley Cement.',
    image: '/images/news/south-valley-signing.webp',
  },
  {
    slug: 'introducing-dastec-cem',
    date: '',
    category: 'Milestones',
    title: 'Introducing DASTEC-CEM: AI for cement plants',
    excerpt: 'Our AI platform for cement plants is now live: the mill and the kiln in live 3D, with AI guidance for steady quality, lower energy per ton and smoother clinker burning.',
    image: '/images/news/dastec-cem-launch.webp',
  },
]
