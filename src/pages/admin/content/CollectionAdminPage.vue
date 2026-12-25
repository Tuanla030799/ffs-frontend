<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý bộ sưu tập"
    description="Bộ sưu tập sản phẩm hiển thị trên trang bán hàng theo đúng thứ tự trong bảng. Kéo biểu tượng ở đầu dòng (hoặc dùng phím mũi tên lên, xuống) để đổi thứ tự."
    create-label="Thêm bộ sưu tập"
    :loading="loading"
    :error="error || masterError"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm bộ sưu tập' : 'Cập nhật bộ sưu tập'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa bộ sưu tập ${deleting?.name || ''}?`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="space-y-5" @submit.prevent="save">
        <p v-if="notice" class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">
          {{ notice }}
        </p>
        <div class="grid gap-3 md:grid-cols-3">
          <UiInput v-model="form.name" placeholder="Tên bộ sưu tập" required label="Tên" />
          <UiInput v-model="form.slug" placeholder="Tự tạo từ tên nếu bỏ trống" label="Slug" />
          <UiSelect v-model="form.status" label="Trạng thái">
            <option v-for="status in commonStatuses" :key="status.value" :value="status.value">
              {{ status.label }}
            </option>
          </UiSelect>
          <UiTextarea
            v-model="form.excerpt"
            class="md:col-span-3"
            placeholder="Một hai câu giới thiệu bộ sưu tập"
            label="Mô tả ngắn"
          />
          <div class="md:col-span-3">
            <RichTextEditorField
              v-model="form.descriptionHtml"
              title="Nội dung bộ sưu tập"
              description="Nội dung chi tiết về bộ sưu tập, có thể gồm chữ, hình ảnh,..."
              placeholder="Viết mô tả bộ sưu tập..."
            />
          </div>
          <div class="md:col-span-3">
            <FileUpload
              v-model="uploaded"
              scope="admin"
              accept="image/*"
              title="Thêm ảnh bìa"
              description="Ảnh đại diện cho bộ sưu tập, hiển thị ở trang danh sách và chi tiết bộ sưu tập."
              trigger-text="Thêm ảnh"
              @uploaded="assignCoverImage"
            />
            <div
              v-if="form.fileId || coverPreviewUrl"
              class="mt-3 grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[104px_minmax(0,1fr)]"
            >
              <ImagePreview
                :src="coverPreviewUrl"
                :alt="form.name || 'Ảnh bìa bộ sưu tập'"
                :title="form.name || 'Ảnh bìa bộ sưu tập'"
              />
              <div class="space-y-2">
                <UiInput :model-value="form.fileId" label="Mã file" readonly />
                <div class="flex justify-end">
                  <UiButton
                    native-type="button"
                    variant="danger"
                    size="sm"
                    @click="clearCoverImage"
                  >
                    Xóa
                  </UiButton>
                </div>
              </div>
            </div>
          </div>
        </div>

        <section class="rounded-2xl border border-slate-200 p-4">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 class="font-black">Sản phẩm</h3>
            <UiButton native-type="button" variant="outline" size="sm" @click="addProduct">
              + Thêm sản phẩm
            </UiButton>
          </div>
          <div class="grid gap-2">
            <div
              v-for="(item, index) in form.products"
              :key="index"
              class="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-[1fr_140px_auto]"
            >
              <AsyncSelect
                v-model="item.productId"
                label="Chọn sản phẩm"
                placeholder="Chọn sản phẩm"
                search-placeholder="Tìm sản phẩm..."
                :page-size="20"
                :selected-options="selectedProductOptions"
                :fetch-options="fetchProductOptions"
                @selected="rememberSelectedProduct"
              />
              <UiInput v-model.number="item.sortOrder" placeholder="0" label="Thứ tự sắp xếp" />
              <UiButton
                native-type="button"
                variant="danger"
                @click="form.products.splice(index, 1)"
                >Xóa</UiButton
              >
            </div>
          </div>
        </section>

        <div class="flex justify-end gap-2">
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
      density="sm"
      sticky-header
      striped
      row-key="id"
      min-width="min-w-[940px]"
      empty-text="Không có bộ sưu tập."
      sortable
      :sort-disabled="Boolean(sortHint)"
      :sort-busy="sortBusy"
      :sort-handle-label="(row) => `bộ sưu tập ${row.name}`"
      @move="handleMove"
    >
      <template #cell-name="{ row }"
        ><span class="font-black text-slate-950">{{ row.name }}</span></template
      >
      <template #cell-cover="{ row }">
        <ImagePreview class="w-20" v-if="coverUrl(row)" :src="coverUrl(row)" :title="row.name" />
        <span v-else>-</span></template
      >
      <template #cell-status="{ row }"
        ><span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span></template
      >
      <template #cell-productCount="{ row }">{{
        row.productCount || row.products?.length || 0
      }}</template>
      <template #cell-createdAt="{ row }">{{ formatLocalDateTime(row.createdAt) }}</template>
      <template #cell-actions="{ row }"
        ><RowActions :name="row.name" @edit="openEdit(row.id)" @delete="deleting = row"
      /></template>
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
import { computed, onMounted, reactive, ref, watch } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import AsyncSelect, { type AsyncSelectOption } from '@/components/common/AsyncSelect.vue'
import FileUpload from '@/components/common/FileUpload.vue'
import RichTextEditorField from '@/components/common/RichTextEditorField.vue'
import { usePageQuery } from '@/composables/usePageQuery'
import {
  UiButton,
  UiForm,
  UiInput,
  UiPagination,
  UiSelect,
  UiTable,
  UiTextarea,
} from '@/components/ui'
import { collectionApi } from '@/modules/content/collection/api'
import { productApi } from '@/modules/catalog/product/api'
import { getErrorMessage, required } from '@/modules/shared/hooks'
import { useMasterData } from '@/modules/shared/master-data/hooks'
import { resolveFileUrl } from '@/lib/fileUrl'
import { useRowOrdering } from '@/lib/ordering'
import { isEditorJsContent, normalizeRichTextInput } from '@/lib/richText'
import { sanitizeHtml } from '@/lib/sanitizeHtml'
import { formatLocalDateTime } from '@/lib/dateTime'
import { slugify, syncAutoSlug } from '@/lib/slug'
import type {
  Collection,
  CollectionDetail,
  CollectionPayload,
} from '@/modules/content/collection/types'
import type { Product } from '@/modules/catalog/product/types'
import type { UploadedFile } from '@/services/file.service'
import ImagePreview from '@/components/common/ImagePreview.vue'

const rows = ref<Collection[]>([])
const pageQuery = usePageQuery()
const selectedProducts = ref<Record<string, Product>>({})
const loading = ref(false)
const error = ref('')
const notice = ref('')
const editing = ref<Collection | 'new' | null>(null)
const deleting = ref<Collection | null>(null)
const uploaded = ref<UploadedFile | null>(null)
const coverPreviewUrl = ref('')
const hasLegacyDescription = ref(false)
const total = ref(0)
const totalPages = ref(0)
// Kéo thả sắp xếp cần toàn bộ danh sách trên một trang: tải tối đa 100 dòng (giới hạn của BE).
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 100 })
const page = computed(() => Number(query.page || 1))
// Bộ lọc đã áp cho lần tải gần nhất (không phải nội dung đang gõ trong ô tìm kiếm).
const filtered = ref(false)
// Không gửi sortOrder: tạo mới thì BE xếp cuối, cập nhật thì giữ nguyên thứ tự.
const form = reactive<CollectionPayload>({
  name: '',
  slug: '',
  excerpt: '',
  descriptionHtml: '',
  descriptionJson: null,
  fileId: '',
  status: 'ACTIVE',
  products: [],
})
const { data: masterData, error: masterError, load: loadMasterData } = useMasterData('admin')
const commonStatuses = computed(
  () =>
    masterData.value?.commonStatuses || [
      { value: 'ACTIVE', label: 'Hoạt động' },
      { value: 'INACTIVE', label: 'Tạm ẩn' },
    ],
)
const selectedProductOptions = computed(() =>
  Object.values(selectedProducts.value).map(productToOption),
)
const columns = [
  { key: 'name', label: 'Tên', cellAlign: 'left', width: '220px' },
  { key: 'cover', label: 'Ảnh bìa', cellAlign: 'center', width: '130px' },
  { key: 'slug', label: 'Slug', cellAlign: 'left', width: '180px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '140px' },
  { key: 'productCount', label: 'Sản phẩm', cellAlign: 'center', width: '120px' },
  { key: 'createdAt', label: 'Ngày tạo', cellAlign: 'center', width: '180px' },
  { key: 'actions', label: 'Hành động', cellAlign: 'center', width: '120px' },
] as const
const { sortBusy, sortHint, handleMove } = useRowOrdering({
  rows,
  total,
  filtered,
  move: collectionApi.move,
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
function coverUrl(row: Collection) {
  return resolveFileUrl(row.coverUrl || row.imageUrl || '')
}
function addProduct() {
  form.products.push({ productId: '', sortOrder: form.products.length })
}
function productToOption(product: Product): AsyncSelectOption {
  return { value: product.id, label: product.name, raw: product }
}
async function fetchProductOptions(params: { keyword: string; page: number; limit: number }) {
  const result = await productApi.adminList(params)
  return {
    items: result.items.map(productToOption),
    total: result.total,
    page: result.page,
  }
}
function rememberSelectedProduct(option: AsyncSelectOption) {
  const product = option.raw as Product | undefined
  if (product?.id) selectedProducts.value[product.id] = product
}
function fill(row?: CollectionDetail) {
  selectedProducts.value = {}
  const collectionProducts = row?.products || []
  collectionProducts.forEach((product) => {
    if (product.id) selectedProducts.value[product.id] = product
  })
  Object.assign(form, {
    name: row?.name || '',
    slug: row?.slug || '',
    excerpt: row?.excerpt || '',
    descriptionHtml: normalizeRichTextInput(row?.descriptionHtml),
    descriptionJson: null,
    fileId: row?.fileId || '',
    status: row?.status || 'ACTIVE',
    products: (row?.products || []).map((product, index) => ({
      productId: product.id || '',
      sortOrder: index,
    })),
  })
  coverPreviewUrl.value = row ? coverUrl(row) : ''
  hasLegacyDescription.value = !form.descriptionHtml && isEditorJsContent(row?.descriptionJson)
  uploaded.value = null
}
watch(
  () => form.name,
  (name, previousName) => {
    form.slug = syncAutoSlug(form.slug, previousName, name)
  },
)
function assignCoverImage(file: UploadedFile) {
  form.fileId = String(file.fileId)
  coverPreviewUrl.value = file.url || file.path || ''
  uploaded.value = null
}
function clearCoverImage() {
  form.fileId = ''
  coverPreviewUrl.value = ''
  uploaded.value = null
}
function openCreate() {
  editing.value = 'new'
  fill()
}
async function openEdit(id: string) {
  const row = await collectionApi.adminDetail(id)
  editing.value = row
  fill(row)
}
async function load(options: { silent?: boolean } = {}) {
  // Tải lại sau khi kéo thả thì không bật "Đang tải..." để bảng không giật.
  if (!options.silent) loading.value = true
  error.value = ''
  const params = { ...query }
  try {
    const data = await collectionApi.adminList(params)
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
  const msg = required(form.name, 'Tên')
  if (msg) {
    error.value = msg
    return
  }
  try {
    const payload = {
      ...form,
      slug: form.slug || slugify(form.name),
      descriptionHtml: sanitizeHtml(form.descriptionHtml || ''),
      descriptionJson: null,
      products: form.products.filter((item) => item.productId),
    }
    if (editing.value === 'new') await collectionApi.create(payload)
    else if (editing.value) await collectionApi.update(editing.value.id, payload)
    notice.value = 'Lưu bộ sưu tập thành công.'
    editing.value = null
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  try {
    await collectionApi.remove(deleting.value.id)
    notice.value = 'Xóa bộ sưu tập thành công.'
    deleting.value = null
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}

onMounted(async () => {
  await Promise.allSettled([loadMasterData(), load()])
})
</script>
