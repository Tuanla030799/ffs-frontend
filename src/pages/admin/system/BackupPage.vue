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
            <div class="mt-auto">
              <UiButton
                :loading="preparing === item.type"
                :disabled="!summary || preparing !== null"
                @click="download(item.type)"
              >
                {{ item.action }}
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
            Tải lần lượt từng file: mỗi lúc chỉ chạy được một lượt sao lưu. Trình duyệt không hiện
            phần trăm vì dung lượng chưa biết trước.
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
import { computed, onMounted, ref } from 'vue'
import { UiAlert, UiButton, UiCard, UiSkeleton } from '@/components/ui'
import { isNotFoundError } from '@/composables/useNotFoundStatus'
import { useToast } from '@/composables/useToast'
import { formatCount } from '@/modules/analytics/helpers'
import { backupApi } from '@/modules/backup/api'
import type { BackupSummary, BackupType } from '@/modules/backup/types'
import { getErrorMessage } from '@/modules/shared/hooks'
import { ApiError } from '@/types/http'

const toast = useToast()
const summary = ref<BackupSummary | null>(null)
const loading = ref(false)
const errorMessage = ref('')
const preparing = ref<BackupType | null>(null)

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
        'Toàn bộ ảnh đã tải lên, giữ nguyên tên và thư mục. Có thể mất vài phút, không tắt trình duyệt khi đang tải.',
      action: 'Tải ảnh',
    },
  ]
})

async function loadSummary() {
  loading.value = true
  try {
    summary.value = await backupApi.summary()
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

async function download(type: BackupType) {
  preparing.value = type
  try {
    const link = document.createElement('a')
    link.href = await backupApi.downloadUrl(type)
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

onMounted(loadSummary)
</script>
