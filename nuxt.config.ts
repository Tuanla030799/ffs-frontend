import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

const apiBaseUrl = process.env.NUXT_PUBLIC_API_BASE_URL || '/api'
const apiTimeout = process.env.NUXT_PUBLIC_API_TIMEOUT || '15000'
const fileBaseUrl = process.env.NUXT_PUBLIC_FILE_BASE_URL || ''
const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000'
// Google Analytics 4 (dạng G-XXXXXXXXXX). Để trống: tắt tracking, không tải gtag.js.
const gaMeasurementId = (process.env.NUXT_PUBLIC_GA_MEASUREMENT_ID || '').trim()
// Google AdSense (ca-pub-... và mã đơn vị quảng cáo). Để trống: không hiện quảng cáo.
const adsenseClientId = (process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID || '').trim()
const adsenseSlotId = (process.env.NUXT_PUBLIC_ADSENSE_SLOT_ID || '').trim()
const publicSiteUrl = siteUrl.includes('localhost')
  ? siteUrl.replace(/\/+$/, '')
  : siteUrl.replace(/^http:\/\//, 'https://').replace(/\/+$/, '')
const defaultOgImage = `${publicSiteUrl}/thepocketshoes-og.jpg`
// `npm run build:cf` đặt NITRO_PRESET=cloudflare_module; build Docker/Node giữ nguyên preset mặc định.
const isCloudflareBuild = /^cloudflare/.test(process.env.NITRO_PRESET || '')
if (isCloudflareBuild && !/^https:\/\//i.test(apiBaseUrl)) {
  console.warn(
    '[cloudflare] NUXT_PUBLIC_API_BASE_URL nên là URL HTTPS đầy đủ của BE (Worker không proxy /api).',
  )
}
// Bản axios dành cho trình duyệt (chỉ có adapter fetch và XHR). Bản mặc định kéo theo adapter
// `http` của Node cùng follow-redirects, form-data... mà Worker không cần.
const axiosBrowserBuild = fileURLToPath(
  new URL('./node_modules/axios/dist/esm/axios.js', import.meta.url),
)
const publicCacheHeaders = {
  'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400',
}
// Trên Workers, cache `swr` của Nitro mặc định nằm trong memory của từng isolate: không bền,
// không chia sẻ giữa isolate/PoP. Chỉ bật `swr` cho build Node (Docker); Workers chỉ giữ header.
const publicDetailCache = isCloudflareBuild
  ? { headers: publicCacheHeaders }
  : { swr: 300, headers: publicCacheHeaders }

export default defineNuxtConfig({
  compatibilityDate: '2026-05-11',
  srcDir: 'src/',
  dir: {
    app: '.',
    layouts: 'nuxt-layouts',
    middleware: 'nuxt-middleware',
    pages: 'nuxt-pages',
    plugins: 'nuxt-plugins',
  },
  modules: ['@pinia/nuxt'],
  css: ['~/style.css'],
  alias: {
    '@': fileURLToPath(new URL('./src', import.meta.url)),
  },
  runtimeConfig: {
    public: {
      apiBaseUrl,
      apiTimeout,
      fileBaseUrl,
      siteUrl,
      gaMeasurementId,
      adsenseClientId,
      adsenseSlotId,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'vi' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#ffffff' },
        { property: 'og:image', content: defaultOgImage },
        { property: 'og:image:alt', content: 'The Pocket Shoes' },
        { property: 'og:image:width', content: '1000' },
        { property: 'og:image:height', content: '1000' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: defaultOgImage },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg?v=1' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,100..700;1,100..700&display=swap',
        },
      ],
    },
  },
  routeRules: {
    '/products/**': publicDetailCache,
    '/blogs/**': publicDetailCache,
    '/collections/**': publicDetailCache,
    '/brands/**': publicDetailCache,
    '/admin/**': {
      ssr: false,
      headers: { 'x-robots-tag': 'noindex, nofollow' },
    },
    '/checkout': {
      ssr: false,
      headers: { 'x-robots-tag': 'noindex, nofollow' },
    },
    '/order-success': {
      ssr: false,
      headers: { 'x-robots-tag': 'noindex, nofollow' },
    },
  },
  hooks: {
    // Workers: file /_nuxt không tồn tại (chunk của bản build trước) mặc định được trả thẳng từ
    // binding ASSETS kèm header `immutable` 1 năm của cả thư mục, nên trình duyệt nhớ lỗi 404 đó
    // rất lâu. `fallthrough` đưa các request này vào Nitro để server/plugins/edge-cache.ts trả
    // 404 không cache. Nitro chỉ tự gắn header cache cho thư mục không fallthrough nên phải khai
    // báo lại header ở đây; file có thật vẫn do Cloudflare trả trực tiếp, không qua Worker.
    'nitro:config'(nitroConfig) {
      if (!isCloudflareBuild) return
      const routeRules = (nitroConfig.routeRules ||= {})
      for (const dir of nitroConfig.publicAssets || []) {
        const baseURL = (dir?.baseURL || '').replace(/\/+$/, '')
        if (!dir?.maxAge || !baseURL.startsWith('/_nuxt')) continue
        dir.fallthrough = true
        // `:file` chỉ khớp file nằm trực tiếp trong thư mục. Với `/**`, file ở thư mục con
        // (/_nuxt/builds/latest.json) khớp cả rule của thư mục cha và Cloudflare nối các giá trị
        // Cache-Control lại với nhau ("max-age=31536000, ..., max-age=1").
        const rule = routeRules[`${baseURL}/:file`]
        routeRules[`${baseURL}/:file`] = {
          ...rule,
          headers: {
            'cache-control': `public, max-age=${dir.maxAge}, immutable`,
            ...rule?.headers,
          },
        }
      }
    },
  },
  experimental: {
    // Workers: gộp Vue vào bundle server và bỏ trình biên dịch template (không component nào
    // dùng `template` lúc chạy), nên Worker khởi động nhẹ hơn. Build Node giữ mặc định.
    externalVue: !isCloudflareBuild,
  },
  nitro: {
    alias: isCloudflareBuild ? { axios: axiosBrowserBuild } : {},
    // Chỉ có tác dụng khi build với preset Cloudflare; build Node bỏ qua khối này.
    cloudflare: {
      // Dùng wrangler.jsonc ở root làm cấu hình deploy duy nhất.
      deployConfig: false,
      nodeCompat: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    // Giá trị build-time cho src/config/env.ts khi không đọc được runtime config.
    define: {
      __BUILD_PUBLIC_ENV__: JSON.stringify({
        apiBaseUrl,
        apiTimeout,
        fileBaseUrl,
        gaMeasurementId,
        adsenseClientId,
        adsenseSlotId,
      }),
    },
  },
  typescript: {
    typeCheck: true,
  },
})
