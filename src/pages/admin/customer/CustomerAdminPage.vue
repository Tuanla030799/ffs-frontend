<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý khách hàng"
    description="Hồ sơ khách hàng dùng cho đơn hàng và chăm sóc sau bán."
    :loading="loading"
    :error="error"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm khách hàng' : 'Cập nhật khách hàng'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa khách hàng ${deleting?.fullName || ''}? Thao tác này không thể hoàn tác.`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-3" @submit.prevent="save">
        <UiInput v-model="form.fullName" placeholder="Họ tên" required label="Họ tên" />
        <UiInput v-model="form.email" type="email" placeholder="Email" label="Email" />
        <UiInput v-model="form.phone" placeholder="Số điện thoại" label="Số điện thoại" />
        <UiSelect v-model="form.status" label="Trạng thái">
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="INACTIVE">Ngừng hoạt động</option>
        </UiSelect>
        <div class="flex justify-end gap-2 md:col-span-3">
          <UiButton native-type="button" variant="secondary" @click="editing = null">
            Hủy
          </UiButton>
          <UiButton native-type="submit" variant="dark">Lưu</UiButton>
        </div>
      </UiForm>
    </template>
    <UiTable
      :columns="columns"
      :rows="rows"
      :loading="loading"
      density="sm"
      sticky-header
      striped
      row-key="id"
      min-width="min-w-[760px]"
      empty-text="Không có khách hàng."
    >
      <template #cell-fullName="{ row }"
        ><span class="font-black text-slate-950">{{ row.fullName }}</span></template
      >
      <template #cell-email="{ row }">{{ row.email || '-' }}</template>
      <template #cell-phone="{ row }">{{ row.phone || '-' }}</template>
      <template #cell-status="{ row }">
        <span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span>
      </template>
      <template #cell-createdAt="{ row }">{{ formatLocalDateTime(row.createdAt) }}</template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.fullName" @edit="openEdit(row)" @delete="deleting = row" />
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
import { UiButton, UiForm, UiInput, UiPagination, UiSelect, UiTable } from '@/components/ui'
import RowActions from '@/components/admin/RowActions.vue'
import { statusLabel } from '@/components/admin/statusLabels'
import { computed, onMounted, reactive, ref } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { usePageQuery } from '@/composables/usePageQuery'
import { customerApi } from '@/modules/customer/api'
import { getErrorMessage } from '@/modules/shared/hooks'
import { formatLocalDateTime } from '@/lib/dateTime'
import type { Customer, CustomerPayload } from '@/modules/customer/types'

const rows = ref<Customer[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
const editing = ref<Customer | 'new' | null>(null)
const deleting = ref<Customer | null>(null)
const total = ref(0)
const totalPages = ref(0)
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 50 })
const page = computed(() => Number(query.page || 1))
const form = reactive<CustomerPayload>({ fullName: '', email: '', phone: '', status: 'ACTIVE' })
const columns = [
  { key: 'fullName', label: 'Họ tên', cellAlign: 'left', width: '200px' },
  { key: 'email', label: 'Email', cellAlign: 'left', width: '220px' },
  { key: 'phone', label: 'Số điện thoại', cellAlign: 'center', width: '140px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '130px' },
  { key: 'createdAt', label: 'Ngày tạo', cellAlign: 'center', width: '180px' },
  { key: 'actions', label: 'Thao tác', cellAlign: 'center', width: '120px' },
] as const
function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}
function fill(r?: Customer) {
  Object.assign(form, {
    fullName: r?.fullName || '',
    email: r?.email || '',
    phone: r?.phone || '',
    status: r?.status || 'ACTIVE',
  })
}
function openCreate() {
  editing.value = 'new'
  fill()
}
function openEdit(r: Customer) {
  editing.value = r
  fill(r)
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await customerApi.list(query)
    rows.value = data.items
    total.value = data.total
    totalPages.value = data.totalPages
    query.page = data.page || query.page
    query.limit = data.limit || query.limit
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
    if (editing.value === 'new') await customerApi.create(form)
    else if (editing.value) await customerApi.update(editing.value.id, form)
    editing.value = null
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  await customerApi.remove(deleting.value.id)
  deleting.value = null
  await load()
}
onMounted(load)
</script>
