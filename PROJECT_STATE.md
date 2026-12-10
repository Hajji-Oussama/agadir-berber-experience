# Project State — Agadir Berbère Expérience

Last Updated: 2026-12-10  
Active Workspace: `C:\Users\zerohero\Documents\projects\agadir-berber-experience`

---

## Completed Work (Phase 1 – Phase 3.5)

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
- `composables/admin/adminSections.ts`
- `components/admin/AdminMediaLibrary.vue`
- `components/admin/AdminSettingsPanel.vue`
- `utils/imageCompress.ts` (zero-dependency Canvas WebP compressor & resizer)
- `utils/mdcParser.ts` (detected MDC component parser for visual re-editing)
- `components/content/QuickAnswer.vue` (AEO summary callout with reactive currency formatting)
- `components/admin/QuickPriceManager.vue` (multi-locale atomic tour pricing updater)
- `public/{robots.txt,llms.txt,llms-full.txt}` (GEO AI search crawler & catalog specs)
- `server/middleware/adminAuth.ts`
- `server/utils/admin/serverEnv.ts`
- `server/utils/admin/authGuard.ts` (HMAC-SHA256 sessions with exp + IP rate limiter + constant-time password check)
- `server/utils/admin/storage/{types,githubClient,localAdapter,githubAdapter,index}.ts`
- `server/utils/admin/media/{types,localMediaAdapter,githubMediaAdapter,cloudinaryMediaAdapter,index}.ts`
- `server/utils/admin/cloudinary.ts` (optional CDN adapter only)
- `server/utils/admin/configValidator.ts`
- `server/utils/admin/endpointHelpers.ts`

---

## Completed Architecture (Phases 3, 3.1, 3.2 & 3.3 — Core Site & Cloud CMS 100% Production-Ready)
- **Dual-Mode Storage Engine (`local` + `github`):**
  - Automatic Vercel/Cloud detection via `STUDIO_STORAGE_MODE=auto|local|github` and `server/utils/admin/storage/index.ts`.
  - GitHub Cloud adapter uses REST Contents API for reads/listings/drafts and shared Git Data API (`ref -> commit -> blobs -> tree -> commit -> update ref`) for atomic multi-file commits with UTF-8 Base64 encoding and `409 SHA_CONFLICT` detection.
  - Runtime-only secret resolution via `server/utils/admin/serverEnv.ts` (`runtimeConfig` keeps empty placeholders in `nuxt.config.ts` so `.env` secrets never compile into `.output` bundles).
- **Zero-Cost Pluggable Media Engine (`GitHub Media` + `WebP Compression` + `R2-Ready`):**
  - Default cloud media backend on Vercel (`githubMediaAdapter.ts`) commits compressed binary image blobs directly into `public/images/{blog,experiences,shop}/` via GitHub Git Data API using `GITHUB_TOKEN` (zero third-party media billing).
  - Client-side Canvas compressor (`utils/imageCompress.ts`) resizes oversized photos (`maxWidth: 1600`) to `0.82` WebP before upload with instant preview URLs (`download_url` / in-memory `ObjectURL`) and `~60s` Vercel rebuild indicator.
  - `cloudinaryMediaAdapter.ts` stays strictly optional when `CLOUDINARY_*` keys are supplied; `media/index.ts` preserves a clean adapter slot for future Cloudflare R2 (`r2MediaAdapter` in Phase 4).
  - Strict `4 MiB` upload cap (`MAX_UPLOAD_BYTES`), magic-byte signature validation (`detectImageMagicBytes` for WebP/JPEG/PNG/AVIF), and `assertSafeImageRepoPath` blocking `.svg`, `.html`, `.js`, and traversal attacks with `403`/`415`.
- **CMS Operations & Mobile UX Upgrades (Phase 3.2):**
  - **Visual MDC Component Editor (`utils/mdcParser.ts` + `MdcInspectorModal.vue` + `editor.vue`):** detects inline MDC tags (`:price`, `:booking-card`, `:quick-answer`, `:info-alert`, `:group-promo`, `:map-embed`, `:social-embed`, `:trust-badges`, `:share-buttons`, `:image-gallery`) as clickable chips above the editor to re-open and update props visually without hand-editing syntax.
  - **EN / FR / AR Parity Matrix (`pages/admin/index.vue`):** grouped view by slug highlighting live locales (`EN ✓ | FR ✓ | AR ✓`) with 1-click missing translation creation.
  - **Quick Experience Price Manager (`components/admin/QuickPriceManager.vue`):** edits MAD rates across all 6 core tours with live EUR/USD previews (`1 EUR = 1 USD = 10 MAD`) and publishes all affected `en`/`fr`/`ar` files in one single atomic commit.
  - **Safe Delete Flow:** `DeleteConfirmModal.vue` displays full `content/<locale>/blog/<slug>.md` path with explicit `DELETE` verification and `44px+` touch targets.
- **SEO, AEO & GEO Dominance Package (Phase 3.3):**
  - **GEO Discovery:** `public/llms.txt`, `public/llms-full.txt` (complete catalog, Kasbat Souss basecamp GPS, verified pricing & guarantees), and `public/robots.txt` allowing major search & AI crawlers while disallowing `/admin*` and `/api/admin/`.
  - **AEO & Rich Schemas (`composables/useJsonLd.ts` & `QuickAnswer.vue`):** `:quick-answer` reactive summary callout box registered across SSR renderers, `areaServed` & `knowsLanguage` on `LocalBusiness`/`TouristAttraction`, localized `BreadcrumbList` across `/services`, `/blog`, `/blog/[slug]`, and `/experiences/[slug]`, `FAQPage` frontmatter + body extraction + `services.vue` FAQ accordion, and bidirectional `hreflang`/`canonical`/Twitter/OpenGraph tags.
- **Hardened Security & Strict Isolation:**
  - Enforces `STUDIO_PASSWORD` from runtime env (`503` fail-closed when unset), `HMAC-SHA256` expiring tokens via `STUDIO_SESSION_SECRET`, `HttpOnly; SameSite=Lax; Path=/` cookies (`Secure` on HTTPS), and per-IP login rate limiting (`5` failures / `15m` -> `429` + `Retry-After`).
  - `server/middleware/adminAuth.ts` gates all `/api/admin/**` routes outside `/api/admin/auth/*`; `/admin/**` tagged `noindex, nofollow, noarchive` and isolated from Google Ads `gtag`.

---

## Completed Work (Phase 3.5 — Studio UX, Scroll, Sync, AI-SEO & Full Settings)
- **Scroll Traps & Responsive Toolbar Fixed (`editor.vue`, `EditorToolbar.vue`, `FrontmatterPanel.vue`, `CodeEditor.client.vue`, `StudioHeader.vue`):**
  - Eliminated desktop vertical scroll traps in `FrontmatterPanel.vue` (`max-height: min(56dvh, 560px); overflow-y: auto`) and fixed `.studio-shell` / `.studio-main` flex chains so CodeMirror and LivePreview scroll seamlessly without bottom mobile bar overlap.
  - Refactored `EditorToolbar.vue` into grouped Formatting vs MDC controls with smooth touch scrolling, `‹`/`›` nudge chevrons, and `requestAnimationFrame`-scheduled `ResizeObserver` callbacks (zero `ResizeObserver loop` errors).
  - Updated `StudioHeader.vue` responsive wrap at `<= 1360px` so the new Locale Switcher never collides with Workspace modes, and expanded `.mdc-detected-bar` wrapping so multi-row chips stay unoccluded.
- **Dynamic Categories Manager (`data/categoriesConfig.json`, `composables/useCategories.ts`):**
  - Replaced hardcoded blog & experience category lists across `pages/blog/index.vue`, `pages/services.vue`, `pages/experiences/[slug].vue`, and `FrontmatterPanel.vue` with localized EN/FR/AR entries + `isMotorized` flags in `data/categoriesConfig.json`.
  - Added dropdown `<select>` + inline `+ New Category` quick creator in `FrontmatterPanel.vue`, conditionally showing `Vehicle` / `Seats` automatically for motorized categories (and inside a collapsed accordion otherwise).
- **Full-Site Atomic Price Sync (`utils/priceSync.ts`, `server/api/admin/sync-prices.post.ts`, `QuickPriceManager.vue`):**
  - Synchronizes updated MAD prices across all 3 experience locales (frontmatter `price`, Markdown table rows, `:booking-card`, and `:price` tags) AND matching blog `:booking-card` embeds in one previewable atomic commit, without altering non-price numbers (`2 hours`, `2026`, group discounts).
- **Unified WebP Experience Gallery & Redesigned Experience Cards (`ExperienceGallery.vue`, `ExperienceCard.vue`, `ExperienceGrid.vue`, `experiences.get.ts`):**
  - Upgraded `ExperienceGallery.vue` to compress files client-side via `utils/imageCompress.ts` (`<=1600px` WebP, 4 MiB limit), upload to `experiences` / `blog` / `shop`, and render instant `previewUrl` thumbnails.
  - Upgraded `experiences.get.ts` (including inline `:image-gallery` count fallback & `seoReadyCount`) and redesigned `ExperienceCard.vue` / `ExperienceGrid.vue` into a clean 1/2/3-col grid with category badge, price badge, photo count, SEO status pill, EN/FR/AR readiness badges, and scannable action bar.
- **Multi-Locale Editor Switcher & Sibling Sync (`useStudio.ts`, `StudioHeader.vue`, `endpointHelpers.ts`, `save.post.ts`, `publish.post.ts`, `PublishModal.vue`):**
  - Added `🇬🇧 EN | 🇫🇷 FR | 🇸🇦 AR` locale switcher in `StudioHeader.vue` with 1-click translation switching and missing-locale pre-seeded creation.
  - Added atomic `syncSharedLocales` sibling sync (`image`, `gallery`, `price`, `category`, `featured`, `date`, `noindex`) defaulting ON for experiences and optional for blog articles.
- **Per-Article SEO/AEO/GEO Panel & 5-Section Settings Control Center (`fileOps.ts`, `AdminSettingsPanel.vue`, `data/seoConfig.json`, `utils/llmsGenerator.ts`, `server/api/admin/regenerate-llms.post.ts`):**
  - Extended `fileOps.ts` YAML parser/serializer with object-array (`faqs: [{ q, a }]`) + boolean/number support and allowed mixed-case legacy slugs in `pathGuard.ts` / `validator.ts`.
  - Added collapsible SEO/AEO/FAQ/noindex drawer in `FrontmatterPanel.vue`, rendered `quickAnswer` and `<meta name="robots" content="noindex, nofollow">` on public pages, wired announcement banner + `seoConfig` into `layouts/default.vue`, `app.vue`, and `useJsonLd.ts`.
  - Rebuilt `AdminSettingsPanel.vue` into a 5-tab Control Center (**Business & Contact**, **Currency & Discounts**, **Categories**, **SEO / AEO / GEO** with 1-click `Regenerate llms.txt & llms-full.txt`, and **Banner & System Health**).

---

## Ready-Next Roadmap (Ready to Branch `feat/amazigh-shop`)
- **Phase 4 — Amazigh Crafts Store (`feat/amazigh-shop`)**
  - Register the `shop` section in `composables/admin/adminSections.ts`, optionally enable `r2MediaAdapter` in `server/utils/admin/media/index.ts` for larger media/video assets, and leverage existing whitelisted `content/{ar,en,fr}/shop/*.md`, `public/images/shop/`, `components/ui/{PriceDisplay,FilterBar,LoadMoreButton,StatusBanner}.vue`, and `composables/{useCurrency,useSafeAsync}.ts`.
