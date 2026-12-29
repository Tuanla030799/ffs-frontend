<template>
  <CrudShell
    v-model:status="query.status"
    title="Sản phẩm liên kết"
    description="Sản phẩm bán ở nơi khác (Shopee, TikTok Shop...) mà shop giới thiệu để nhận hoa hồng. Dán link tiếp thị liên kết do sàn cấp cho tài khoản của bạn; link sản phẩm thường sẽ không có hoa hồng. Mỗi vị trí trên website hiện tối đa 8 sản phẩm đầu tiên theo thứ tự trong bảng."
    create-label="Thêm sản phẩm liên kết"
    :searchable="false"
    :loading="loading"
    :error="error"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm sản phẩm liên kết' : 'Cập nhật sản phẩm liên kết'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa sản phẩm liên kết ${deleting?.name || ''}?`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-4" @submit.prevent="save">
        <UiInput
          v-model="form.name"
          class="md:col-span-4"
          label="Tên sản phẩm"
          placeholder="VD: Vớ cổ ngắn khử mùi (5 đôi)"
          :maxlength="200"
          required
        />
        <UiInput
          v-model="form.url"
          class="md:col-span-4"
          type="url"
          label="Link tiếp thị liên kết"
          placeholder="https://s.shopee.vn/..."
          :maxlength="2000"
          required
        />
        <UiInput
          v-model="form.merchant"
          class="md:col-span-2"
          label="Nơi bán (tuỳ chọn)"
          placeholder="VD: Shopee"
          :maxlength="60"
        />
        <UiInput
          v-model="form.price"
          type="currency"
          label="Giá tham khảo (tuỳ chọn)"
          placeholder="VD: 59.000"
        />
        <UiSelect v-model="form.status" label="Trạng thái">
          <option value="ACTIVE">Hoạt động</option>
          <option value="INACTIVE">Tạm ẩn</option>
        </UiSelect>
        <UiTextarea
          v-model="form.description"
          class="md:col-span-4"
          label="Mô tả ngắn (tuỳ chọn)"
          :rows="2"
          :maxlength="300"
        />
        <fieldset class="md:col-span-4">
          <legend class="mb-1.5 text-sm font-semibold text-[var(--ui-text)]">Hiện ở</legend>
          <div class="grid gap-1 sm:grid-cols-3">
            <UiCheckbox
              v-for="option in PLACEMENTS"
              :key="option.value"
              :model-value="form.placements.includes(option.value)"
              :label="option.label"
              @update:model-value="togglePlacement(option.value, $event)"
            />
          </div>
        </fieldset>
        <div class="space-y-3 md:col-span-4">
          <FileUpload
            v-model="uploaded"
            scope="admin"
            accept="image/*"
            title="Ảnh sản phẩm (bắt buộc)"
            description="Nên dùng ảnh vuông."
            @uploaded="assignImage"
          />
          <div
            v-if="form.fileId && previewUrl && !uploaded"
            class="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
          >
            <ImagePreview class="w-20" :src="resolveFileUrl(previewUrl)" title="Ảnh sản phẩm" />
            <span class="flex-1 text-sm text-slate-600">
              Ảnh hiện tại (chọn file mới để thay)
            </span>
          </div>
        </div>
        <UiAlert v-if="formError" variant="error" class="md:col-span-4">{{ formError }}</UiAlert>
        <div class="flex justify-end gap-2 md:col-span-4">
          <UiButton native-type="button" variant="secondary" @click="editing = null">
            Hủy
          </UiButton>
          <UiButton native-type="submit" variant="dark" :loading="saving">Lưu</UiButton>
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
      min-width="min-w-[860px]"
      empty-text="Chưa có sản phẩm liên kết."
      sortable
      :sort-disabled="Boolean(sortHint)"
      :sort-busy="sortBusy"
      :sort-handle-label="(row) => row.name"
      @move="handleMove"
    >
      <template #cell-preview="{ row }">
        <ImagePreview
          v-if="row.imageUrl"
          class="w-16"
          :src="resolveFileUrl(row.imageUrl)"
          :title="row.name"
        />
        <span v-else>-</span>
      </template>
      <template #cell-content="{ row }">
        <span class="font-black text-slate-950">{{ row.name }}</span>
        <a
          :href="row.url"
          target="_blank"
          rel="noopener noreferrer"
          class="line-clamp-1 text-xs font-normal break-all text-slate-500 underline"
        >
          {{ row.url }}
        </a>
      </template>
      <template #cell-price="{ row }">
        {{ row.price ? money(row.price) : '-' }}
        <div v-if="row.merchant" class="text-xs font-normal text-slate-500">{{ row.merchant }}</div>
      </template>
      <template #cell-placements="{ row }">{{ placementLabels(row.placements) }}</template>
      <template #cell-status="{ row }">
        <span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span>
      </template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.name" @edit="openEdit(row)" @delete="deleting = row" />
      </template>
    </UiTable>

    <UiPagination
      v-if="total > 0"
      :page="page"
      :total="total"
      :total-pages="totalPages"
      :page-size="Number(query.limit || 50)"
      @update:page="changePage"
    />
  </CrudShell>
</template>

<script setup lang="ts">
import RowActions from '@/components/admin/RowActions.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import FileUpload from '@/components/common/FileUpload.vue'
import ImagePreview from '@/components/common/ImagePreview.vue'
import {
  UiAlert,
  UiButton,
  UiCheckbox,
  UiForm,
  UiInput,
  UiPagination,
  UiSelect,
  UiTable,
  UiTextarea,
} from '@/components/ui'
import { usePageQuery } from '@/composables/usePageQuery'
import { useToast } from '@/composables/useToast'
import { resolveFileUrl } from '@/lib/fileUrl'
import { useRowOrdering } from '@/lib/ordering'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { externalProductApi } from '@/modules/content/external-product/api'
import { getErrorMessage } from '@/modules/shared/hooks'
import { money } from '@/modules/shared/types'
import type {
  ExternalProduct,
  ExternalProductPlacement,
} from '@/modules/content/external-product/types'
import type { UploadedFile } from '@/services/file.service'

const toast = useToast()
const pageQuery = usePageQuery()
const rows = ref<ExternalProduct[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const formError = ref('')
const editing = ref<ExternalProduct | 'new' | null>(null)
const deleting = ref<ExternalProduct | null>(null)
const uploaded = ref<UploadedFile | null>(null)
const previewUrl = ref('')
const total = ref(0)
const totalPages = ref(0)
// Kéo thả sắp xếp cần toàn bộ danh sách trên một trang: tải tối đa 100 dòng (giới hạn của BE).
const query = reactive({ status: '', page: pageQuery.value(), limit: 100 })
const page = computed(() => Number(query.page || 1))
// Bộ lọc trạng thái đã áp cho lần tải gần nhất.
const filtered = ref(false)
// Không gửi sortOrder: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên thứ tự.
const form = reactive({
  name: '',
  description: '',
  url: '',
  merchant: '',
  price: null as number | null,
  fileId: '',
  placements: [] as ExternalProductPlacement[],
  status: 'ACTIVE',
})
const columns = [
  { key: 'preview', label: 'Ảnh', cellAlign: 'center', width: '110px' },
  { key: 'content', label: 'Sản phẩm / link', cellAlign: 'left' },
  { key: 'price', label: 'Giá / nơi bán', cellAlign: 'center', width: '140px' },
  { key: 'placements', label: 'Hiện ở', cellAlign: 'center', width: '160px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '140px' },
  { key: 'actions', label: 'Hành động', cellAlign: 'center', width: '120px' },
] as const
const PLACEMENTS: { value: ExternalProductPlacement; label: string }[] = [
  { value: 'HOME', label: 'Trang chủ' },
  { value: 'PRODUCT', label: 'Trang sản phẩm' },
  { value: 'BLOG', label: 'Bài viết' },
]
const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Hoạt động', INACTIVE: 'Tạm ẩn' }
const { sortBusy, sortHint, handleMove } = useRowOrdering({
  rows,
  total,
  filtered,
  move: externalProductApi.move,
  reload: () => load({ silent: true }),
})

function placementLabels(placements: ExternalProductPlacement[]) {
  return PLACEMENTS.filter((option) => placements.includes(option.value))
    .map((option) => option.label)
    .join(', ')
}

function togglePlacement(placement: ExternalProductPlacement, checked: boolean) {
  form.placements = form.placements.filter((item) => item !== placement)
  if (checked) form.placements.push(placement)
}

function statusLabel(status: string) {
  return STATUS_LABELS[status] || status
}

function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}

function fill(row?: ExternalProduct) {
  Object.assign(form, {
    name: row?.name || '',
    description: row?.description || '',
    url: row?.url || '',
    merchant: row?.merchant || '',
    price: row?.price ?? null,
    fileId: row?.fileId || '',
    // Mặc định chọn cả ba vị trí khi thêm mới.
    placements: row ? [...row.placements] : PLACEMENTS.map((option) => option.value),
    status: row?.status || 'ACTIVE',
  })
  // Ảnh đang lưu; reset ô upload để không còn hiện ảnh vừa chọn ở lần mở trước.
  previewUrl.value = row?.imageUrl || ''
  uploaded.value = null
  formError.value = ''
}

function assignImage(file: UploadedFile) {
  form.fileId = String(file.fileId)
  previewUrl.value = file.url || file.path || ''
}

function openCreate() {
  editing.value = 'new'
  fill()
}

function openEdit(row: ExternalProduct) {
  editing.value = row
  fill(row)
}

async function load(options: { silent?: boolean } = {}) {
  // Tải lại sau khi kéo thả thì không bật "Đang tải..." để bảng không giật.
  if (!options.silent) loading.value = true
  error.value = ''
  const params = { ...query }
  try {
    const data = await externalProductApi.adminList(params)
    rows.value = data.items
    total.value = data.total
    totalPages.value = data.totalPages
    query.page = data.page || query.page
    query.limit = data.limit || query.limit
    filtered.value = Boolean(params.status)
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

function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function validate() {
  if (!form.name.trim()) return 'Vui lòng nhập tên sản phẩm.'
  if (!isHttpsUrl(form.url.trim())) return 'Link phải là địa chỉ đầy đủ, bắt đầu bằng https://.'
  if (!form.placements.length) return 'Vui lòng chọn ít nhất một nơi hiện sản phẩm.'
  if (!form.fileId) return 'Vui lòng chọn ảnh sản phẩm.'
  return ''
}

async function save() {
  if (saving.value) return
  formError.value = validate()
  if (formError.value) return

  saving.value = true
  try {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      url: form.url.trim(),
      merchant: form.merchant.trim() || null,
      price: form.price,
      fileId: form.fileId,
      placements: form.placements,
      status: form.status,
    }
    if (editing.value === 'new') await externalProductApi.create(payload)
    else if (editing.value) await externalProductApi.update(editing.value.id, payload)
    toast.push('Đã lưu sản phẩm liên kết.', 'success', 'Thành công')
    editing.value = null
    await load()
  } catch (e) {
    formError.value = getErrorMessage(e)
  } finally {
    saving.value = false
  }
}

async function confirmRemove() {
  if (!deleting.value) return
  try {
    await externalProductApi.remove(deleting.value.id)
    toast.push('Đã xóa sản phẩm liên kết.', 'success', 'Thành công')
    deleting.value = null
    await load()
  } catch (e) {
    deleting.value = null
    error.value = getErrorMessage(e)
  }
}

onMounted(load)
</script>
