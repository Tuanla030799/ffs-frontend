<template>
  <div class="inline-flex items-center justify-center gap-1">
    <slot name="before" />
    <UiTooltip v-if="showView" content="Xem chi tiết">
      <button
        type="button"
        :class="buttonClass('default')"
        :aria-label="name ? `Xem chi tiết ${name}` : 'Xem chi tiết'"
        :aria-busy="viewLoading || undefined"
        :disabled="viewLoading"
        @click="$emit('view')"
      >
        <span
          v-if="viewLoading"
          class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          aria-hidden="true"
        />
        <Eye v-else class="h-4 w-4" aria-hidden="true" />
      </button>
    </UiTooltip>
    <UiTooltip v-if="showEdit" content="Sửa">
      <button
        type="button"
        :class="buttonClass('default')"
        :aria-label="name ? `Sửa ${name}` : 'Sửa'"
        @click="$emit('edit')"
      >
        <Pencil class="h-4 w-4" aria-hidden="true" />
      </button>
    </UiTooltip>
    <UiTooltip v-if="showDelete" content="Xóa">
      <button
        type="button"
        :class="buttonClass('danger')"
        :aria-label="name ? `Xóa ${name}` : 'Xóa'"
        @click="$emit('delete')"
      >
        <Trash2 class="h-4 w-4" aria-hidden="true" />
      </button>
    </UiTooltip>
  </div>
</template>

<script setup lang="ts">
// Nút thao tác trên từng dòng bảng admin: nút icon có tooltip và aria-label (kèm tên bản ghi
// để trình đọc màn hình phân biệt các dòng).
import { Eye, Pencil, Trash2 } from 'lucide-vue-next'
import UiTooltip from '@/components/ui/UiTooltip.vue'
import { cn } from '@/utils/cn'

withDefaults(
  defineProps<{
    name?: string
    showView?: boolean
    showEdit?: boolean
    showDelete?: boolean
    viewLoading?: boolean
  }>(),
  {
    name: '',
    showView: false,
    showEdit: true,
    showDelete: true,
    viewLoading: false,
  },
)

defineEmits<{
  view: []
  edit: []
  delete: []
}>()

function buttonClass(tone: 'default' | 'danger') {
  return cn(
    'inline-flex h-8 w-8 items-center justify-center rounded-md transition focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
    tone === 'danger'
      ? 'text-slate-500 hover:bg-red-50 hover:text-red-600'
      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-950',
  )
}
</script>
