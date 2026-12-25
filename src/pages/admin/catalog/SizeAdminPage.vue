<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý size"
    description="Kích cỡ dùng cho sản phẩm. Kéo biểu tượng ở đầu dòng (hoặc dùng phím mũi tên lên, xuống) để đổi thứ tự hiển thị."
    create-label="Thêm size"
    :loading="loading"
    :error="error"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm size' : 'Cập nhật size'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa size ${deleting?.value || ''}?`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-2" @submit.prevent="save">
        <UiInput v-model="form.value" required placeholder="36" label="Size" />
        <UiInput v-model="form.label" placeholder="36" label="Nhãn hiển thị" />
        <UiSelect v-model="form.status" label="Trạng thái">
          <option value="ACTIVE">Hoạt động</option>
          <option value="INACTIVE">Tạm ẩn</option>
        </UiSelect>
        <div class="flex justify-end gap-2 md:col-span-2">
          <UiButton native-type="button" variant="secondary" @click="editing = null">Hủy</UiButton>
          <UiButton native-type="submit">Lưu</UiButton>
        </div>
      </UiForm>
    </template>

    <p v-if="sortHint" class="text-sm text-slate-500">{{ sortHint }}</p>

    <UiTable
      :columns="columns"
      :rows="rows"
      :loading="loading"
      row-key="id"
      empty-text="Không có size."
      sortable
      :sort-disabled="Boolean(sortHint)"
      :sort-busy="sortBusy"
      :sort-handle-label="(row) => `size ${row.value}`"
      @move="handleMove"
    >
      <template #cell-status="{ row }">{{ statusLabel(row.status) }}</template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.value" @edit="openEdit(row)" @delete="deleting = row" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { UiButton, UiForm, UiInput, UiPagination, UiSelect, UiTable } from '@/components/ui'
import { usePageQuery } from '@/composables/usePageQuery'
import { useRowOrdering } from '@/lib/ordering'
import { sizeApi } from '@/modules/catalog/size/api'
import { getErrorMessage, required } from '@/modules/shared/hooks'
import { masterDataApi } from '@/modules/shared/master-data/api'
import type { ProductSize, ProductSizePayload } from '@/modules/catalog/size/types'

const rows = ref<ProductSize[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
const editing = ref<ProductSize | 'new' | null>(null)
const deleting = ref<ProductSize | null>(null)
const total = ref(0)
const totalPages = ref(0)
// Kéo thả sắp xếp cần toàn bộ danh sách trên một trang: tải tối đa 100 dòng (giới hạn của BE).
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 100 })
const page = computed(() => Number(query.page || 1))
// Bộ lọc đã áp cho lần tải gần nhất (không phải nội dung đang gõ trong ô tìm kiếm).
const filtered = ref(false)
// Không gửi sortOrder: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên thứ tự.
const form = reactive<ProductSizePayload>({ value: '', label: '', status: 'ACTIVE' })
const columns = [
  { key: 'value', label: 'Size', cellAlign: 'left', width: '140px' },
  { key: 'label', label: 'Nhãn', cellAlign: 'left' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '140px' },
  { key: 'actions', label: 'Hành động', cellAlign: 'center', width: '120px' },
] as const
const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Hoạt động', INACTIVE: 'Tạm ẩn' }
const { sortBusy, sortHint, handleMove } = useRowOrdering({
  rows,
  total,
  filtered,
  move: sizeApi.move,
  reload: () => Promise.all([load({ silent: true }), refreshMasterData()]),
})

function statusLabel(status: string) {
  return STATUS_LABELS[status] || status
}
function fill(row?: ProductSize) {
  form.value = row?.value || ''
  form.label = row?.label || row?.value || ''
  form.status = row?.status || 'ACTIVE'
}
function openCreate() {
  editing.value = 'new'
  fill()
}
function openEdit(row: ProductSize) {
  editing.value = row
  fill(row)
}
async function load(options: { silent?: boolean } = {}) {
  // Tải lại sau khi kéo thả thì không bật "Đang tải..." để bảng không giật.
  if (!options.silent) loading.value = true
  error.value = ''
  const params = { ...query }
  try {
    const data = await sizeApi.adminList(params)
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
async function refreshMasterData() {
  await masterDataApi.admin(true).catch(() => null)
}
async function save() {
  const msg = required(form.value, 'Size')
  if (msg) return (error.value = msg)
  try {
    const payload = { ...form, value: form.value.trim(), label: (form.label || form.value).trim() }
    if (editing.value === 'new') await sizeApi.create(payload)
    else if (editing.value) await sizeApi.update(editing.value.id, payload)
    editing.value = null
    await Promise.all([load(), refreshMasterData()])
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  await sizeApi.remove(deleting.value.id)
  deleting.value = null
  await Promise.all([load(), refreshMasterData()])
}
onMounted(load)
</script>
