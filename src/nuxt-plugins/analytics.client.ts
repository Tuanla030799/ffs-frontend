import { onNuxtReady, useRouter } from '#imports'
import {
  holdAnalyticsEvents,
  isAdminPath,
  releaseAnalyticsEvents,
  trackPageView,
} from '@/composables/useAnalytics'
import { env } from '@/config/env'

// Chờ head cập nhật <title> sau page:finish rồi mới gửi page_view.
const TITLE_SETTLE_MS = 100
// Đổi URL mà không đổi trang (chỉ đổi query): không có page:start/page:finish.
const SAME_PAGE_DELAY_MS = 300
// Trang đang tải (chờ page:finish hoặc onNuxtReady): quá hạn này thì vẫn gửi để không giữ sự kiện
// mãi khi trang lỗi.
const PAGE_LOAD_TIMEOUT_MS = 5000

// Google Analytics 4. Chỉ chạy trên trình duyệt nên HTML SSR (được cache ở edge) không đổi và
// server không tốn thêm CPU. Không tải script, không gửi gì ở /admin/**.
export default defineNuxtPlugin((nuxtApp) => {
  const measurementId = env.gaMeasurementId
  // Chưa cấu hình NUXT_PUBLIC_GA_MEASUREMENT_ID: tắt hẳn, không tạo gtag, không gọi mạng.
  if (!measurementId) return
  if (!/^G-[A-Z0-9]+$/i.test(measurementId)) {
    console.warn('[analytics] NUXT_PUBLIC_GA_MEASUREMENT_ID phải có dạng G-XXXXXXXXXX, bỏ qua.')
    return
  }

  const router = useRouter()
  const flags = window as unknown as Record<string, unknown>
  let started = false
  let appReady = false
  let scriptLoaded = false
  let lastTrackedPath = ''
  let previousLocation = ''
  let timer: ReturnType<typeof setTimeout> | undefined

  // Cờ chính thức của gtag.js: khi bật, gtag không gửi hit nào cho Measurement ID này, kể cả sự
  // kiện tự động của Enhanced measurement.
  function setDisabled(disabled: boolean) {
    flags[`ga-disable-${measurementId}`] = disabled
  }

  function loadScript() {
    if (scriptLoaded) return
    scriptLoaded = true
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    document.head.appendChild(script)
  }

  // Tạo hàng đợi lệnh ngay (không gọi mạng); script chỉ tải khi app đã sẵn sàng để không tranh
  // tài nguyên với hydrate. Lệnh gửi trước khi script tải xong vẫn nằm trong dataLayer.
  function start() {
    if (started) return
    started = true
    const dataLayer = (window.dataLayer = window.dataLayer || [])
    // gtag.js chỉ nhận lệnh khi phần tử được push là đối tượng `arguments`, không phải mảng.
    window.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', measurementId, { send_page_view: false })
    if (appReady) loadScript()
  }

  // Trả về true khi trang hiện tại được phép tracking (không thuộc admin).
  function syncRoute() {
    const admin = isAdminPath(router.currentRoute.value.path)
    setDisabled(admin)
    if (!admin) start()
    return !admin
  }

  function sendPageView() {
    const route = router.currentRoute.value
    if (route.fullPath !== lastTrackedPath) {
      lastTrackedPath = route.fullPath
      if (!isAdminPath(route.path)) {
        const location = window.location.href
        trackPageView({
          page_location: location,
          page_path: route.fullPath,
          page_title: document.title,
          ...(previousLocation ? { page_referrer: previousLocation } : {}),
        })
        previousLocation = location
      }
    }
    // Sự kiện của trang (view_item) đi sau page_view.
    releaseAnalyticsEvents()
  }

  // Trước khi app sẵn sàng (đang hydrate hoặc trang client-only chưa dựng xong) thì <title> chưa
  // chắc đã đúng: chờ onNuxtReady, quá hạn mới gửi.
  function schedulePageView(delay: number) {
    clearTimeout(timer)
    timer = setTimeout(sendPageView, appReady ? delay : PAGE_LOAD_TIMEOUT_MS)
  }

  // Bật cờ chặn trước khi URL đổi sang admin, để gtag không kịp tự gửi gì cho trang admin.
  router.beforeEach((to) => {
    if (isAdminPath(to.path)) setDisabled(true)
  })
  router.onError(() => {
    syncRoute()
  })

  // Nuxt điều hướng lại route đầu tiên ở app:created nên hook này cũng chạy cho lần tải đầu.
  router.afterEach(() => {
    if (!syncRoute() || router.currentRoute.value.fullPath === lastTrackedPath) return
    holdAnalyticsEvents()
    schedulePageView(SAME_PAGE_DELAY_MS)
  })

  // Nuxt tạm dừng cập nhật head từ page:start tới page:finish, nên <title> của trang mới chỉ có
  // sau page:finish.
  nuxtApp.hook('page:start', () => {
    if (started) schedulePageView(PAGE_LOAD_TIMEOUT_MS)
  })
  nuxtApp.hook('page:finish', () => {
    if (started) schedulePageView(TITLE_SETTLE_MS)
  })

  onNuxtReady(() => {
    appReady = true
    if (!started) return
    loadScript()
    schedulePageView(TITLE_SETTLE_MS)
  })

  if (syncRoute()) holdAnalyticsEvents()
})
