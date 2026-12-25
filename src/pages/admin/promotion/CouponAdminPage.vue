<template>
  <CrudShell
    v-model:keyword="query.keyword"
    v-model:status="query.status"
    title="Quản lý mã giảm giá"
    description="Mã giảm giá theo phần trăm hoặc số tiền cố định, giới hạn thời gian và số lượt dùng."
    :loading="loading"
    :error="error"
    :show-modal="Boolean(editing)"
    :modal-title="editing === 'new' ? 'Thêm mã giảm giá' : 'Cập nhật mã giảm giá'"
    :confirm-open="Boolean(deleting)"
    :confirm-text="`Xóa mã giảm giá ${deleting?.code || ''}? Thao tác này không thể hoàn tác.`"
    @create="openCreate"
    @reload="load"
    @search="search"
    @close="editing = null"
    @cancel-delete="deleting = null"
    @confirm-delete="confirmRemove"
  >
    <template #form>
      <UiForm as="form" class="grid gap-3 md:grid-cols-3" @submit.prevent="save">
        <UiInput v-model="form.code" placeholder="VD: SALE10" required label="Mã giảm giá" />
        <UiInput v-model="form.name" placeholder="Tên chương trình" required label="Tên" />
        <UiSelect v-model="form.discountType" label="Loại giảm giá">
          <option value="PERCENT">Phần trăm (%)</option>
          <option value="FIXED">Số tiền cố định</option>
        </UiSelect>
        <UiInput
          v-model.number="form.discountValue"
          placeholder="VD: 10 hoặc 50000"
          label="Giá trị giảm"
        />
        <UiInput
          v-model.number="form.maxDiscount"
          placeholder="Để trống nếu không giới hạn"
          label="Giảm tối đa"
        />
        <UiInput
          v-model.number="form.minOrderAmount"
          placeholder="VD: 500000"
          label="Đơn tối thiểu"
        />
        <UiInput
          v-model.number="form.usageLimit"
          placeholder="Để trống nếu không giới hạn"
          label="Giới hạn lượt dùng"
        />
        <UiInput v-model="form.startsAt" type="datetime-local" label="Bắt đầu" />
        <UiInput v-model="form.endsAt" type="datetime-local" label="Kết thúc" />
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
      min-width="min-w-[880px]"
      empty-text="Không có mã giảm giá."
    >
      <template #cell-code="{ row }"
        ><span class="font-black text-slate-950">{{ row.code }}</span></template
      >
      <template #cell-minOrderAmount="{ row }">{{ money(row.minOrderAmount) }}</template>
      <template #cell-discountType="{ row }">{{ discountTypeLabel(row.discountType) }}</template>
      <template #cell-status="{ row }">
        <span :class="badgeClass(row.status)">{{ statusLabel(row.status) }}</span>
      </template>
      <template #cell-actions="{ row }">
        <RowActions :name="row.code" @edit="openEdit(row)" @delete="deleting = row" />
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
import { discountTypeLabel, statusLabel } from '@/components/admin/statusLabels'
import { computed, onMounted, reactive, ref } from 'vue'
import CrudShell from '@/pages/admin/CrudShell.vue'
import { usePageQuery } from '@/composables/usePageQuery'
import { couponApi } from '@/modules/promotion/coupon/api'
import { getErrorMessage } from '@/modules/shared/hooks'
import { money } from '@/modules/shared/types'
import { toBackendDateTime, toDateTimeLocalInput } from '@/lib/dateTime'
import type { Coupon, CouponPayload } from '@/modules/promotion/coupon/types'

const rows = ref<Coupon[]>([])
const pageQuery = usePageQuery()
const loading = ref(false)
const error = ref('')
const editing = ref<Coupon | 'new' | null>(null)
const deleting = ref<Coupon | null>(null)
const total = ref(0)
const totalPages = ref(0)
const query = reactive({ keyword: '', status: '', page: pageQuery.value(), limit: 50 })
const page = computed(() => Number(query.page || 1))
const form = reactive<CouponPayload>({
  code: '',
  name: '',
  discountType: 'PERCENT',
  discountValue: 0,
  maxDiscount: 0,
  minOrderAmount: 0,
  usageLimit: 0,
  startsAt: '',
  endsAt: '',
  status: 'ACTIVE',
})
const columns = [
  { key: 'code', label: 'Mã', cellAlign: 'left', width: '150px' },
  { key: 'name', label: 'Tên', cellAlign: 'left', width: '220px' },
  { key: 'discountType', label: 'Loại giảm', cellAlign: 'center', width: '130px' },
  { key: 'discountValue', label: 'Giá trị', cellAlign: 'right', width: '120px' },
  { key: 'minOrderAmount', label: 'Đơn tối thiểu', cellAlign: 'right', width: '140px' },
  { key: 'status', label: 'Trạng thái', cellAlign: 'center', width: '130px' },
  { key: 'actions', label: 'Thao tác', cellAlign: 'center', width: '120px' },
] as const
function badgeClass(status: string) {
  return status === 'ACTIVE'
    ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700'
    : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600'
}
function fill(r?: Coupon) {
  Object.assign(form, {
    code: r?.code || '',
    name: r?.name || '',
    discountType: r?.discountType || 'PERCENT',
    discountValue: r?.discountValue || 0,
    maxDiscount: r?.maxDiscount || 0,
    minOrderAmount: r?.minOrderAmount || 0,
    usageLimit: r?.usageLimit || 0,
    startsAt: toDateTimeLocalInput(r?.startsAt),
    endsAt: toDateTimeLocalInput(r?.endsAt),
    status: r?.status || 'ACTIVE',
  })
}
function openCreate() {
  editing.value = 'new'
  fill()
}
function openEdit(r: Coupon) {
  editing.value = r
  fill(r)
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await couponApi.adminList(query)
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
    const payload = {
      ...form,
      startsAt: toBackendDateTime(form.startsAt || null) || undefined,
      endsAt: toBackendDateTime(form.endsAt || null) || undefined,
    }
    if (editing.value === 'new') await couponApi.create(payload)
    else if (editing.value) await couponApi.update(editing.value.id, payload)
    editing.value = null
    await load()
  } catch (e) {
    error.value = getErrorMessage(e)
  }
}
async function confirmRemove() {
  if (!deleting.value) return
  await couponApi.remove(deleting.value.id)
  deleting.value = null
  await load()
}
onMounted(load)
</script>
