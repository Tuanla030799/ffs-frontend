<template>
  <button
    type="button"
    :class="classes"
    :aria-label="label"
    :title="label"
    :aria-pressed="active === undefined ? undefined : active"
    :aria-busy="loading || undefined"
    :disabled="disabled || loading"
  >
    <LoaderCircle v-if="loading" class="animate-spin" />
    <slot v-else />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { LoaderCircle } from 'lucide-vue-next'
import { cn } from '@/utils/cn'

const props = withDefaults(
  defineProps<{
    /** Tên nút: dùng cho `aria-label` và tooltip (`title`). */
    label: string
    /** Nút bật/tắt: để trống với nút chỉ thực hiện lệnh (khi đó không có `aria-pressed`). */
    active?: boolean
    /** Kiểu hiển thị khi đang bật: `solid` nền màu chính, `soft` chỉ viền nhẹ. */
    activeTone?: 'solid' | 'soft'
    disabled?: boolean
    loading?: boolean
  }>(),
  {
    active: undefined,
    activeTone: 'solid',
    disabled: false,
    loading: false,
  },
)

const classes = computed(() =>
  cn(
    'inline-flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:ring-offset-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0',
    !props.active &&
      'border-transparent bg-transparent text-[var(--ui-text-muted)] enabled:hover:bg-[var(--ui-border)] enabled:hover:text-[var(--ui-text)]',
    props.active &&
      props.activeTone === 'solid' &&
      'border-transparent bg-[var(--ui-primary)] text-white',
    props.active &&
      props.activeTone === 'soft' &&
      'border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]',
  ),
)
</script>
