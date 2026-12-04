export const BLOG_PAGE_SIZE = 10

export const BLOG_CATEGORIES = [
  'all',
  'guides',
  'travel-tips',
  'food-culture',
  'desert-adventures',
] as const

export type BlogCategory = (typeof BLOG_CATEGORIES)[number]
