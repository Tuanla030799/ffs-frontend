<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <nav aria-label="Breadcrumb" class="mb-1 text-xs text-slate-500">
          <ol class="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
            <li>
              <NuxtLink
                to="/admin/dashboard"
                class="rounded-sm text-slate-500 no-underline hover:text-slate-950 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:outline-none"
              >
                Quản trị
              </NuxtLink>
            </li>
            <li aria-hidden="true">/</li>
            <li class="font-medium text-slate-700" aria-current="page">{{ title }}</li>
          </ol>
        </nav>
        <h2 class="text-xl font-bold text-slate-950">
          {{ title }}
        </h2>
        <p v-if="description" class="mt-1 text-sm text-slate-500">
          {{ description }}
        </p>
      </div>
      <div class="flex gap-2">
        <UiButton native-type="button" variant="secondary" size="sm" @click="$emit('reload')">
          <template #icon><RefreshCw class="h-4 w-4" aria-hidden="true" /></template>
          Tải lại
        </UiButton>
        <UiButton
          v-if="createLabel"
          native-type="button"
          variant="dark"
          size="sm"
          @click="$emit('create')"
        >
          <template #icon><Plus class="h-4 w-4" aria-hidden="true" /></template>
          {{ createLabel }}
        </UiButton>
      </div>
    </div>

    <FilterForm
      v-if="showFilters"
      :keyword="keyword"
      :status="status"
      :searchable="searchable"
      :status-filter="statusFilter"
      :search-placeholder="searchPlaceholder"
      :status-options="labeledStatusOptions"
      title=""
      :class="filterClass"
      @update:keyword="$emit('update:keyword', $event)"
      @update:status="$emit('update:status', $event)"
      @search="$emit('search')"
    >
      <slot name="filters" />
    </FilterForm>

    <UiAlert v-if="error" variant="error">
      {{ error }}
    </UiAlert>

    <slot />

    <!-- Form thêm/sửa: UiModal lo Esc, giữ focus, khoá cuộn nền và trả focus khi đóng. -->
    <UiModal
      :open="showModal"
      :title="modalTitle"
      :description="modalDescription"
      aria-label="Biểu mẫu"
      max-width="wide"
      :mobile-sheet="false"
      @close="$emit('close')"
    >
      <slot name="form" />
    </UiModal>

    <!-- Khai báo sau modal form để hộp xác nhận nằm trên khi cả hai cùng mở. -->
    <UiModal
      :open="confirmOpen"
      :title="confirmTitle"
      :description="confirmText"
      role="alertdialog"
      max-width="md"
      :mobile-sheet="false"
      @close="$emit('cancel-delete')"
    >
      <div class="flex justify-end gap-2">
        <UiButton
          native-type="button"
          variant="secondary"
          size="sm"
          @click="$emit('cancel-delete')"
        >
          Hủy
        </UiButton>
        <UiButton native-type="button" variant="danger" size="sm" @click="$emit('confirm-delete')">
          Xóa
        </UiButton>
      </div>
    </UiModal>
  </section>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { Plus, RefreshCw } from 'lucide-vue-next'
import FilterForm from '@/components/common/FilterForm.vue'
import { statusLabel } from '@/components/admin/statusLabels'
import { UiAlert, UiButton, UiModal } from '@/components/ui'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    loading?: boolean
    error?: string
    createLabel?: string
    searchable?: boolean
    searchPlaceholder?: string
    keyword?: string
    status?: string
    statusFilter?: boolean
    statusOptions?: string[]
    filterClass?: string
    showModal?: boolean
    modalTitle?: string
    modalDescription?: string
    confirmOpen?: boolean
    confirmTitle?: string
    confirmText?: string
  }>(),
  {
    description: '',
    loading: false,
    error: '',
    createLabel: 'Thêm mới',
    searchable: true,
    searchPlaceholder: 'Tìm kiếm...',
    keyword: '',
    status: '',
    statusFilter: true,
    statusOptions: () => ['ACTIVE', 'INACTIVE'],
    filterClass: '',
    showModal: false,
    modalTitle: '',
    modalDescription: '',
    confirmOpen: false,
    confirmTitle: 'Xác nhận xóa',
    confirmText: 'Thao tác này không thể hoàn tác.',
  },
)

const slots = useSlots()
const showFilters = computed(() => props.searchable || props.statusFilter || Boolean(slots.filters))

// Bộ lọc gửi nguyên giá trị API (ACTIVE...) nhưng hiển thị nhãn tiếng Việt.
const labeledStatusOptions = computed(() =>
  props.statusOptions.map((value) => ({ value, label: statusLabel(value) })),
)

defineEmits<{
  create: []
  reload: []
  search: []
  close: []
  'update:keyword': [value: string]
  'update:status': [value: string]
  'confirm-delete': []
  'cancel-delete': []
}>()
</script>
