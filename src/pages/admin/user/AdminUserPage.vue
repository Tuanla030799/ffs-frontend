<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý tài khoản quản trị"
    description="Tài khoản quản trị, vai trò và trạng thái truy cập."
    :loading="loading"
    :error="error"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm tài khoản' : 'Cập nhật tài khoản'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa tài khoản ${deleting?.email || ''}? Thao tác này không thể hoàn tác.`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-3" @submit.prevent="save">
        <UiAlert v-if="formError" variant="error" class="md:col-span-3">{{ formError }}</UiAlert>
        <UiInput v-model="form.name" placeholder="Họ tên" required label="Họ tên" />
        <UiInput v-model="form.email" type="email" placeholder="Email" required label="Email" />
        <UiInput
          v-model="form.password"
          type="password"
          placeholder="Mật khẩu"
          label="Mật khẩu (không bắt buộc)"
        />
        <UiSelect v-model="form.role" label="Vai trò">
          <!-- Tài khoản tạo lúc khởi động backend có vai trò riêng: giữ nguyên khi chỉ sửa tên. -->
          <option v-if="form.role === 'super_admin'" value="super_admin">Quản trị viên</option>
          <option v-else value="ADMIN">Quản trị viên</option>
          <option value="STAFF">Nhân viên</option>
        </UiSelect>
        <UiSelect v-model="form.status" label="Trạng thái">
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="INACTIVE">Ngừng hoạt động</option>
        </UiSelect>
        <p class="text-sm text-slate-500 md:col-span-3">
          Nhân viên dùng được mọi phần, trừ nhóm Hệ thống (Tài khoản quản trị, Sao lưu dữ liệu, Nhật
          ký backend).
        </p>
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
      empty-text="Không có tài khoản quản trị."
    >
      <template #cell-name="{ row }"
        ><span class="font-black text-slate-950">{{ row.name }}</span></template
      >
      <template #cell-role="{ row }">{{ roleLabel(row.role) }}</template>
      <template #cell-status="{ row }">
        <span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span>
      </template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.email" @edit="openEdit(row)" @delete="deleting = row" />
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
import {
  UiAlert,
  UiButton,
  UiForm,
  UiInput,
  UiPagination,
  UiSelect,
  UiTable,
} from '@/components/ui'
import RowActions from '@/components/admin/RowActions.vue'
import { roleLabel, statusLabel } from '@/components/admin/statusLabels'
import { computed, onMounted, reactive, ref } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { usePageQuery } from '@/composables/usePageQuery'
import { adminUserApi } from '@/modules/customer/api'
import { getErrorMessage } from '@/modules/shared/hooks'
import type { AdminUser, AdminUserPayload } from '@/modules/customer/types'

const rows = ref<AdminUser[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
// Lỗi khi lưu hiện trong form: thông báo của trang nằm sau hộp thoại.
const formError = ref('')
const editing = ref<AdminUser | 'new' | null>(null)
const deleting = ref<AdminUser | null>(null)
const total = ref(0)
const totalPages = ref(0)
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 50 })
const page = computed(() => Number(query.page || 1))
const form = reactive<AdminUserPayload>({
  name: '',
  email: '',
  password: '',
  role: 'ADMIN',
  status: 'ACTIVE',
})
const columns = [
  { key: 'name', label: 'Họ tên', cellAlign: 'left', width: '200px' },
  { key: 'email', label: 'Email', cellAlign: 'left', width: '240px' },
  { key: 'role', label: 'Vai trò', cellAlign: 'center', width: '120px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '130px' },
  { key: 'actions', label: 'Thao tác', cellAlign: 'center', width: '120px' },
] as const
function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}
function fill(r?: AdminUser) {
  formError.value = ''
  Object.assign(form, {
    name: r?.name || '',
    email: r?.email || '',
    password: '',
    role: r?.role || 'ADMIN',
    status: r?.status || 'ACTIVE',
  })
}
function openCreate() {
  editing.value = 'new'
  fill()
}
function openEdit(r: AdminUser) {
  editing.value = r
  fill(r)
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await adminUserApi.list(query)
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
  const payload: AdminUserPayload = { ...form }
  if (!payload.password) delete payload.password
  formError.value = ''
  try {
    if (editing.value === 'new') await adminUserApi.create(payload)
    else if (editing.value) await adminUserApi.update(editing.value.id, payload)
    editing.value = null
    await load()
  } catch (e) {
    formError.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  try {
    await adminUserApi.remove(deleting.value.id)
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  } finally {
    deleting.value = null
  }
}
onMounted(load)
</script>
