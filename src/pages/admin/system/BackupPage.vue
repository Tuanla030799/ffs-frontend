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
      <UiAlert variant="warning">
        Bản sao lưu chứa thông tin khách hàng, đơn hàng và tài khoản quản trị. Hãy cất ở nơi riêng
        tư (ổ cứng ngoài, Google Drive cá nhân) và không gửi cho người khác.
      </UiAlert>

      <div class="grid gap-4 lg:grid-cols-2">
        <UiCard v-for="item in items" :key="item.type" :title="item.title">
          <div class="flex h-full flex-col gap-4">
            <div class="flex items-start gap-3">
              <component
                :is="item.icon"
                class="mt-0.5 h-5 w-5 shrink-0 text-[var(--ui-text-muted)]"
                aria-hidden="true"
              />
              <div class="min-w-0 text-sm leading-6">
                <UiSkeleton v-if="!summary" class="h-6 w-48" />
                <p v-else class="font-semibold text-[var(--ui-text)]">{{ item.size }}</p>
                <p class="mt-1 text-[var(--ui-text-muted)]">{{ item.description }}</p>
              </div>
            </div>
            <UiSelect
              v-if="item.type === 'IMAGES' && imageMonths.length"
              v-model="imageScope"
              label="Phạm vi tải"
              :disabled="preparing !== null"
            >
              <option value="">Toàn bộ ảnh</option>
              <option v-for="month in imageMonths" :key="month.month" :value="month.month">
                {{ monthOptionLabel(month) }}
              </option>
            </UiSelect>
            <div
              v-if="item.type === 'IMAGES' && imageJob"
              class="space-y-2 text-sm text-[var(--ui-text-muted)]"
            >
              <div
                class="h-2 overflow-hidden rounded-full bg-[var(--ui-border)]"
                role="progressbar"
                aria-label="Tiến độ tải ảnh"
                aria-valuemin="0"
                :aria-valuemax="imageJob.total"
                :aria-valuenow="imageJob.done"
              >
                <div
                  class="h-full rounded-full bg-[var(--ui-primary)] transition-[width] duration-200"
                  :style="{ width: `${imagePercent}%` }"
                />
              </div>
              <p aria-live="polite">
                Đã lấy {{ formatCount(imageJob.done) }} / {{ formatCount(imageJob.total) }} ảnh ({{
                  formatMegabytes(imageJob.bytes)
                }}). Giữ trang này mở cho tới khi xong.
              </p>
            </div>
            <div class="mt-auto flex flex-wrap gap-2">
              <UiButton
                :loading="preparing === item.type"
                :disabled="!summary || preparing !== null"
                @click="download(item.type)"
              >
                {{ item.action }}
              </UiButton>
              <UiButton
                v-if="item.type === 'IMAGES' && imageJob"
                variant="outline"
                @click="cancelImages"
              >
                Huỷ
              </UiButton>
            </div>
          </div>
        </UiCard>
      </div>

      <UiCard title="Cần biết khi sao lưu">
        <ul class="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--ui-text-muted)]">
          <li>
            Nên tải cả hai file, khoảng mỗi tuần một lần và trước mỗi lần thay đổi lớn. Database chỉ
            lưu đường dẫn ảnh, không chứa ảnh.
          </li>
          <li>
            Ảnh có thể tải theo từng tháng: bản của một tháng chỉ gồm ảnh tải lên trong tháng đó.
            Ảnh của tháng cũ không đổi, nên sau một lần tải toàn bộ chỉ cần tải thêm tháng mới.
          </li>
          <li>
            Tải lần lượt từng file. Ảnh được lấy thẳng từ Cloudflare và đóng gói ngay trong trình
            duyệt, nên file ảnh chỉ xuất hiện ở mục tải xuống sau khi đã lấy xong toàn bộ ảnh.
          </li>
          <li>
            Bản sao đầy đủ luôn có file
            <code class="font-semibold">manifest.json</code> bên trong. File zip không mở được nghĩa
            là lượt tải bị ngắt giữa chừng, hãy tải lại.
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
import { Database, Images } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { UiAlert, UiButton, UiCard, UiSelect, UiSkeleton } from '@/components/ui'
import { isNotFoundError } from '@/composables/useNotFoundStatus'
import { useToast } from '@/composables/useToast'
import { formatCount } from '@/modules/analytics/helpers'
import { backupApi } from '@/modules/backup/api'
import {
  buildImageBackup,
  DirectDownloadUnavailableError,
  type ImageBackupProgress,
} from '@/modules/backup/imageArchive'
import type {
  BackupImageList,
  BackupImageMonth,
  BackupSummary,
  BackupType,
} from '@/modules/backup/types'
import { getErrorMessage } from '@/modules/shared/hooks'
import { ApiError } from '@/types/http'

const toast = useToast()
const summary = ref<BackupSummary | null>(null)
const loading = ref(false)
const errorMessage = ref('')
const preparing = ref<BackupType | null>(null)
// Có giá trị khi trang đang tự lấy ảnh từ Cloudflare và đóng ZIP.
const imageJob = ref<ImageBackupProgress | null>(null)
let imageAbort: AbortController | null = null
// Tháng (yyyy-MM) được chọn để chỉ tải ảnh của tháng đó; rỗng là toàn bộ ảnh.
const imageScope = ref('')

const imageMonths = computed(() => summary.value?.imageMonths ?? [])
const selectedMonth = computed(() =>
  imageMonths.value.find((month) => month.month === imageScope.value),
)

// 2026-12 -> 12/2026
function monthLabel(month: string) {
  return `${month.slice(5)}/${month.slice(0, 4)}`
}

function monthOptionLabel(month: BackupImageMonth) {
  return `Tháng ${monthLabel(month.month)} (${formatCount(month.images)} ảnh, ${formatMegabytes(month.imageBytes)})`
}

const imagePercent = computed(() => {
  const job = imageJob.value
  return job?.total ? Math.round((job.done / job.total) * 100) : 0
})

function formatMegabytes(bytes: number) {
  return `${formatCount(Math.max(1, bytes / 1024 / 1024))} MB`
}

const items = computed(() => {
  const data = summary.value
  return [
    {
      type: 'DATABASE' as const,
      title: 'Database',
      icon: Database,
      size: data
        ? `${formatCount(data.documents)} bản ghi trong ${formatCount(data.collections)} bảng`
        : '',
      description:
        'Sản phẩm, đơn hàng, khách hàng, bài viết và mọi nội dung khác. Thường tải xong trong vài giây.',
      action: 'Tải database',
    },
    {
      type: 'IMAGES' as const,
      title: 'Ảnh',
      icon: Images,
      size: data
        ? data.images
          ? `${formatCount(data.images)} ảnh, khoảng ${formatMegabytes(data.imageBytes)}`
          : 'Chưa có ảnh nào'
        : '',
      description:
        'Ảnh đã tải lên, giữ nguyên tên và thư mục. Tải toàn bộ, hoặc chỉ ảnh của một tháng khi các tháng trước đã có bản sao. Có thể mất vài phút, không đóng trang này khi đang tải.',
      action: selectedMonth.value
        ? `Tải ảnh tháng ${monthLabel(selectedMonth.value.month)}`
        : 'Tải ảnh',
    },
  ]
})

async function loadSummary() {
  loading.value = true
  try {
    summary.value = await backupApi.summary()
    // Tháng đang chọn có thể không còn ảnh sau khi tải lại số liệu.
    if (!selectedMonth.value) imageScope.value = ''
    errorMessage.value = ''
  } catch (error) {
    // 404 = bản backend đang chạy chưa có chức năng sao lưu.
    if (isNotFoundError(error)) {
      errorMessage.value =
        'Backend đang chạy chưa có chức năng sao lưu, cần cập nhật backend trước.'
    } else if (error instanceof ApiError && error.status === 403) {
      errorMessage.value = 'Chỉ tài khoản Quản trị viên được sao lưu dữ liệu.'
    } else {
      errorMessage.value = getErrorMessage(error)
    }
  } finally {
    loading.value = false
  }
}

function download(type: BackupType) {
  return type === 'IMAGES' ? downloadImages() : downloadFromServer(type)
}

// Backend tự tạo file ZIP và trình duyệt tải thẳng file đó.
async function downloadFromServer(type: BackupType, month?: string) {
  preparing.value = type
  try {
    const link = document.createElement('a')
    link.href = await backupApi.downloadUrl(type, month)
    document.body.append(link)
    link.click()
    link.remove()
    toast.push('Theo dõi tiến độ ở mục tải xuống của trình duyệt.', 'success', 'Đã bắt đầu tải')
  } catch (error) {
    toast.push(getErrorMessage(error), 'error', 'Chưa tải được bản sao lưu')
  } finally {
    preparing.value = null
  }
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // Trình duyệt cần URL còn sống cho tới khi bắt đầu ghi file.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function backupTimestamp() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
}

// Ảnh: trang tự lấy thẳng từ Cloudflare (nhanh hơn nhiều so với đi vòng qua backend). Khi trình duyệt
// không đọc được ảnh (bucket chưa cấu hình CORS) hoặc backend chưa có API danh sách ảnh thì quay về
// cách tải qua backend.
async function downloadImages() {
  preparing.value = 'IMAGES'
  // Giữ lại lựa chọn lúc bấm nút: lượt tải dài, không để việc đổi ô chọn giữa chừng làm lệch tên file.
  const month = selectedMonth.value?.month
  let list: BackupImageList
  try {
    list = await backupApi.imageList(month)
  } catch (error) {
    if (isNotFoundError(error)) return downloadFromServer('IMAGES', month)
    toast.push(getErrorMessage(error), 'error', 'Chưa tải được bản sao lưu')
    preparing.value = null
    return
  }
  if (!list.files.length) {
    toast.push(
      month ? `Tháng ${monthLabel(month)} không có ảnh nào.` : 'Chưa có ảnh nào để sao lưu.',
      'info',
    )
    preparing.value = null
    return
  }

  const stamp = backupTimestamp()
  imageAbort = new AbortController()
  imageJob.value = { total: list.files.length, done: 0, bytes: 0 }
  window.addEventListener('beforeunload', warnBeforeLeaving)
  let useServer = false
  try {
    const result = await buildImageBackup(list, {
      signal: imageAbort.signal,
      onProgress: (progress) => {
        imageJob.value = progress
      },
      onPart: (blob, part, last) => {
        const suffix = last && part === 1 ? '' : `-phan-${part}`
        const scope = month ? `thang-${month}-` : ''
        saveBlob(blob, `thepocketshoes-images-${scope}${stamp}${suffix}.zip`)
      },
    })
    const skipped = result.missing.length + result.failed.length
    const files = result.parts > 1 ? ` trong ${result.parts} file` : ''
    toast.push(
      skipped
        ? `Đã lưu ${formatCount(result.images)} ảnh${files}. ${formatCount(skipped)} ảnh không lấy được, xem ANH-BI-THIEU.txt trong file zip.`
        : `Đã lưu ${formatCount(result.images)} ảnh${files} (${formatMegabytes(result.bytes)}).`,
      skipped ? 'warning' : 'success',
      month ? `Đã tạo bản sao lưu ảnh tháng ${monthLabel(month)}` : 'Đã tạo bản sao lưu ảnh',
    )
  } catch (error) {
    if (error instanceof DirectDownloadUnavailableError) {
      useServer = true
    } else if (imageAbort?.signal.aborted) {
      toast.push('Đã huỷ, chưa có file nào được lưu.', 'info', 'Đã huỷ tải ảnh')
    } else {
      toast.push(getErrorMessage(error), 'error', 'Chưa tải được bản sao lưu')
    }
  } finally {
    window.removeEventListener('beforeunload', warnBeforeLeaving)
    imageJob.value = null
    imageAbort = null
    preparing.value = null
  }

  if (useServer) {
    toast.push(
      'Kho ảnh chưa cho phép trang này đọc trực tiếp (thiếu cấu hình CORS), nên chuyển sang tải qua backend, sẽ chậm hơn.',
      'warning',
      'Không tải thẳng được từ Cloudflare',
    )
    await downloadFromServer('IMAGES', month)
  }
}

function cancelImages() {
  imageAbort?.abort()
}

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault()
}

onMounted(loadSummary)
onBeforeUnmount(() => {
  imageAbort?.abort()
  window.removeEventListener('beforeunload', warnBeforeLeaving)
})
</script>
