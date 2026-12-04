# Project State — Agadir Berbère Expérience

Last Updated: 2026-12-04  
Active Workspace: `C:\Users\zerohero\Documents\projects\agadir-berber-experience`

---

## Completed Work (Phase 1, Phase 2, Phase 2.5 & Phase 2.6)

### Phase 1 — Repo Cleanup, Performance, Security & CRO
- **Legacy Cleanup & CSS Fix**
  - Removed unreferenced legacy Vite SPA artifacts (`src_legacy/`, `index.html.legacy`, `vite.config.js.legacy`).
  - Resolved the esbuild CSS nesting warning (`&--disabled`) in `components/content/BookingCard.vue`.
  - Audited and fixed internal markdown links across all 45 `content/{en,fr,ar}/{blog,experiences}/*.md` files (including `/en/experiences/ buggy-off-road` → `/en/experiences/buggy-off-road`).
- **Performance (Font Awesome Replacement)**
  - Replaced `@fortawesome/fontawesome-free` CSS + woff2 fonts with a lightweight inline SVG component `components/AppIcon.vue` covering all active icons.
  - Removed Font Awesome from `nuxt.config.ts` and `package.json`, reducing SSR HTML payload on `/en/experiences/cooking-class` from `293,324` bytes to `225,783` bytes (`-23.0%`).
- **Phase 1A: Security & Google Ads (`AW-18442780708`) Isolation**
  - Updated `Content-Security-Policy` in `nuxt.config.ts` `routeRules['/**']` to permit official Google Ads / Analytics / DoubleClick endpoints (`googleads.g.doubleclick.net`, `ad.doubleclick.net`, `stats.g.doubleclick.net`, `analytics.google.com`, `region1.google-analytics.com`, `www.google.com`, `td.doubleclick.net`) and `https://res.cloudinary.com`.
  - Moved `AW-18442780708` configuration to `runtimeConfig.public` and loaded `gtag.js` strictly inside `layouts/default.vue` (guarded by `!route.path.startsWith('/admin')`).
  - Explicitly set `window['ga-disable-AW-18442780708'] = true` in `layouts/admin.vue` and guarded `gtag` calls in `composables/useBooking.ts` and `components/content/BookingCard.vue` so `/admin*` routes never fire Google Ads events.
- **Phase 1B: Centralized Logging & Offline-Safe Async**
  - Created `utils/logger.ts` (`createLogger(context)` + `serializeError`) for structured tagged logging (`[Module -> fn]`).
  - Created `composables/useSafeAsync.ts` (`runSafeAsync`, `useSafeAsync`, `useOnlineStatus`, `isNetworkError`) and integrated across public content fetches, WhatsApp booking triggers, and CMS Studio (`composables/admin/useStudio.ts`).
- **Phase 1C: Single-Source-of-Truth Pricing & CRO**
  - Centralized MAD/EUR/USD conversion in `data/currencyConfig.json` (`1 EUR = 10 MAD`, `1 USD = 10 MAD`) and `composables/useCurrency.ts` (`parseMadPrice`, `convertFromMad`, `formatCurrencyAmount`, `formatPrice`).
  - Removed stale `0.092` / `~€38` approximations in `server/api/admin/experiences.get.ts`, `components/admin/FrontmatterPanel.vue`, `data/servicesCatalog.ts`, and `content_template.md`.
  - Created `components/ui/PriceDisplay.vue` and replaced scattered price markup across `AppHeader.vue` (Mega Menu), `ServicesSection.vue`, `BookingCard.vue`, and `pages/experiences/[slug].vue` (Hero, bottom CTA, Other Experiences, Sticky Mobile CTA).
  - Updated `composables/useWhatsApp.ts` (`resolvePrice`) so prefilled WhatsApp prices match the active currency.
  - Added a minimalist sticky mobile booking bar (`max-width: 768px`) in `pages/experiences/[slug].vue` controlled by `IntersectionObserver`, and suppressed the floating `WhatsAppFloat.vue` button on mobile while the sticky bar is visible.

### Phase 2 — Blog Listing Upgrade & Content Contract
- **Centralized Config & Reusable UI Primitives**
  - `data/blogConfig.ts`: centralized `BLOG_PAGE_SIZE = 10` and `BLOG_CATEGORIES`.
  - `components/ui/FilterBar.vue`: glassmorphic category pills (single-row horizontal scrollable strip on mobile/tablet with RTL symmetry) + localized sort toggle (`Newest`/`Oldest`, plus price sort on Services) + optional search input (`showSearch` defaults to `false`).
  - `components/ui/LoadMoreButton.vue`: progressive pagination button with remaining count and offline guard.
  - `components/ui/StatusBanner.vue`: reusable empty/offline/error/info feedback banner.
- **Blog Index & Localization (`pages/blog/index.vue`)**
  - Added featured/pinned-first then newest-to-oldest `date` sorting (default `Newest`) and strict oldest-to-newest sorting (`Oldest`), localized category filtering, and progressive Load More (`> 10` threshold) across `/en/blog`, `/fr/blog`, and `/ar/blog` (`locales/{en,fr,ar}.json`).
- **Content Contract & Frontmatter Audit**
  - Documented standardized Blog & Experience frontmatter schemas and automatic Markdown table currency conversion in `content_template.md`.
  - Enriched all 27 blog posts across `en`/`fr`/`ar` with `category` and `featured` flags, fixed the raw slug title in `content/en/blog/agadir-pottery-workshop-kasbat-souss.md`, and stripped a stray `\u200B` in `content/en/blog/a-journey-into-authentic-moroccan-flavor-heritage.md`.
  - Updated `server/utils/admin/validator.ts` to validate optional `category` and `featured` fields on blog posts.

### Phase 2.5 — UX Polish, Reactive Markdown Tables & Dedicated Services Page
- **Navigation Cleanup & Tablet Breakpoint Fix (`AppHeader.vue`, `AppFooter.vue`)**
  - Removed `Offers` (`#trips` / `trips/*.json`) from desktop navigation, mobile drawer, and footer quick links.
  - Updated `Services` links to route to `/[locale]/services` while keeping desktop hover mega-menu shortcuts.
  - Raised the mobile/tablet drawer breakpoint in `AppHeader.vue` to `<= 1024px` (with tighter `1025px–1180px` desktop spacing) so tablet (`856px`) renders cleanly with zero header crowding.
- **Reactive Currency inside Markdown Tables (`ProseTd.vue`, `ComparisonTable.vue`, `useCurrency.ts`)**
  - Added `formatInlineMadPrices()` to `composables/useCurrency.ts` supporting `MAD`, `DH`, `درهم`, `د.م.`, ranges (`150-250 MAD`), and formatted thousands (`1,000 MAD`) without altering non-price numbers (`2 hours`, `2026`).
  - Created `components/content/ProseTd.vue` (registered in `pages/experiences/[slug].vue`, `pages/blog/[slug].vue`, and `components/admin/LivePreview.vue`) and wired `ComparisonTable.vue` to reactively convert table prices on currency switches without hydration mismatch.
- **Dedicated Services Catalog Page (`pages/services.vue`, `useJsonLd.ts`)**
  - Built `/[locale]/services` (EN/FR/AR) with editorial hero + localized `TrustBadges`, `UiFilterBar` (`All`, `Desert & Dunes`, `Ocean & Beach`, `Food & Crafts` + `Recommended`/`Price: Low to High`/`Price: High to Low`), responsive 1/2/3-col experience grid with `UiPriceDisplay` and dual actions (`Explore Details` + `Book via WhatsApp`), 3-card local activity matcher, and Kasbat Souss basecamp & logistics section reusing `MapEmbed`.
  - Added `generateServicesItemListSchema()` in `composables/useJsonLd.ts`, localized SEO metadata, `runSafeAsync` + `UiStatusBanner` error/offline states, and hard `display: none` suppression of `WhatsAppFloat.vue` on mobile when `.sticky-mobile-cta` is visible.

### Phase 2.6 — Multilingual Price Parsing, Prose Reactivity, Mobile Ergonomics & Lightbox Polish
- **Multilingual Currency & Prose Renderers (`useCurrency.ts`, `utils/proseCurrency.ts`, `Price.vue`)**
  - Upgraded `formatInlineMadPrices()` to convert multilingual ranges (`-`, `–`, `—`, `to`, `or`, `and`, `à`, `ou`, `et`, `إلى`, `الى`, `أو`, `او`, `حتى`), units (`MAD`, `DH`, `Dhs`, `درهم`, `درهماً`, `دراهم`, `د.م.`), and strip redundant parenthetical approximations (`(~€56)`, `(~24 يورو)`) when non-MAD currency is active, without touching non-price numbers (`2 hours`, `2026`, `4x4`, `25 questions`, `8 people`).
  - Extracted DRY `createCurrencyProseComponent()` in `utils/proseCurrency.ts` powering `ProseTd.vue`, `ProseP.vue`, `ProseLi.vue`, and `ProseStrong.vue`, plus inline MDC `:price` (`components/content/Price.vue`), registered across blog, experiences, and admin preview, and wired into `InfoAlert.vue` and `GroupPromo.vue`.
  - Documented `:price` usage in `content_template.md`.
- **Experience Hero, FilterBar Centering & Mobile Menu Ergonomics**
  - Separated `.experience-back` and `.experience-badge` inside `.experience-hero-top` with `0.9rem` gap and localized `.experience-badge` via `services_page.categories.*` in `pages/experiences/[slug].vue`.
  - Centered `.filter-pills` (`width: max-content; max-width: 100%; justify-content: safe center`) and `.filter-controls` in `components/ui/FilterBar.vue` without clipping on narrow mobile screens.
  - Updated `AppHeader.vue` + `CurrencySwitcher.vue` to auto-close the mobile drawer on currency switch, language switch, nav click, WhatsApp action, route change, `Escape`, or backdrop click, localized the mobile WhatsApp CTA, and added a sleek currency-switch toast (`composables/useToast.ts`, `components/ui/ToastNotification.vue`).
- **Unified Lightbox & Legacy Data Removal**
  - Created reusable `components/ui/MediaLightbox.vue` (`z-index: 10050`, body scroll lock, 1-finger touch swipe, 2-finger pinch-zoom, keyboard `ArrowLeft`/`ArrowRight`/`Escape`, `44x44px` close/nav buttons) shared by `GallerySection.vue` and `ImageGallery.vue`.
  - Deleted unused `data/trips/{en,fr,ar}.json`.

---

## New Reusable Components & Utilities
- `utils/logger.ts`
- `composables/useSafeAsync.ts`
- `data/blogConfig.ts`
- `components/AppIcon.vue`
- `utils/proseCurrency.ts`
- `composables/useToast.ts`
- `components/content/Price.vue`
- `components/content/ProseTd.vue`
- `components/content/ProseP.vue`
- `components/content/ProseLi.vue`
- `components/content/ProseStrong.vue`
- `components/ui/MediaLightbox.vue`
- `components/ui/ToastNotification.vue`
- `components/ui/PriceDisplay.vue`
- `components/ui/FilterBar.vue`
- `components/ui/LoadMoreButton.vue`
- `components/ui/StatusBanner.vue`

---

## Ready-Next Roadmap
- **Phase 3 — Cloud-Ready `/admin` CMS Studio**
  - Replace local filesystem writes (`server/api/admin/save.post.ts`, `publish.post.ts`, `delete.post.ts`, `upload.post.ts`) with GitHub REST API commits/PRs and Cloudinary upload presets for serverless deployment (Vercel/Cloudflare/Node).
  - Expose `category` and `featured` fields directly in `components/admin/FrontmatterPanel.vue`.
- **Phase 4 — Amazigh Crafts Store**
  - Reuse `components/ui/PriceDisplay.vue`, `components/ui/FilterBar.vue`, `components/ui/LoadMoreButton.vue`, `components/ui/StatusBanner.vue`, and `composables/useCurrency.ts` / `useSafeAsync.ts` to power a localized Amazigh crafts catalog with WhatsApp checkout.
