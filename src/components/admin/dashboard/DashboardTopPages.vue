<template>
  <UiCard :title="title" :description="description">
    <ol v-if="rows.length" role="list" class="divide-y divide-[var(--ui-border)]">
      <li
        v-for="row in rows"
        :key="row.key"
        class="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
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
          <!-- Thanh mảnh để so sánh lượt xem giữa các dòng; con số nằm ngay bên phải. -->
          <span class="mt-2 block h-1" aria-hidden="true">
            <span
              v-if="row.views > 0"
              class="block h-full min-w-[3px] rounded-full bg-[var(--ui-primary)]"
              :style="{ width: `${row.width}%` }"
            />
          </span>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-sm font-semibold text-[var(--ui-text)] tabular-nums">
            {{ formatCount(row.views) }}
            <span class="font-normal text-[var(--ui-text-soft)]">lượt xem</span>
          </p>
          <p class="mt-0.5 text-xs text-[var(--ui-text-soft)] tabular-nums">
            {{ formatCount(row.visitors) }} khách
          </p>
        </div>
      </li>
    </ol>
    <p v-else class="text-sm text-[var(--ui-text-soft)]">{{ emptyText }}</p>
  </UiCard>
</template>

<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
import { computed } from 'vue'
import { UiCard } from '@/components/ui'
import { formatCount } from '@/modules/analytics/helpers'
import type { TrafficTopPage } from '@/modules/analytics/types'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    items: TrafficTopPage[]
    emptyText?: string
  }>(),
  { description: '', emptyText: 'Chưa có dữ liệu.' },
)

const maxViews = computed(() => props.items.reduce((max, item) => Math.max(max, item.views), 0))

const rows = computed(() =>
  props.items.map((item, index) => ({
    key: `${index}-${item.slug}`,
    rank: index + 1,
    // BE trả `name: null` khi không còn bản ghi ứng với slug: hiện slug thay cho tên.
    label: item.name || item.slug || item.path || 'Không rõ',
    // Chỉ tạo link cho đường dẫn nội bộ của storefront (bắt đầu bằng một dấu "/").
    href: /^\/(?!\/)/.test(item.path) ? item.path : '',
    views: item.views,
    visitors: item.visitors,
    width: maxViews.value ? (item.views / maxViews.value) * 100 : 0,
  })),
)
</script>
