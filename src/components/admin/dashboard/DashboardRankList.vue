<template>
  <UiCard :title="title" :description="description">
    <!-- `wide`: từ lg chia hai cột, đọc hết cột trái rồi sang cột phải (số hàng đặt bằng style). -->
    <ol
      v-if="rows.length"
      role="list"
      :class="
        wide
          ? '-mt-3 grid grid-cols-1 lg:grid-flow-col lg:grid-cols-2 lg:gap-x-10'
          : 'divide-y divide-[var(--ui-border)]'
      "
      :style="
        wide ? { gridTemplateRows: `repeat(${Math.ceil(rows.length / 2)}, auto)` } : undefined
      "
    >
      <li
        v-for="row in rows"
        :key="row.key"
        class="flex min-w-0 items-start gap-3 py-3"
        :class="wide ? 'border-b border-[var(--ui-border)]' : 'first:pt-0 last:pb-0'"
      >
        <span
          class="w-5 shrink-0 text-sm font-semibold text-[var(--ui-text-soft)] tabular-nums"
          aria-hidden="true"
        >
          {{ row.rank }}
        </span>
        <div class="min-w-0 flex-1">
          <NuxtLink
            v-if="row.href"
            :to="row.href"
            target="_blank"
            rel="noopener"
            class="inline-flex max-w-full items-start gap-1.5 rounded-sm text-sm font-medium text-[var(--ui-text)] hover:text-[var(--ui-primary)] hover:underline focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)] focus-visible:outline-none"
          >
            <span class="line-clamp-2 min-w-0 break-words">{{ row.label }}</span>
            <ExternalLink
              class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ui-text-soft)]"
              aria-hidden="true"
            />
            <span class="sr-only">(mở trang trong tab mới)</span>
          </NuxtLink>
          <p v-else class="line-clamp-2 text-sm font-medium break-words text-[var(--ui-text)]">
            {{ row.label }}
          </p>
          <!-- Thanh mảnh để so sánh số lượt giữa các dòng; con số nằm ngay bên phải. -->
          <span class="mt-2 block h-1" aria-hidden="true">
            <span
              v-if="row.count > 0"
              class="block h-full min-w-[3px] rounded-full bg-[var(--ui-primary)]"
              :style="{ width: `${row.width}%` }"
            />
          </span>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-sm font-semibold text-[var(--ui-text)] tabular-nums">
            {{ formatCount(row.count) }}
            <span class="font-normal text-[var(--ui-text-soft)]">{{ unit }}</span>
          </p>
          <p class="mt-0.5 text-xs text-[var(--ui-text-soft)] tabular-nums">
            {{ formatCount(row.secondary) }} {{ secondaryUnit }}
          </p>
        </div>
      </li>
    </ol>
    <p v-else class="text-sm text-[var(--ui-text-soft)]">{{ emptyText }}</p>

    <UiButton
      v-if="items.length > limit"
      class="mt-4"
      size="sm"
      variant="ghost"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? 'Thu gọn' : `Xem tất cả ${items.length} mục` }}
    </UiButton>
  </UiCard>
</template>

<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { UiButton, UiCard } from '@/components/ui'
import { formatCount } from '@/modules/analytics/helpers'
import type { TrafficRankItem } from '@/modules/analytics/types'

// Bảng xếp hạng dùng chung của trang Tổng quan: trang được xem nhiều, tính năng được dùng nhiều.
const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    // Đã xếp sẵn, nhiều nhất đứng trước.
    items: TrafficRankItem[]
    // Đơn vị đi sau con số chính, ví dụ "lượt xem".
    unit?: string
    secondaryUnit?: string
    emptyText?: string
    wide?: boolean
    // Số dòng hiện sẵn; nhiều hơn thì có nút xem tất cả.
    limit?: number
  }>(),
  {
    description: '',
    unit: 'lượt xem',
    secondaryUnit: 'khách',
    emptyText: 'Chưa có dữ liệu.',
    wide: false,
    limit: 10,
  },
)

const expanded = ref(false)

const maxCount = computed(() => props.items.reduce((max, item) => Math.max(max, item.count), 0))

const rows = computed(() =>
  (expanded.value ? props.items : props.items.slice(0, props.limit)).map((item, index) => ({
    key: item.key,
    rank: index + 1,
    label: item.label,
    // Chỉ tạo link cho đường dẫn nội bộ của storefront (bắt đầu bằng một dấu "/").
    href: item.href && /^\/(?!\/)/.test(item.href) ? item.href : '',
    count: item.count,
    secondary: item.secondary,
    width: maxCount.value ? (item.count / maxCount.value) * 100 : 0,
  })),
)
</script>
