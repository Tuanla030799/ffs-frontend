<template>
  <div class="space-y-6">
    <UiAlert v-if="errorMessage" variant="error" role="alert">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="min-w-0 flex-1 basis-64">{{ errorMessage }}</p>
        <UiButton size="sm" variant="outline" :loading="loading" @click="loadSummary">
          Thử lại
        </UiButton>
      </div>
    </UiAlert>

    <template v-else>
      <UiCard title="Tự động sao lưu lên Google Drive">
        <UiSkeleton v-if="!drive" class="h-16 w-full" />
        <div v-else class="space-y-4 text-sm leading-6">
          <template v-if="drive.configured">
            <div class="flex items-start gap-3">
              <CloudUpload
                class="mt-0.5 h-5 w-5 shrink-0 text-[var(--ui-text-muted)]"
                aria-hidden="true"
              />
              <div class="min-w-0">
                <p class="font-semibold text-[var(--ui-text)]">{{ driveHeadline }}</p>
                <p class="mt-1 text-[var(--ui-text-muted)]">
                  Database tự sao lưu {{ databaseCadence }} (sau {{ drive.databaseHour }} giờ), giữ
                  {{ drive.databaseRetention }} bản gần nhất. Ảnh mỗi tháng một file, tải lên khi
                  tháng đó kết thúc.
                </p>
                <p v-if="nextDatabaseDay" class="mt-1 text-[var(--ui-text-muted)]">
                  Bản database tự động kế tiếp: {{ nextDatabaseDay }}.
                </p>
                <p v-if="dataSize" class="mt-1 text-[var(--ui-text-muted)]">{{ dataSize }}</p>
              </div>
            </div>

            <UiAlert v-if="driveStale" variant="warning">{{ driveStale }}</UiAlert>
            <UiAlert v-if="drive.lastRun && !drive.lastRun.ok" variant="error" role="alert">
              {{ drive.lastRun.message }}
            </UiAlert>

            <div class="flex flex-wrap items-center gap-2 text-base">
              <UiButton :loading="drive.running || startingDrive" @click="runDrive">
                {{ drive.running ? 'Đang sao lưu lên Drive' : 'Sao lưu lên Drive ngay' }}
              </UiButton>
              <NuxtLink
                v-if="drive.folderUrl"
                :to="drive.folderUrl"
                external
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-10 items-center rounded-[var(--ui-radius-md)] px-3 text-sm font-semibold text-[var(--ui-primary)] underline-offset-4 hover:underline focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)] focus-visible:outline-none"
              >
                Mở thư mục trên Drive
              </NuxtLink>
            </div>
            <p v-if="drive.running" class="text-[var(--ui-text-muted)]" aria-live="polite">
              Lượt sao lưu chạy ở máy chủ, có thể mất vài phút. Bạn có thể rời trang này, kết quả sẽ
              được báo về nhóm Telegram.
            </p>
          </template>
          <template v-else>
            <p class="font-semibold text-[var(--ui-text)]">Chưa kết nối Google Drive</p>
            <p class="text-[var(--ui-text-muted)]">
              Khi đã kết nối, hệ thống tự sao lưu database mỗi tuần và ảnh mỗi tháng lên Google
              Drive của shop, không cần ai nhớ bấm. Cách kết nối (cấp quyền một lần bằng tài khoản
              Google) nằm trong tài liệu deploy của backend, mục sao lưu lên Google Drive.
            </p>
          </template>
        </div>
      </UiCard>

      <section v-if="drive?.configured || runs.length" class="space-y-3">
        <h2 class="text-base font-semibold text-[var(--ui-text)]">Lịch sử sao lưu</h2>
        <UiTable
          :columns="runColumns"
          :rows="runs"
          :loading="runsLoading"
          density="sm"
          striped
          row-key="id"
          aria-label="Lịch sử sao lưu lên Google Drive"
          empty-text="Chưa có lượt sao lưu nào."
        >
          <template #cell-startedAt="{ row }">
            <span class="whitespace-nowrap text-[var(--ui-text)]">
              {{ formatLocalDateTime(row.startedAt) }}
            </span>
          </template>
          <template #cell-trigger="{ row }">
            <p class="text-[var(--ui-text)]">
              {{ row.trigger === 'MANUAL' ? 'Sao lưu tay' : 'Tự sao lưu' }}
            </p>
            <p
              v-if="row.requestedBy"
              class="text-xs [overflow-wrap:anywhere] text-[var(--ui-text-muted)]"
            >
              {{ row.requestedBy }}
            </p>
          </template>
          <template #cell-status="{ row }">
            <span class="whitespace-nowrap">
              <UiBadge :variant="runStatus(row).variant" :label="runStatus(row).label" />
            </span>
          </template>
          <template #cell-files="{ row }">
            <template v-if="row.files.length">
              <p class="text-[var(--ui-text)]">
                {{ formatCount(row.files.length) }} file, {{ formatSize(row.totalBytes) }}
              </p>
              <ul class="text-xs text-[var(--ui-text-muted)]">
                <li v-for="file in row.files" :key="file.name" class="break-all">
                  {{ file.name }} ({{ formatSize(file.sizeBytes) }})
                </li>
              </ul>
            </template>
            <span v-else class="text-[var(--ui-text-muted)]">-</span>
          </template>
          <template #cell-duration="{ row }">
            <span class="whitespace-nowrap text-[var(--ui-text)]">{{ runDuration(row) }}</span>
          </template>
          <template #cell-message="{ row }">
            <span v-if="row.status === 'FAILED'" class="text-[var(--ui-text)]">
              {{ row.message }}
            </span>
            <span v-else class="text-[var(--ui-text-muted)]">-</span>
          </template>
        </UiTable>
        <UiPagination
          v-if="runsTotal > RUNS_PAGE_SIZE"
          :page="runsPage"
          :total="runsTotal"
          :total-pages="runsTotalPages"
          :page-size="RUNS_PAGE_SIZE"
          @update:page="loadRuns"
        />
      </section>

      <UiCard title="Cần biết khi sao lưu">
        <ul class="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--ui-text-muted)]">
          <li>
            Bản sao nằm trong thư mục sao lưu trên Google Drive của shop: thư mục
            <code class="font-semibold">Database</code> mỗi lượt sao lưu một file, thư mục
            <code class="font-semibold">Ảnh</code> mỗi tháng một file. Muốn giữ thêm một bản ở máy
            thì mở thư mục trên Drive và tải file về. Đừng đổi tên các thư mục này.
          </li>
          <li>
            Database chỉ lưu đường dẫn ảnh, không chứa ảnh: khi khôi phục cần cả file database và
            các file ảnh.
          </li>
          <li>
            "Sao lưu lên Drive ngay" tạo thêm một bản database mới và bản ảnh của tháng này tính đến
            hôm nay. Nên bấm trước mỗi lần thay đổi lớn.
          </li>
          <li>
            Bản sao lưu chứa thông tin khách hàng, đơn hàng và tài khoản quản trị. Không chia sẻ thư
            mục này cho người khác và nên bật xác minh 2 bước cho tài khoản Google.
          </li>
          <li>
            Cách khôi phục nằm trong file
            <code class="font-semibold break-all">HUONG-DAN-KHOI-PHUC.txt</code> của mỗi bản sao.
            Việc này ghi đè dữ liệu đang chạy nên không có nút bấm ở đây.
          </li>
        </ul>
      </UiCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { CloudUpload } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiPagination,
  UiSkeleton,
  UiTable,
} from '@/components/ui'
import { isNotFoundError } from '@/composables/useNotFoundStatus'
import { useToast } from '@/composables/useToast'
import { formatLocalDateTime } from '@/lib/dateTime'
import { formatCount } from '@/modules/analytics/helpers'
import { backupApi } from '@/modules/backup/api'
import type { BackupDriveRunRecord, BackupDriveStatus, BackupSummary } from '@/modules/backup/types'
import { getErrorMessage } from '@/modules/shared/hooks'
import { ApiError } from '@/types/http'

const DRIVE_POLL_MS = 4000
const RUNS_PAGE_SIZE = 10
const OUTDATED_BACKEND =
  'Backend đang chạy chưa có chức năng sao lưu lên Google Drive, cần cập nhật backend trước.'

const toast = useToast()
const summary = ref<BackupSummary | null>(null)
const loading = ref(false)
const errorMessage = ref('')

const sizeFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024 * 1024) return `${sizeFormat.format(bytes / 1024 / 1024 / 1024)} GB`
  if (bytes >= 1024 * 1024) return `${sizeFormat.format(bytes / 1024 / 1024)} MB`
  return `${formatCount(Math.max(1, Math.round(bytes / 1024)))} KB`
}

// Lượng dữ liệu đang có, để ước lượng dung lượng Drive cần dùng.
const dataSize = computed(() => {
  const data = summary.value
  if (!data) return ''
  const images = data.images
    ? `${formatCount(data.images)} ảnh (khoảng ${formatSize(data.imageBytes)})`
    : 'chưa có ảnh nào'
  return `Dữ liệu hiện có: ${formatCount(data.documents)} bản ghi database, ${images}.`
})

// --- Trạng thái Google Drive ---
const drive = ref<BackupDriveStatus | null>(null)
const startingDrive = ref(false)
let drivePoll: number | undefined

const driveHeadline = computed(() => {
  const run = drive.value?.lastRun
  if (drive.value?.running) return 'Đang sao lưu lên Google Drive...'
  if (!run) return 'Đã kết nối, chưa có lượt sao lưu nào.'
  const when = formatLocalDateTime(run.finishedAt ?? run.startedAt)
  const kind = run.trigger === 'MANUAL' ? 'sao lưu tay' : 'tự sao lưu'
  return run.ok
    ? `Lần gần nhất: ${when} (${kind}), đã lưu ${formatCount(run.files.length)} file.`
    : `Lần gần nhất: ${when} (${kind}), bị lỗi.`
})

const databaseInterval = computed(() => Math.max(1, drive.value?.databaseIntervalDays ?? 7))

const databaseCadence = computed(() => {
  const days = databaseInterval.value
  if (days === 1) return 'mỗi ngày'
  return days === 7 ? 'mỗi tuần một lần' : `${days} ngày một lần`
})

// Ngày (giờ Việt Nam) của bản database gần nhất, tính bằng mili giây.
function shopDayTime(day: string) {
  return new Date(`${day}T00:00:00+07:00`).getTime()
}

// Lượt tự động kế tiếp tính từ bản gần nhất, kể cả bản bấm tay.
const nextDatabaseDay = computed(() => {
  const day = drive.value?.lastDatabaseDay
  if (!drive.value?.configured || !day) return ''
  const next = new Date(shopDayTime(day) + databaseInterval.value * 86_400_000)
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(next)
})

// Quá hạn hai ngày mà chưa có bản database mới là job đang không chạy được.
const driveStale = computed(() => {
  const day = drive.value?.lastDatabaseDay
  if (!drive.value?.configured || drive.value.running || !day) return ''
  const days = Math.floor((Date.now() - shopDayTime(day)) / 86_400_000)
  if (days < databaseInterval.value + 2) return ''
  const [year, month, date] = day.split('-')
  return `Database chưa có bản sao mới trên Drive từ ngày ${date}/${month}/${year}. Hãy thử bấm "Sao lưu lên Drive ngay" và xem thông báo lỗi.`
})

function setDrive(status: BackupDriveStatus) {
  const wasRunning = drive.value?.running
  drive.value = status
  if (status.running) {
    if (drivePoll === undefined) drivePoll = window.setInterval(pollDrive, DRIVE_POLL_MS)
    // Lượt vừa bắt đầu đã có dòng "Đang chạy" trong lịch sử.
    if (!wasRunning) void loadRuns(1, true)
    return
  }
  stopDrivePoll()
  // Chỉ báo kết quả của lượt vừa theo dõi xong, không báo lại kết quả cũ khi mở trang.
  if (wasRunning) {
    void loadRuns(1, true)
    if (status.lastRun) {
      toast.push(
        status.lastRun.message,
        status.lastRun.ok ? 'success' : 'error',
        status.lastRun.ok ? 'Đã sao lưu lên Google Drive' : 'Sao lưu lên Google Drive bị lỗi',
      )
    }
  }
}

function stopDrivePoll() {
  if (drivePoll !== undefined) window.clearInterval(drivePoll)
  drivePoll = undefined
}

async function pollDrive() {
  try {
    setDrive(await backupApi.driveStatus())
  } catch {
    // Mất mạng thoáng qua: giữ trạng thái đang hiện, lượt hỏi sau sẽ cập nhật.
  }
}

async function runDrive() {
  startingDrive.value = true
  try {
    setDrive(await backupApi.runDrive())
  } catch (error) {
    toast.push(getErrorMessage(error), 'error', 'Chưa bắt đầu được lượt sao lưu')
    // Thường là do một lượt khác đang chạy: lấy lại trạng thái để nút hiện đúng.
    await pollDrive()
  } finally {
    startingDrive.value = false
  }
}

// --- Lịch sử: mỗi lượt sao lưu một dòng ---
// Cột nào cũng có bề rộng tối thiểu: màn hình hẹp thì bảng cuộn ngang, không bóp chữ thành từng dòng.
const runColumns = [
  { key: 'startedAt', label: 'Thời gian', align: 'left', width: '160px' },
  { key: 'trigger', label: 'Loại', align: 'left', width: '190px' },
  { key: 'status', label: 'Trạng thái', align: 'left', width: '130px' },
  { key: 'files', label: 'File đã lưu', align: 'left', width: '260px' },
  { key: 'duration', label: 'Thời lượng', align: 'left', width: '120px' },
  { key: 'message', label: 'Ghi chú', align: 'left', width: '220px' },
] as const

const runs = ref<BackupDriveRunRecord[]>([])
const runsPage = ref(1)
const runsTotal = ref(0)
const runsTotalPages = ref(0)
const runsLoading = ref(false)
// Chỉ nhận kết quả của lượt gọi mới nhất (đổi trang nhanh, hoặc lượt tự làm mới về sau).
let runsRequest = 0

// `quiet`: làm mới ngầm khi một lượt sao lưu bắt đầu hoặc kết thúc, không hiện trạng thái đang tải.
async function loadRuns(page = runsPage.value, quiet = false) {
  const request = ++runsRequest
  if (!quiet) runsLoading.value = true
  try {
    const result = await backupApi.driveRuns(page, RUNS_PAGE_SIZE)
    if (request !== runsRequest) return
    runs.value = result.items
    runsPage.value = result.page
    runsTotal.value = result.total
    runsTotalPages.value = result.totalPages
  } catch (error) {
    if (request === runsRequest && !quiet) {
      toast.push(getErrorMessage(error), 'error', 'Chưa tải được lịch sử sao lưu')
    }
  } finally {
    if (request === runsRequest) runsLoading.value = false
  }
}

function runStatus(run: BackupDriveRunRecord) {
  if (run.status === 'SUCCESS') return { label: 'Thành công', variant: 'success' as const }
  if (run.status === 'FAILED') return { label: 'Lỗi', variant: 'danger' as const }
  return { label: 'Đang chạy', variant: 'primary' as const }
}

function runDuration(run: BackupDriveRunRecord) {
  if (!run.finishedAt) return '-'
  const seconds = Math.max(
    0,
    Math.round((new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000),
  )
  if (seconds < 60) return `${seconds} giây`
  return `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`
}

async function loadSummary() {
  loading.value = true
  try {
    const data = await backupApi.summary()
    if (!data.drive) {
      errorMessage.value = OUTDATED_BACKEND
      return
    }
    summary.value = data
    errorMessage.value = ''
    setDrive(data.drive)
    void loadRuns(1)
  } catch (error) {
    // 404 = bản backend đang chạy chưa có chức năng sao lưu.
    if (isNotFoundError(error)) {
      errorMessage.value = OUTDATED_BACKEND
    } else if (error instanceof ApiError && error.status === 403) {
      errorMessage.value = 'Chỉ tài khoản Quản trị viên được sao lưu dữ liệu.'
    } else {
      errorMessage.value = getErrorMessage(error)
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadSummary)
onBeforeUnmount(stopDrivePoll)
</script>
