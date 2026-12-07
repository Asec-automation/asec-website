/**
 * News & Highlights: events, projects, partnerships and milestones.
 * Shown in the sliding news screen on the home page, newest first.
 * image: a path under /public (e.g. '/images/gallery/xyz.webp').
 * SAMPLE CONTENT for the preview: replace with real posts before publishing.
 */
export type NewsCategory = 'Projects' | 'Events' | 'Partnerships' | 'Milestones'
export interface NewsPost { slug: string; date: string; category: NewsCategory; title: string; excerpt: string; image: string; }

export const newsCategories: NewsCategory[] = ['Projects', 'Events', 'Partnerships', 'Milestones']

/** EMPTY for now: each entry is a blank screen waiting for a real story. Fill in title, date, category, excerpt and image. */
export const news: NewsPost[] = [1, 2, 3, 4, 5].map((k) => ({ slug: `empty-${k}`, date: '', category: 'Projects' as NewsCategory, title: '', excerpt: '', image: '' }))
