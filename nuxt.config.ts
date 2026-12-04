// FILE: nuxt.config.ts
export default defineNuxtConfig({
  // Step 1: Enable Server-Side Rendering for maximum SEO indexability
  ssr: true,
  compatibilityDate: '2026-09-08',

  // Step 18: Canonical site URL used for sitemap.xml generation
  site: {
    url: 'https://www.agadirberbereexperience.com',
  },

  // Step 18: Single consolidated multilingual sitemap (sitemaps: false disables
  // the per-locale child sitemaps so all URLs + hreflang live in sitemap.xml)
  sitemap: {
    sitemaps: false,
  },

  modules: [
    // Step 3: Internationalization with SEO-friendly sub-path URLs (/en, /fr, /ar)
    '@nuxtjs/i18n',
    // Step 4: Markdown content database (content/en, content/fr, content/ar)
    '@nuxt/content',
    // Step 18: Automatic multilingual sitemap generation
    '@nuxtjs/sitemap',
  ],

  i18n: {
    strategy: 'prefix',
    defaultLocale: 'en',
    baseUrl: 'https://www.agadirberbereexperience.com',
    bundle: {
      optimizeTranslationDirective: false,
    },
    // v9 defaults restructureDir to 'i18n' (resolves langDir under <root>/i18n/).
    // Disable it so langDir resolves from the project root: <root>/locales/
    restructureDir: false,
    locales: [
      { code: 'en', language: 'en-US', dir: 'ltr', file: 'en.json', name: 'English', flag: '🇬🇧' },
      { code: 'fr', language: 'fr-FR', dir: 'ltr', file: 'fr.json', name: 'Français', flag: '🇫🇷' },
      { code: 'ar', language: 'ar-MA', dir: 'rtl', file: 'ar.json', name: 'العربية', flag: '🇸🇦' },
    ],
    lazy: true,
    langDir: 'locales',
  },

  // Server-only secrets live at root level with empty placeholders so build-time
  // `.env` values are NEVER compiled into `.output` server bundles; resolved live
  // at runtime via process.env / NUXT_* overrides.
  runtimeConfig: {
    studioPassword: '',
    studioSessionSecret: '',
    studioStorageMode: 'auto',
    githubToken: '',
    githubRepo: '',
    githubBranch: 'main',
    cloudinaryCloudName: '',
    cloudinaryApiKey: '',
    cloudinaryApiSecret: '',
    public: {
      googleAdsId: 'AW-18442780708',
      googleAdsConversionSendTo: 'AW-18442780708/RLcWCMzOwq8dEKSAmtpE',
    },
  },

  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1.0',
      link: [
        // Favicon
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/favicon.png' },
        // Preconnects (from legacy index.html)
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'preconnect', href: 'https://api.whatsapp.com' },
        { rel: 'preconnect', href: 'https://connect.facebook.net' },
        // Google Fonts: Cairo (Arabic) + Playfair Display + Inter
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Cairo:wght@200..1000&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Inter:wght@300..700&display=swap',
        },
      ],
    },
  },

  // Content Security Policy: allow Google Ads / Analytics / DoubleClick & Cloudinary
  // while preserving strict origin rules and existing social embeds.
  routeRules: {
    '/**': {
      headers: {
        'Content-Security-Policy': [
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://connect.facebook.net",
          "script-src-elem 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://connect.facebook.net",
          "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://www.google.com https://stats.g.doubleclick.net https://connect.facebook.net https://api.whatsapp.com https://wa.me",
          "img-src 'self' data: blob: https: https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://res.cloudinary.com",
          "frame-src 'self' https://www.googletagmanager.com https://www.google.com https://googleads.g.doubleclick.net https://td.doubleclick.net https://www.youtube.com https://www.instagram.com https://www.tiktok.com https://www.facebook.com",
        ].join('; '),
      },
    },
    '/admin/**': {
      headers: {
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    },
  },

  // Global stylesheets (glassmorphism via main.scss)
  css: [
    '~/assets/styles/main.scss',
  ],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          // Make design tokens from variables.scss available in every SCSS block
          additionalData: '@use "~/assets/styles/variables.scss" as *;',
        },
      },
    },
    '/admin/**': {
      headers: {
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    },
  },
})
