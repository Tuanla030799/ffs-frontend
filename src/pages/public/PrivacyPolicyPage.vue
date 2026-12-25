<template>
  <div>
    <section class="border-b border-black/10 bg-[#f4f4f1]">
      <div class="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
        <BreadcrumbNav :items="[{ label: DEFAULT_TITLE }]" />
        <h1
          class="mt-10 max-w-4xl text-4xl leading-[0.96] font-black tracking-tight sm:text-5xl lg:text-6xl"
        >
          {{ title }}
        </h1>
        <p
          v-if="page?.summary"
          class="mt-6 max-w-2xl text-base leading-7 font-medium text-black/70 md:text-lg md:leading-8"
        >
          {{ page.summary }}
        </p>
      </div>
    </section>

    <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
      <div class="max-w-3xl">
        <UiSkeleton v-if="loading" :rows="8" />
        <div
          v-else-if="errorMessage"
          class="border border-red-200 bg-red-50 p-6 text-red-700"
          role="alert"
        >
          <p class="font-semibold">{{ errorMessage }}</p>
          <UiButton class="mt-4" variant="secondary" size="sm" @click="refresh()">
            Tải lại
          </UiButton>
        </div>
        <template v-else-if="page?.contentHtml">
          <SafeHtmlContent :html="page.contentHtml" />
          <p v-if="updatedLabel" class="mt-10 text-sm text-black/60">
            Cập nhật lần cuối: {{ updatedLabel }}
          </p>
        </template>
        <p v-else class="text-black/60">Nội dung đang được cập nhật.</p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAsyncData, useHead, useRuntimeConfig, useSeoMeta } from '#imports'
import BreadcrumbNav from '@/components/common/BreadcrumbNav.vue'
import SafeHtmlContent from '@/components/common/SafeHtmlContent.vue'
import { UiButton, UiSkeleton } from '@/components/ui'
import {
  SITE_NAME,
  breadcrumbJsonLd,
  defaultOgImage,
  htmlToPlainText,
  jsonLdScript,
  metaDescription,
  publicSiteUrl,
} from '@/lib/seo'
import { sitePageApi } from '@/modules/content/page/api'
import { getErrorMessage } from '@/modules/shared/hooks'

const PAGE_PATH = '/chinh-sach-bao-mat'
// Breadcrumb giữ tên cố định, tiêu đề lớn lấy theo admin đặt.
const DEFAULT_TITLE = 'Chính sách bảo mật'

// Nội dung do admin soạn ở "Trang nội dung" (khoá `privacy-policy`); khi chưa ai lưu, BE trả bản mặc định.
const {
  data: page,
  pending,
  error,
  refresh,
} = await useAsyncData('site-page:privacy-policy', () => sitePageApi.detail('privacy-policy'), {
  deep: false,
})

const loading = computed(() => pending.value && !page.value)
const errorMessage = computed(() => (error.value ? getErrorMessage(error.value) : ''))
const title = computed(() => page.value?.title || DEFAULT_TITLE)

// Ngày theo giờ Việt Nam, cố định múi giờ để máy chủ và trình duyệt in ra giống nhau.
const updatedLabel = computed(() => {
  const updatedAt = page.value?.updatedAt
  if (!updatedAt) return ''
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(updatedAt))
})

const siteUrl = publicSiteUrl(String(useRuntimeConfig().public.siteUrl || ''))
const pageUrl = `${siteUrl}${PAGE_PATH}`
const ogImage = defaultOgImage(siteUrl)
const seoTitle = computed(() => `${title.value} - ${SITE_NAME}`)
const seoDescription = computed(() =>
  metaDescription(
    page.value?.summary,
    htmlToPlainText(page.value?.contentHtml),
    'Cách The Pocket Shoes thu thập, sử dụng và bảo vệ thông tin cá nhân của khách hàng.',
  ),
)

useHead({
  link: [{ rel: 'canonical', href: pageUrl }],
  script: () => [
    jsonLdScript({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: seoTitle.value,
      description: seoDescription.value,
      url: pageUrl,
      inLanguage: 'vi-VN',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${siteUrl}/` },
    }),
    jsonLdScript(breadcrumbJsonLd(siteUrl, [{ name: DEFAULT_TITLE, path: PAGE_PATH }])),
  ],
})

useSeoMeta({
  title: () => seoTitle.value,
  description: () => seoDescription.value,
  ogTitle: () => seoTitle.value,
  ogDescription: () => seoDescription.value,
  ogType: 'website',
  ogUrl: pageUrl,
  ogSiteName: SITE_NAME,
  ogLocale: 'vi_VN',
  ogImage,
  twitterCard: 'summary_large_image',
  twitterTitle: () => seoTitle.value,
  twitterDescription: () => seoDescription.value,
  twitterImage: ogImage,
})
</script>
