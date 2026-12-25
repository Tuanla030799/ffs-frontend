<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý danh mục"
    description="Danh mục sản phẩm, hiển thị theo đúng thứ tự trong bảng. Kéo biểu tượng ở đầu dòng (hoặc dùng phím mũi tên lên, xuống) để đổi thứ tự."
    create-label="Thêm danh mục"
    :loading="loading"
    :error="error || masterError"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm danh mục' : 'Cập nhật danh mục'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa danh mục ${deleting?.name || ''}?`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-2" @submit.prevent="save">
        <UiInput
          v-model="form.name"
          class="rounded-xl border border-slate-200 p-3"
          placeholder="Tên danh mục"
          required
          label="Tên danh mục"
        />
        <UiInput
          v-model="form.slug"
          class="rounded-xl border border-slate-200 p-3"
          placeholder="ten-danh-muc"
          required
          label="Slug"
        />
        <UiSelect
          :model-value="form.parentId || ''"
          class="rounded-xl border border-slate-200 p-3"
          label="Danh mục cha"
          @update:model-value="form.parentId = $event || null"
        >
          <option value="">Không có danh mục cha</option>
          <option
            v-for="option in parentOptions"
            :key="option.id"
            :value="option.id"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </option>
        </UiSelect>
        <UiSelect
          v-model="form.status"
          class="rounded-xl border border-slate-200 p-3"
          label="Trạng thái"
        >
          <option v-for="status in commonStatuses" :key="status.value" :value="status.value">
            {{ status.label }}
          </option>
        </UiSelect>
        <UiTextarea
          v-model="form.description"
          class="rounded-xl border border-slate-200 p-3 md:col-span-2"
          placeholder="Mô tả ngắn về danh mục"
          label="Mô tả"
        />
        <div class="flex justify-end gap-2 md:col-span-2">
          <UiButton native-type="button" variant="secondary" @click="editing = null">
            Hủy
          </UiButton>
          <UiButton native-type="submit" variant="dark"> Lưu </UiButton>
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
      min-width="min-w-[760px]"
      empty-text="Không có danh mục."
      sortable
      :sort-disabled="Boolean(sortHint)"
      :sort-busy="sortBusy"
      :sort-handle-label="(row) => `danh mục ${row.name}`"
      @move="handleMove"
    >
      <template #cell-name="{ row }">
        <span class="font-bold text-slate-950">{{ row.name }}</span>
      </template>
      <template #cell-parentId="{ row }">{{ parentName(row.parentId) }}</template>
      <template #cell-status="{ row }"
        ><span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span></template
      >
      <template #cell-actions="{ row }">
        <RowActions :name="row.name" @edit="openEdit(row)" @delete="deleting = row" />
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
import {
  UiButton,
  UiForm,
  UiInput,
  UiPagination,
  UiSelect,
  UiTable,
  UiTextarea,
} from '@/components/ui'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { categoryApi } from '@/modules/catalog/category/api'
import { usePageQuery } from '@/composables/usePageQuery'
import { getErrorMessage } from '@/modules/shared/hooks'
import { useMasterData } from '@/modules/shared/master-data/hooks'
import { useRowOrdering } from '@/lib/ordering'
import { syncAutoSlug } from '@/lib/slug'
import type { Category, CategoryPayload } from '@/modules/catalog/category/types'

const rows = ref<Category[]>([])
const allCategoryRows = ref<Category[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
const editing = ref<Category | 'new' | null>(null)
const deleting = ref<Category | null>(null)
const total = ref(0)
const totalPages = ref(0)
// Kéo thả sắp xếp cần toàn bộ danh sách trên một trang: tải tối đa 100 dòng (giới hạn của BE).
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 100 })
const page = computed(() => Number(query.page || 1))
// Bộ lọc đã áp cho lần tải gần nhất (không phải nội dung đang gõ trong ô tìm kiếm).
const filtered = ref(false)
// Không gửi sortOrder: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên thứ tự.
const form = reactive<CategoryPayload>({
  name: '',
  slug: '',
  parentId: null,
  description: '',
  status: 'ACTIVE',
})
const { data: masterData, error: masterError, load: loadMasterData } = useMasterData('admin')
const commonStatuses = computed(
  () =>
    masterData.value?.commonStatuses || [
      { value: 'ACTIVE', label: 'Hoạt động' },
      { value: 'INACTIVE', label: 'Tạm ẩn' },
    ],
)
const currentCategoryId = computed(() =>
  editing.value && editing.value !== 'new' ? editing.value.id : '',
)
const allCategories = computed(() =>
  allCategoryRows.value.length ? allCategoryRows.value : rows.value,
)
const categoryById = computed(() => new Map(allCategories.value.map((row) => [row.id, row])))
const parentOptions = computed(() => {
  const childrenByParent = new Map<string, Category[]>()
  for (const row of allCategories.value) {
    const parentKey =
      row.parentId && allCategories.value.some((candidate) => candidate.id === row.parentId)
        ? row.parentId
        : ''
    childrenByParent.set(parentKey, [...(childrenByParent.get(parentKey) || []), row])
  }

  for (const children of childrenByParent.values()) {
    children.sort(
      (left, right) =>
        Number(left.sortOrder || 0) - Number(right.sortOrder || 0) ||
        left.name.localeCompare(right.name),
    )
  }

  const options: Array<{ id: string; label: string; disabled: boolean }> = []
  const walk = (parentId: string, depth: number) => {
    for (const row of childrenByParent.get(parentId) || []) {
      options.push({
        id: row.id,
        label: `${'-- '.repeat(depth)}${row.name}`,
        disabled: isCurrentOrDescendant(row.id),
      })
      walk(row.id, depth + 1)
    }
  }

  walk('', 0)
  return options
})
const columns = [
  { key: 'name', label: 'Tên danh mục', cellAlign: 'left', width: '220px' },
  { key: 'slug', label: 'Slug', cellAlign: 'left', width: '180px' },
  { key: 'parentId', label: 'Danh mục cha', cellAlign: 'left', width: '180px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '140px' },
  { key: 'actions', label: 'Hành động', cellAlign: 'center', width: '120px' },
] as const
// Sau khi đổi thứ tự, ô chọn "Danh mục cha" và master data cũng phải theo thứ tự mới.
const { sortBusy, sortHint, handleMove } = useRowOrdering({
  rows,
  total,
  filtered,
  move: categoryApi.move,
  reload: () =>
    Promise.allSettled([load({ silent: true }), loadCategoryOptions(), loadMasterData(true)]),
})

function statusLabel(status: string) {
  return commonStatuses.value.find((item) => item.value === status)?.label || status
}

function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}

function parentName(parentId?: string | null) {
  return parentId ? categoryById.value.get(parentId)?.name || parentId : '-'
}

function isCurrentOrDescendant(categoryId: string) {
  const currentId = currentCategoryId.value
  if (!currentId) return false
  if (categoryId === currentId) return true

  let parentId = categoryById.value.get(categoryId)?.parentId || ''
  const visited = new Set<string>()
  while (parentId && !visited.has(parentId)) {
    if (parentId === currentId) return true
    visited.add(parentId)
    parentId = categoryById.value.get(parentId)?.parentId || ''
  }

  return false
}

function fill(row?: Category) {
  form.name = row?.name || ''
  form.slug = row?.slug || ''
  form.parentId = row?.parentId || null
  form.description = row?.description || ''
  form.status = row?.status || 'ACTIVE'
}

watch(
  () => form.name,
  (name, previousName) => {
    form.slug = syncAutoSlug(form.slug, previousName, name)
  },
)

function openCreate() {
  editing.value = 'new'
  fill()
}

function openEdit(row: Category) {
  editing.value = row
  fill(row)
}

async function load(options: { silent?: boolean } = {}) {
  // Tải lại sau khi kéo thả thì không bật "Đang tải..." để bảng không giật.
  if (!options.silent) loading.value = true
  error.value = ''
  const params = { ...query }
  try {
    const data = await categoryApi.adminList(params)
    rows.value = data.items
    total.value = data.total
    totalPages.value = data.totalPages
    query.page = data.page || query.page
    query.limit = data.limit || query.limit
    filtered.value = Boolean(params.keyword.trim() || params.status)
  } catch (err) {
    error.value = getErrorMessage(err)
  } finally {
    loading.value = false
  }
}

// BE giới hạn limit tối đa 100 (gửi 1000 bị trả 400): lấy lần lượt từng trang để có đủ danh mục.
const CATEGORY_OPTIONS_PAGE_SIZE = 100

async function loadCategoryOptions() {
  const firstPage = await categoryApi.adminList({ page: 1, limit: CATEGORY_OPTIONS_PAGE_SIZE })
  const restPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      categoryApi.adminList({ page: index + 2, limit: CATEGORY_OPTIONS_PAGE_SIZE }),
    ),
  )
  allCategoryRows.value = [firstPage, ...restPages].flatMap((page) => page.items)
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
    if (editing.value === 'new') await categoryApi.create(form)
    else if (editing.value) await categoryApi.update(editing.value.id, form)
    editing.value = null
    await Promise.all([load(), loadCategoryOptions(), loadMasterData(true)])
  } catch (err) {
    error.value = getErrorMessage(err)
  }
}

async function confirmRemove() {
  if (!deleting.value) return
  await categoryApi.remove(deleting.value.id)
  deleting.value = null
  await Promise.all([load(), loadCategoryOptions(), loadMasterData(true)])
}

onMounted(async () => {
  await Promise.allSettled([loadMasterData(), loadCategoryOptions(), load()])
})
</script>
