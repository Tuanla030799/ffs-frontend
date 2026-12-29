<template>
  <div class="space-y-6">
    <!-- Bộ lọc khoảng thời gian: một hàng phía trên, áp dụng cho mọi số liệu truy cập bên dưới. -->
    <div v-if="!disconnected" class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-[var(--ui-text-muted)]">{{ rangeText }}</p>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Khoảng thời gian thống kê">
        <UiButton
          v-for="option in TRAFFIC_RANGE_OPTIONS"
          :key="option"
          size="sm"
          :variant="option === days ? 'primary' : 'secondary'"
          :aria-pressed="option === days"
          @click="selectRange(option)"
        >
          {{ option }} ngày
        </UiButton>
      </div>
    </div>

    <!-- Lần tải đầu: khung chờ. Khi đổi khoảng thời gian thì giữ số liệu cũ và làm mờ. -->
    <div v-if="showSkeleton" class="space-y-6" role="status">
      <span class="sr-only">Đang tải thống kê truy cập…</span>
      <div class="grid gap-4 sm:grid-cols-3">
        <UiSkeleton v-for="index in 6" :key="index" variant="block" class="h-32" />
      </div>
      <UiSkeleton variant="block" class="h-80" />
      <UiSkeleton variant="block" class="h-64" />
      <div class="grid gap-4 lg:grid-cols-2">
        <UiSkeleton v-for="index in 2" :key="index" variant="block" class="h-64" />
      </div>
    </div>

    <!-- Chưa cấu hình GA4 (`configured: false`) hoặc backend cũ chưa có API (404). -->
    <UiAlert v-else-if="disconnected" variant="info">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 flex-1 basis-64">
          <h3 class="font-semibold">Chưa kết nối Google Analytics</h3>
          <p class="mt-1 text-[var(--ui-text-muted)]">
            Thống kê lượt truy cập, thời gian khách ở lại, khách đến từ đâu, tính năng được dùng
            nhiều nhất, sản phẩm và bài viết được xem nhiều nhất sẽ hiển thị tại đây sau khi hoàn
            tất các bước sau:
          </p>
          <ol class="mt-2 list-decimal space-y-1 pl-5 text-[var(--ui-text)]">
            <li>Tạo property Google Analytics 4 (GA4) cho website.</li>
            <li>
              Đặt <code class="font-semibold break-all">NUXT_PUBLIC_GA_MEASUREMENT_ID</code> ở
              frontend.
            </li>
            <li>
              Đặt <code class="font-semibold break-all">GA4_PROPERTY_ID</code> và
              <code class="font-semibold break-all">GA4_SERVICE_ACCOUNT_JSON</code> ở backend.
            </li>
          </ol>
          <p v-if="disconnected === 'unsupported'" class="mt-2 text-[var(--ui-text-muted)]">
            Backend đang chạy chưa có API thống kê truy cập, cần cập nhật backend trước.
          </p>
        </div>
        <UiButton size="sm" variant="outline" :loading="loading" @click="loadTraffic">
          Kiểm tra lại
        </UiButton>
      </div>
    </UiAlert>

    <UiAlert v-else-if="errorMessage" variant="error" role="alert">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="min-w-0 flex-1 basis-64">Không tải được thống kê truy cập: {{ errorMessage }}</p>
        <UiButton size="sm" variant="outline" @click="loadTraffic">Thử lại</UiButton>
      </div>
    </UiAlert>

    <div
      v-else-if="report"
      class="space-y-6 transition-opacity"
      :class="loading && 'opacity-60'"
      :aria-busy="loading || undefined"
    >
      <UiAlert v-if="isAllZero" variant="info">
        Chưa ghi nhận lượt truy cập nào trong khoảng thời gian này. Nếu vừa kết nối, Google
        Analytics có thể cần 24 đến 48 giờ để dữ liệu bắt đầu hiển thị.
      </UiAlert>

      <div class="grid gap-4 sm:grid-cols-3">
        <DashboardStatTile
          v-for="tile in trafficTiles"
          :key="tile.key"
          :label="tile.label"
          :value="tile.value"
          :hint="tile.hint"
          :change="tile.change"
          :compare-label="compareLabel"
        >
          <template #icon>
            <component :is="tile.icon" class="h-5 w-5" />
          </template>
        </DashboardStatTile>
      </div>

      <UiCard title="Lượt xem trang theo ngày" :description="periodLabel">
        <DashboardTrendChart
          title="Biểu đồ lượt xem trang theo ngày"
          series-label="Lượt xem trang"
          unit="lượt xem"
          secondary-label="Khách truy cập"
          secondary-unit="khách truy cập"
          :points="dailyPoints"
        />
      </UiCard>

      <!-- Không lấy được vị trí (`null`) thì ẩn bản đồ: tô xám cả nước trông như không có khách. -->
      <div class="grid gap-4" :class="report.locations && 'lg:grid-cols-2'">
        <div v-if="report.locations" class="min-w-0">
          <DashboardVisitorMap
            :items="locationRows"
            :description="`${periodLabel} · màu càng đậm càng nhiều khách`"
          />
        </div>
        <div class="min-w-0">
          <DashboardRankList
            title="Khách ở tỉnh/thành nào"
            :description="`${periodLabel} · theo 34 tỉnh/thành hiện nay. Google ước lượng theo địa chỉ mạng, khách dùng 4G/5G có thể bị tính sang tỉnh khác.`"
            :items="locationRows"
            unit="khách"
            secondary-unit="phiên"
            :empty-text="originEmptyText(report.locations)"
          />
        </div>
      </div>

      <DashboardRankList
        wide
        title="Khách đến từ nguồn nào"
        :description="`${periodLabel} · trang hoặc ứng dụng dẫn khách tới website`"
        :items="sourceRows"
        unit="phiên"
        :empty-text="originEmptyText(report.sources)"
      />

      <!-- Số lần khách dùng từng tính năng trên storefront (sự kiện GA4 trong events.ts). -->
      <DashboardRankList
        wide
        title="Tính năng được dùng nhiều nhất"
        :description="`${periodLabel} · số lần khách bấm hoặc dùng từng tính năng trên website`"
        :items="featureRows"
        unit="lượt"
        :empty-text="featureEmptyText"
      />

      <div class="grid gap-4 lg:grid-cols-2">
        <div class="min-w-0">
          <DashboardRankList
            title="Sản phẩm xem nhiều nhất"
            :description="periodLabel"
            :items="pageRows(report.topProducts)"
            empty-text="Chưa có lượt xem sản phẩm nào trong khoảng thời gian này."
          />
        </div>
        <div class="min-w-0">
          <DashboardRankList
            title="Bài viết xem nhiều nhất"
            :description="periodLabel"
            :items="pageRows(report.topBlogs)"
            empty-text="Chưa có lượt xem bài viết nào trong khoảng thời gian này."
          />
        </div>
      </div>
    </div>

    <!-- Số đếm lấy từ các danh sách sẵn có: luôn hiển thị, kể cả khi chưa có số liệu truy cập. -->
    <section aria-label="Số liệu cửa hàng">
      <div v-if="!counts" class="grid grid-cols-2 gap-4 xl:grid-cols-4" role="status">
        <span class="sr-only">Đang tải số liệu cửa hàng…</span>
        <UiSkeleton v-for="index in 4" :key="index" variant="block" class="h-24" />
      </div>
      <div v-else class="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <DashboardStatTile
          v-for="tile in countTiles"
          :key="tile.key"
          size="sm"
          :label="tile.label"
          :value="tile.value"
          :to="tile.to"
          :link-label="tile.linkLabel"
        >
          <template #icon>
            <component :is="tile.icon" class="h-5 w-5" />
          </template>
        </DashboardStatTile>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  Activity,
  Clock,
  Eye,
  Files,
  Newspaper,
  Package,
  PhoneCall,
  UserRound,
  UserRoundCheck,
  Users,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import DashboardRankList from '@/components/admin/dashboard/DashboardRankList.vue'
import DashboardStatTile from '@/components/admin/dashboard/DashboardStatTile.vue'
import DashboardTrendChart from '@/components/admin/dashboard/DashboardTrendChart.vue'
import DashboardVisitorMap from '@/components/admin/dashboard/DashboardVisitorMap.vue'
import { UiAlert, UiButton, UiCard, UiSkeleton } from '@/components/ui'
import { formatLocalDateTime } from '@/lib/dateTime'
import {
  analyticsApi,
  isAnalyticsUnavailable,
  isAnalyticsUnsupported,
} from '@/modules/analytics/api'
import { rankFeatureEvents } from '@/modules/analytics/eventLabels'
import {
  formatCount,
  formatDecimal,
  formatDuration,
  formatFullDate,
  formatPercent,
  periodChange,
} from '@/modules/analytics/helpers'
import { rankLocations, rankSources } from '@/modules/analytics/origins'
import {
  TRAFFIC_RANGE_OPTIONS,
  type TrafficRangeDays,
  type TrafficRankItem,
  type TrafficReport,
  type TrafficTopPage,
} from '@/modules/analytics/types'
import { productApi } from '@/modules/catalog/product/api'
import { blogApi } from '@/modules/content/blog/api'
import { customerApi } from '@/modules/customer/api'
import { orderApi } from '@/modules/sales/order/api'
import { getErrorMessage } from '@/modules/shared/hooks'

interface StoreCounts {
  products: number | null
  blogs: number | null
  customers: number | null
  pendingOrders: number | null
}

const days = ref<TrafficRangeDays>(30)
const report = ref<TrafficReport | null>(null)
const loading = ref(true)
// `unconfigured`: BE báo chưa cấu hình GA4; `unsupported`: BE cũ trả 404 cho API thống kê.
const disconnected = ref<'unconfigured' | 'unsupported' | null>(null)
const errorMessage = ref('')
const counts = ref<StoreCounts | null>(null)
// Chỉ nhận kết quả của lần gọi mới nhất khi người dùng đổi khoảng thời gian liên tục.
let requestId = 0

const showSkeleton = computed(() => loading.value && !report.value && !disconnected.value)

async function loadTraffic() {
  const current = ++requestId
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await analyticsApi.traffic(days.value)
    if (current !== requestId) return
    report.value = result
    disconnected.value = result.configured ? null : 'unconfigured'
  } catch (error) {
    if (current !== requestId) return
    report.value = null
    if (isAnalyticsUnsupported(error)) {
      disconnected.value = 'unsupported'
    } else {
      disconnected.value = null
      errorMessage.value = isAnalyticsUnavailable(error)
        ? 'Google Analytics tạm thời không phản hồi, vui lòng thử lại sau ít phút.'
        : getErrorMessage(error)
    }
  } finally {
    if (current === requestId) loading.value = false
  }
}

// Đọc `total` của các danh sách với `limit` nhỏ; cái nào lỗi thì hiện "—" thay vì chặn cả hàng.
async function loadCounts() {
  const [products, blogs, customers, pendingOrders] = await Promise.allSettled([
    productApi.adminList({ limit: 1 }),
    blogApi.adminList({ limit: 1 }),
    customerApi.list({ limit: 1 }),
    orderApi.adminList({ limit: 1, status: 'PENDING' }),
  ])
  const total = (result: PromiseSettledResult<{ total: number }>) =>
    result.status === 'fulfilled' && Number.isFinite(result.value.total) ? result.value.total : null

  counts.value = {
    products: total(products),
    blogs: total(blogs),
    customers: total(customers),
    pendingOrders: total(pendingOrders),
  }
}

function selectRange(option: TrafficRangeDays) {
  if (option === days.value && report.value && !loading.value) return
  days.value = option
  void loadTraffic()
}

onMounted(() => {
  void loadTraffic()
  void loadCounts()
})

const periodDays = computed(() => report.value?.range.days || days.value)
const periodLabel = computed(() => `${periodDays.value} ngày gần nhất`)
const compareLabel = computed(() => `so với ${periodDays.value} ngày trước đó`)

const rangeText = computed(() => {
  const data = report.value
  if (!data?.range.from || !data.range.to) return `Thống kê ${days.value} ngày gần nhất`
  const updatedAt = data.generatedAt ? formatLocalDateTime(data.generatedAt) : '-'
  const range = `Từ ${formatFullDate(data.range.from)} đến ${formatFullDate(data.range.to)}`
  return updatedAt === '-' ? range : `${range} · cập nhật lúc ${updatedAt}`
})

const isAllZero = computed(() => {
  const data = report.value
  if (!data) return false
  const { views, visitors, sessions } = data.totals
  return !views && !visitors && !sessions && data.daily.every((point) => !point.views)
})

// Trung bình trên mỗi phiên; kỳ không có phiên nào thì là 0.
function perSession(amount: number, sessions: number) {
  return sessions > 0 ? amount / sessions : 0
}

const trafficTiles = computed(() => {
  const data = report.value
  if (!data) return []
  const { totals, previousTotals: previous, engagement, previousEngagement } = data
  // `engagement` là null khi backend không lấy được phần này: hiện "—", không hiện số 0.
  const missing = { value: '—', hint: 'Chưa lấy được số liệu', change: null }
  const stayTime = perSession(engagement?.engagementSeconds ?? 0, totals.sessions)
  const pagesPerSession = perSession(totals.views, totals.sessions)
  return [
    {
      key: 'views',
      label: 'Lượt xem trang',
      value: formatCount(totals.views),
      hint: '',
      change: periodChange(totals.views, previous?.views),
      icon: Eye,
    },
    {
      key: 'visitors',
      label: 'Khách truy cập',
      value: formatCount(totals.visitors),
      hint: '',
      change: periodChange(totals.visitors, previous?.visitors),
      icon: Users,
    },
    {
      key: 'sessions',
      label: 'Phiên truy cập',
      value: formatCount(totals.sessions),
      hint: '',
      change: periodChange(totals.sessions, previous?.sessions),
      icon: Activity,
    },
    {
      key: 'stay-time',
      label: 'Thời gian ở lại',
      icon: Clock,
      ...(engagement
        ? {
            value: formatDuration(stayTime),
            hint: 'trung bình mỗi phiên',
            change: periodChange(
              stayTime,
              previous && previousEngagement
                ? perSession(previousEngagement.engagementSeconds, previous.sessions)
                : null,
            ),
          }
        : missing),
    },
    {
      key: 'returning',
      label: 'Khách quay lại',
      icon: UserRoundCheck,
      ...(engagement
        ? {
            value: formatCount(engagement.returningVisitors),
            hint: totals.visitors
              ? `${formatPercent((engagement.returningVisitors / totals.visitors) * 100)} khách truy cập`
              : '',
            change: periodChange(
              engagement.returningVisitors,
              previousEngagement?.returningVisitors,
            ),
          }
        : missing),
    },
    {
      key: 'pages-per-session',
      label: 'Số trang đã xem',
      value: formatDecimal(pagesPerSession),
      hint: 'trung bình mỗi phiên',
      change: periodChange(
        pagesPerSession,
        previous ? perSession(previous.views, previous.sessions) : null,
      ),
      icon: Files,
    },
  ]
})

const featureRows = computed(() => rankFeatureEvents(report.value?.events ?? []))

const featureEmptyText = computed(() =>
  report.value?.events
    ? 'Chưa ghi nhận thao tác nào trong khoảng thời gian này. Số liệu chỉ có từ ngày website bắt đầu ghi lại thao tác của khách.'
    : 'Chưa lấy được số liệu thao tác của khách. Vui lòng tải lại sau ít phút.',
)

const locationRows = computed(() => rankLocations(report.value?.locations ?? []))
const sourceRows = computed(() => rankSources(report.value?.sources ?? []))

function originEmptyText(rows: unknown[] | null) {
  return rows
    ? 'Chưa ghi nhận phiên truy cập nào trong khoảng thời gian này.'
    : 'Chưa lấy được số liệu này. Vui lòng tải lại sau ít phút.'
}

function pageRows(pages: TrafficTopPage[]): TrafficRankItem[] {
  return pages.map((page, index) => ({
    key: `${index}-${page.slug}`,
    // BE trả `name: null` khi không còn bản ghi ứng với slug: hiện slug thay cho tên.
    label: page.name || page.slug || page.path || 'Không rõ',
    href: page.path,
    count: page.views,
    secondary: page.visitors,
  }))
}

const dailyPoints = computed(() =>
  (report.value?.daily || []).map((point) => ({
    date: point.date,
    value: point.views,
    secondary: point.visitors,
  })),
)

const countTiles = computed(() => {
  const data = counts.value
  const show = (value?: number | null) =>
    value === null || value === undefined ? '—' : formatCount(value)
  return [
    { key: 'products', label: 'Sản phẩm', value: show(data?.products), icon: Package },
    { key: 'blogs', label: 'Bài viết', value: show(data?.blogs), icon: Newspaper },
    { key: 'customers', label: 'Khách hàng', value: show(data?.customers), icon: UserRound },
    {
      key: 'pending',
      label: 'Đơn chờ liên hệ',
      value: show(data?.pendingOrders),
      icon: PhoneCall,
      to: '/admin/orders',
      linkLabel: 'Xem đơn hàng',
    },
  ]
})
</script>
