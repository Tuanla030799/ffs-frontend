<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý landing banner"
    description="Banner hiển thị ở trang chủ theo đúng thứ tự trong bảng, có thể lên lịch theo ngày bắt đầu và kết thúc. Kéo biểu tượng ở đầu dòng (hoặc dùng phím mũi tên lên, xuống) để đổi thứ tự."
    create-label="Thêm banner"
    :loading="loading"
    :error="error || masterError"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm banner' : 'Cập nhật banner'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa banner ${deleting?.title || ''}?`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-3" @submit.prevent="save">
        <UiInput v-model="form.title" placeholder="Tiêu đề banner" required label="Tiêu đề" />
        <UiInput
          v-model="form.subtitle"
          placeholder="Dòng chữ nhỏ dưới tiêu đề"
          label="Tiêu đề phụ"
        />
        <UiSelect v-model="form.status" label="Trạng thái">
          <option v-for="status in commonStatuses" :key="status.value" :value="status.value">
            {{ status.label }}
          </option>
        </UiSelect>
        <UiInput v-model="form.startsAt" type="datetime-local" label="Bắt đầu" />
        <UiInput v-model="form.endsAt" type="datetime-local" label="Kết thúc" />
        <div class="md:col-span-3 md:grid md:grid-cols-2 md:gap-3">
          <div>
            <UiInput
              v-model="form.linkUrl"
              label="Link nút “Buy now” (nút đỏ)"
              :placeholder="DEFAULT_BANNER_BUY_URL"
              :maxlength="1000"
            />
            <p class="mt-1 text-xs text-slate-500">
              Để trống: dẫn tới trang Sản phẩm ({{ DEFAULT_BANNER_BUY_URL }}). Link trong web ghi
              dạng /products?gender=MALE, link ngoài ghi đầy đủ https://…
            </p>
          </div>
          <div class="mt-3 md:mt-0">
            <UiInput
              v-model="form.pdfUrl"
              label="Link nút “Download a PDF” (nút đen)"
              placeholder="https://drive.google.com/…"
              :maxlength="1000"
            />
            <p class="mt-1 text-xs text-slate-500">
              Link file PDF (Google Drive…), mở ở tab mới. Để trống: dùng file PDF mặc định.
            </p>
          </div>
        </div>
        <div class="space-y-3 md:col-span-3">
          <FileUpload
            v-model="uploaded"
            scope="admin"
            accept="image/*"
            title="Ảnh desktop"
            @uploaded="(file) => (form.fileId = String(file.fileId))"
          />
          <div
            v-if="form.fileId && desktopPreviewUrl && !uploaded"
            class="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
          >
            <ImagePreview
              class="w-28"
              :src="resolveFileUrl(desktopPreviewUrl)"
              title="Ảnh desktop"
            />
            <span class="flex-1 text-sm text-slate-600">
              Ảnh desktop hiện tại (chọn file mới để thay)
            </span>
          </div>
        </div>
        <div class="space-y-3 md:col-span-3">
          <FileUpload
            v-model="uploadedMobile"
            scope="admin"
            accept="image/*"
            title="Ảnh mobile (tuỳ chọn)"
            description="Ảnh dọc cho điện thoại, khuyến nghị 1080x1920 (tỉ lệ 9:16). Chữ banner nằm đè lên khoảng 40% phía dưới ảnh, nên chừa trống phần đó với nền sáng. Bỏ trống thì trang chủ tự cắt ảnh desktop."
            @uploaded="assignMobileImage"
          />
          <div
            v-if="form.mobileFileId && mobilePreviewUrl && !uploadedMobile"
            class="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
          >
            <ImagePreview class="w-16" :src="resolveFileUrl(mobilePreviewUrl)" title="Ảnh mobile" />
            <span class="flex-1 text-sm text-slate-600">Ảnh mobile hiện tại</span>
            <UiButton native-type="button" variant="danger" size="sm" @click="clearMobileImage">
              Xóa ảnh mobile
            </UiButton>
          </div>
        </div>
        <div class="flex justify-end gap-2 md:col-span-3">
          <UiButton native-type="button" variant="secondary" @click="editing = null">
            Hủy
          </UiButton>
          <UiButton native-type="submit" variant="dark">Lưu</UiButton>
        </div>
      </UiForm>
    </template>
    <p v-if="sortHint" class="text-sm text-slate-500">{{ sortHint }}</p>

    <UiTable
      :columns="columns"
      :rows="rows"
      :loading="loading"
      density="sm"
      sticky-header
      striped
      row-key="id"
      min-width="min-w-[880px]"
      empty-text="Không có banner."
      sortable
      :sort-disabled="Boolean(sortHint)"
      :sort-busy="sortBusy"
      :sort-handle-label="(row) => `banner ${row.title}`"
      @move="handleMove"
    >
      <template #cell-title="{ row }">
        <span class="font-black text-slate-950">{{ row.title }}</span>
        <div class="text-xs font-normal text-slate-500">
          {{ row.subtitle }}
        </div>
      </template>
      <template #cell-preview="{ row }">
        <ImagePreview
          class="w-20"
          v-if="resolveFileUrl(row.imageUrl)"
          :src="resolveFileUrl(row.imageUrl)"
          :title="row.title"
        />
        <span v-else>-</span>
      </template>
      <template #cell-mobilePreview="{ row }">
        <ImagePreview
          v-if="row.mobileImageUrl"
          class="w-12"
          :src="resolveFileUrl(row.mobileImageUrl)"
          :title="`${row.title} (mobile)`"
        />
        <span v-else class="text-xs text-slate-400">Tự cắt</span>
      </template>
      <template #cell-status="{ row }">
        <span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span>
      </template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.title || undefined" @edit="openEdit(row)" @delete="deleting = row" />
      </template>
    </UiTable>

    <UiPagination
      v-if="total > 0"
      :page="page"
      :total="total"
      :total-pages="totalPages"
      :page-size="Number(query.limit || 20)"
      @update:page="changePage"
    />
  </CrudShell>
</template>

<script setup lang="ts">
import RowActions from '@/components/admin/RowActions.vue'
import { UiButton, UiForm, UiInput, UiPagination, UiSelect, UiTable } from '@/components/ui'
import { computed, onMounted, reactive, ref } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import FileUpload from '@/components/common/FileUpload.vue'
import { usePageQuery } from '@/composables/usePageQuery'
import { bannerApi } from '@/modules/content/banner/api'
import { getErrorMessage } from '@/modules/shared/hooks'
import { useMasterData } from '@/modules/shared/master-data/hooks'
import { resolveFileUrl } from '@/lib/fileUrl'
import { useRowOrdering } from '@/lib/ordering'
import { toBackendDateTime, toDateTimeLocalInput } from '@/lib/dateTime'
import type { LandingBanner, LandingBannerPayload } from '@/modules/content/banner/types'
import type { UploadedFile } from '@/services/file.service'
import ImagePreview from '@/components/common/ImagePreview.vue'
import { DEFAULT_BANNER_BUY_URL } from '@/config/brand'

const rows = ref<LandingBanner[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
const editing = ref<LandingBanner | 'new' | null>(null)
const deleting = ref<LandingBanner | null>(null)
const uploaded = ref<UploadedFile | null>(null)
const uploadedMobile = ref<UploadedFile | null>(null)
const desktopPreviewUrl = ref('')
const mobilePreviewUrl = ref('')
const total = ref(0)
const totalPages = ref(0)
// Kéo thả sắp xếp cần toàn bộ danh sách trên một trang: tải tối đa 100 dòng (giới hạn của BE).
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 100 })
const page = computed(() => Number(query.page || 1))
// Bộ lọc đã áp cho lần tải gần nhất (không phải nội dung đang gõ trong ô tìm kiếm).
const filtered = ref(false)
// Không gửi sortOrder: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên thứ tự.
const form = reactive<LandingBannerPayload>({
  title: '',
  subtitle: '',
  linkUrl: '',
  pdfUrl: '',
  fileId: '',
  mobileFileId: '',
  status: 'ACTIVE',
  startsAt: '',
  endsAt: '',
})
const { data: masterData, error: masterError, load: loadMasterData } = useMasterData('admin')
const commonStatuses = computed(
  () =>
    masterData.value?.commonStatuses || [
      { value: 'ACTIVE', label: 'Hoạt động' },
      { value: 'INACTIVE', label: 'Tạm ẩn' },
    ],
)
const columns = [
  { key: 'title', label: 'Tên', cellAlign: 'left', width: '260px' },
  { key: 'preview', label: 'Ảnh', cellAlign: 'center', width: '130px' },
  { key: 'mobilePreview', label: 'Ảnh mobile', cellAlign: 'center', width: '120px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '140px' },
  { key: 'actions', label: 'Hành động', cellAlign: 'center', width: '120px' },
] as const
const { sortBusy, sortHint, handleMove } = useRowOrdering({
  rows,
  total,
  filtered,
  move: bannerApi.move,
  reload: () => load({ silent: true }),
})

function statusLabel(status: string) {
  return commonStatuses.value.find((item) => item.value === status)?.label || status
}
function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}
function fill(r?: LandingBanner) {
  Object.assign(form, {
    title: r?.title || '',
    subtitle: r?.subtitle || '',
    linkUrl: r?.linkUrl || '',
    pdfUrl: r?.pdfUrl || '',
    fileId: r?.fileId || '',
    mobileFileId: r?.mobileFileId || '',
    status: r?.status || 'ACTIVE',
    startsAt: toDateTimeLocalInput(r?.startsAt),
    endsAt: toDateTimeLocalInput(r?.endsAt),
  })
  // Ảnh đang lưu của banner; reset ô upload để không còn hiện ảnh vừa chọn ở lần mở trước.
  desktopPreviewUrl.value = r?.imageUrl || ''
  mobilePreviewUrl.value = r?.mobileImageUrl || ''
  uploaded.value = null
  uploadedMobile.value = null
}
function assignMobileImage(file: UploadedFile) {
  form.mobileFileId = String(file.fileId)
  mobilePreviewUrl.value = file.url || file.path || ''
}
function clearMobileImage() {
  form.mobileFileId = ''
  mobilePreviewUrl.value = ''
  uploadedMobile.value = null
}
function openCreate() {
  editing.value = 'new'
  fill()
}
function openEdit(r: LandingBanner) {
  editing.value = r
  fill(r)
}
async function load(options: { silent?: boolean } = {}) {
  // Tải lại sau khi kéo thả thì không bật "Đang tải..." để bảng không giật.
  if (!options.silent) loading.value = true
  error.value = ''
  const params = { ...query }
  try {
    const data = await bannerApi.adminList(params)
    rows.value = data.items
    total.value = data.total
    totalPages.value = data.totalPages
    query.page = data.page || query.page
    query.limit = data.limit || query.limit
    filtered.value = Boolean(params.keyword.trim() || params.status)
  } catch (e) {
    error.value = getErrorMessage(e)
  } finally {
    loading.value = false
  }
}
function search() {
  query.page = 1
  void pageQuery.replace(query.page)
  void load()
}
function changePage(nextPage: number) {
  if (loading.value || nextPage === page.value) return
  query.page = nextPage
  void pageQuery.replace(query.page)
  void load()
}
async function save() {
  try {
    const payload = {
      ...form,
      // null để BE xoá ảnh mobile cũ khi admin bấm "Xóa ảnh mobile".
      mobileFileId: form.mobileFileId || null,
      linkUrl: form.linkUrl?.trim() || null,
      pdfUrl: form.pdfUrl?.trim() || null,
      startsAt: toBackendDateTime(form.startsAt || null) || undefined,
      endsAt: toBackendDateTime(form.endsAt || null) || undefined,
    }
    if (editing.value === 'new') await bannerApi.create(payload)
    else if (editing.value) await bannerApi.update(editing.value.id, payload)
    editing.value = null
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  await bannerApi.remove(deleting.value.id)
  deleting.value = null
  await load()
}
onMounted(async () => {
  await Promise.allSettled([loadMasterData(), load()])
})
</script>
