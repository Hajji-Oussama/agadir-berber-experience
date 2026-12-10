<script setup lang="ts">
import { useLocaleHead } from '#i18n'
import seoConfig from '~/data/seoConfig.json'
import { generateOrganizationSchema } from '~/composables/useJsonLd'

const { locale } = useI18n()
const head = useLocaleHead()

const titleSuffix =
  typeof seoConfig.titleSuffix === 'string' && seoConfig.titleSuffix.trim() !== ''
    ? seoConfig.titleSuffix.trim()
    : '- Agadir Berber Experience'

useSeoMeta({
  title: 'Agadir Berber Experience - Authentic Desert & Outdoor Adventures',
  titleTemplate: (title?: string) =>
    title ? `${title} ${titleSuffix}` : `Agadir Berber Experience ${titleSuffix}`,
  description: 'Authentic desert quad biking, camel trekking, and Moroccan experiences in Agadir.',
  ogImage: seoConfig.defaultOgImage || undefined,
})

useHead({
  htmlAttrs: computed(() => ({
    dir: locale.value === 'ar' ? 'rtl' : 'ltr',
    lang: locale.value,
  })),
  link: computed(() => head.value.link),
  meta: computed(() => head.value.meta),
})

// Global Organization schema (SSR-safe, injected once, non-conflicting with useLocaleHead)
const orgSchema = generateOrganizationSchema()

useHead({
  script: [
    {
      type: 'application/ld+json',
      children: JSON.stringify(orgSchema),
    },
  ],
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
