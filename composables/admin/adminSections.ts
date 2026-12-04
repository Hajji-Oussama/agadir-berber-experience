import type { AdminIconName } from '~/components/admin/AdminIcon.vue'

export type StudioSectionId = 'articles' | 'experiences' | 'media' | 'settings'

export interface AdminSectionConfig {
  id: StudioSectionId
  label: string
  shortLabel: string
  description: string
  icon: AdminIconName
}

/**
 * Config-driven CMS Studio section registry.
 * Phase 4 (Amazigh Crafts Shop) can be registered here with zero chrome rewrites.
 */
export const ADMIN_SECTIONS: readonly AdminSectionConfig[] = [
  {
    id: 'articles',
    label: 'Blog',
    shortLabel: 'Blog',
    description: 'Localized editorial guides & stories across AR / EN / FR',
    icon: 'file-text',
  },
  {
    id: 'experiences',
    label: 'Experiences',
    shortLabel: 'Tours',
    description: 'Core 6 tours, pricing tiers, vehicles & galleries',
    icon: 'compass',
  },
  {
    id: 'media',
    label: 'Media Library',
    shortLabel: 'Media',
    description: 'Cloudinary signed CDN uploads & local assets',
    icon: 'image',
  },
  {
    id: 'settings',
    label: 'Settings & Health',
    shortLabel: 'Settings',
    description: 'Currency rates, contacts & cloud sync diagnostics',
    icon: 'sliders',
  },
] as const

export function normalizeStudioSection(raw: unknown): StudioSectionId {
  const val = Array.isArray(raw) ? raw[0] : raw
  if (val === 'experiences' || val === 'media' || val === 'settings') return val
  return 'articles'
}
