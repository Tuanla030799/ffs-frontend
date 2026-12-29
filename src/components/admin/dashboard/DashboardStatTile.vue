<template>
  <UiCard padding="md">
    <div class="flex items-start justify-between gap-3">
      <p class="text-sm font-medium text-[var(--ui-text-muted)]">{{ label }}</p>
      <span
        v-if="$slots.icon"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] bg-[var(--ui-primary-soft)] text-[var(--ui-primary)]"
        aria-hidden="true"
      >
        <slot name="icon" />
      </span>
    </div>
    <p
      class="mt-2 font-bold break-words text-[var(--ui-text)]"
      :class="size === 'lg' ? 'text-2xl' : 'text-xl'"
    >
      {{ value }}
    </p>
    <p v-if="hint" class="mt-0.5 text-xs text-[var(--ui-text-soft)]">{{ hint }}</p>
    <!-- Mũi tên + dấu +/- đi kèm màu để chiều tăng giảm không chỉ dựa vào màu sắc. -->
    <p v-if="change" class="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
      <span class="inline-flex items-center gap-1 font-semibold" :class="changeClass">
        <component :is="changeIcon" class="h-3.5 w-3.5" aria-hidden="true" />
        {{ changeText }}
      </span>
      <span class="text-[var(--ui-text-soft)]">{{ changeCaption }}</span>
    </p>
    <NuxtLink
      v-if="to"
      :to="to"
      class="mt-3 inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-[var(--ui-primary)] hover:underline focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)] focus-visible:outline-none"
    >
      {{ linkLabel }}
      <ArrowRight class="h-4 w-4" aria-hidden="true" />
    </NuxtLink>
  </UiCard>
</template>

<script setup lang="ts">
import { ArrowRight, Minus, TrendingDown, TrendingUp } from 'lucide-vue-next'
import { computed } from 'vue'
import { UiCard } from '@/components/ui'
import { periodChangeText, type PeriodChange } from '@/modules/analytics/helpers'

const props = withDefaults(
  defineProps<{
    label: string
    value: string
    // Dòng chú thích nhỏ dưới con số, ví dụ đơn vị tính hoặc tỉ lệ.
    hint?: string
    size?: 'lg' | 'sm'
    // Thay đổi so với kỳ trước; `null` thì không hiện dòng so sánh.
    change?: PeriodChange | null
    // Ví dụ "so với 30 ngày trước đó".
    compareLabel?: string
    to?: string
    linkLabel?: string
  }>(),
  {
    hint: '',
    size: 'lg',
    change: null,
    compareLabel: '',
    to: '',
    linkLabel: 'Xem chi tiết',
  },
)

const changeText = computed(() => (props.change ? periodChangeText(props.change) : ''))

const changeCaption = computed(() =>
  props.change?.direction === 'new' ? 'kỳ trước chưa có số liệu' : props.compareLabel,
)

const changeIcon = computed(() => {
  if (props.change?.direction === 'down') return TrendingDown
  if (props.change?.direction === 'flat') return Minus
  return TrendingUp
})

const changeClass = computed(() => {
  if (props.change?.direction === 'down') return 'text-[var(--ui-danger)]'
  if (props.change?.direction === 'flat') return 'text-[var(--ui-text-muted)]'
  return 'text-[var(--ui-success)]'
})
</script>
