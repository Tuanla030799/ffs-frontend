<template>
  <UiCard title="Bản đồ khách truy cập" :description="description">
    <!-- Một điểm dừng Tab cho cả bản đồ; phím mũi tên đi qua các tỉnh, nhiều khách nhất trước. -->
    <div
      class="visitor-map relative mx-auto max-w-[27rem] rounded-[var(--ui-radius-sm)] outline-none focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)]"
      role="group"
      tabindex="0"
      :aria-label="groupLabel"
      @pointerleave="onPointerLeave"
      @focus="onFocus"
      @blur="activeName = ''"
      @keydown="onKeydown"
    >
      <svg
        class="block h-auto w-full"
        :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
        aria-hidden="true"
        focusable="false"
      >
        <path
          v-for="province in provinces"
          :key="province.name"
          class="visitor-map__area"
          :d="province.path"
          :style="{ fill: province.fill }"
          @pointerenter="activeName = province.name"
          @pointerdown="activeName = province.name"
        />
        <g
          v-for="group in archipelagos"
          :key="group.name"
          @pointerenter="activeName = group.province"
          @pointerdown="activeName = group.province"
        >
          <circle
            v-for="[x, y] in group.islands"
            :key="`${x}-${y}`"
            class="visitor-map__area"
            :cx="x"
            :cy="y"
            r="4"
            :style="{ fill: group.fill }"
          />
        </g>
        <!-- Vẽ lại tỉnh đang chọn ở trên cùng để viền không bị tỉnh bên cạnh che. -->
        <path v-if="active" class="visitor-map__active" :d="active.path" />
      </svg>

      <span
        v-for="group in archipelagos"
        :key="group.name"
        class="pointer-events-none absolute -translate-y-full text-[11px] leading-tight whitespace-nowrap text-[var(--ui-text-soft)]"
        :style="group.labelStyle"
      >
        {{ group.name }}
      </span>

      <div
        v-if="active"
        class="pointer-events-none absolute z-10 w-max -translate-y-1/2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs shadow-md"
        :style="tooltipStyle"
      >
        <p class="font-semibold text-[var(--ui-text)]">{{ active.name }}</p>
        <p class="mt-0.5 text-[var(--ui-text-muted)]">{{ active.valueText }}</p>
        <p v-if="active.formerText" class="mt-0.5 text-[var(--ui-text-soft)]">
          {{ active.formerText }}
        </p>
      </div>
    </div>

    <!-- Đọc cho trình đọc màn hình khi di chuyển bằng bàn phím; số liệu đầy đủ ở bảng bên cạnh. -->
    <p class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</p>

    <ul
      role="list"
      aria-label="Chú giải màu theo số khách"
      class="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-[var(--ui-text-muted)]"
    >
      <li v-for="item in legend" :key="item.label" class="flex items-center gap-1.5">
        <span
          class="h-3 w-3 shrink-0 rounded-[3px] border border-[var(--ui-border-strong)]"
          :style="{ backgroundColor: item.fill }"
          aria-hidden="true"
        />
        {{ item.label }}
      </li>
    </ul>
    <p v-if="offMapText" class="mt-3 text-center text-xs text-[var(--ui-text-soft)]">
      {{ offMapText }}
    </p>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { UiCard } from '@/components/ui'
import { formatCount } from '@/modules/analytics/helpers'
import { formerProvinces } from '@/modules/analytics/origins'
import type { TrafficRankItem } from '@/modules/analytics/types'
import {
  MAP_ARCHIPELAGOS,
  MAP_HEIGHT,
  MAP_PROVINCES,
  MAP_WIDTH,
} from '@/modules/analytics/vietnamMap'

const props = withDefaults(
  defineProps<{
    // Kết quả của `rankLocations`: `label` là tên tỉnh; nước ngoài và "không rõ" thì không tô được.
    items: TrafficRankItem[]
    description?: string
  }>(),
  { description: '' },
)

const EMPTY_FILL = 'var(--ui-surface-soft)'
// Phần trăm màu chủ đạo của năm bậc, nhạt đến đậm.
const SHADES = [22, 42, 62, 82, 100]

const activeName = ref('')

const itemByName = computed(() => new Map(props.items.map((item) => [item.label, item])))
const mapped = computed(() =>
  props.items.filter((item) => MAP_PROVINCES.some((province) => province.name === item.label)),
)

// Làm tròn về 1, 2 hoặc 5 × 10^n gần nhất (theo tỉ lệ) để chú giải dễ đọc.
function niceNumber(value: number) {
  const power = 10 ** Math.floor(Math.log10(value))
  const near = [1, 2, 5, 10].map((step) => step * power)
  return near.reduce((best, step) =>
    Math.abs(Math.log(step / value)) < Math.abs(Math.log(best / value)) ? step : best,
  )
}

// Mốc dưới của từng bậc màu, cách đều theo cấp số nhân: một hai thành phố lớn thường chiếm phần lớn
// khách, chia đều thì mọi tỉnh còn lại đều cùng một màu nhạt.
const lowerBounds = computed(() => {
  const max = mapped.value.reduce((top, item) => Math.max(top, item.count), 0)
  if (!max) return []
  const bounds = SHADES.map((_, index) =>
    Math.max(1, Math.round(niceNumber(max ** (index / SHADES.length)))),
  )
  return [...new Set(bounds)].filter((bound) => bound <= max)
})

// Bậc cao nhất luôn dùng màu đậm nhất, kể cả khi ít khách nên chỉ có một hai bậc.
function levelFill(level: number) {
  const shade = SHADES[SHADES.length - lowerBounds.value.length + level] ?? 100
  return `color-mix(in srgb, var(--ui-primary) ${shade}%, var(--ui-surface))`
}

function fillOf(name: string) {
  const count = itemByName.value.get(name)?.count ?? 0
  const level = lowerBounds.value.filter((bound) => count >= bound).length - 1
  return level < 0 ? EMPTY_FILL : levelFill(level)
}

const provinces = computed(() =>
  MAP_PROVINCES.map((province) => ({ ...province, fill: fillOf(province.name) })),
)

const archipelagos = MAP_ARCHIPELAGOS.map((group) => {
  const top = Math.min(...group.islands.map(([, y]) => y))
  const right = Math.max(...group.islands.map(([x]) => x))
  return {
    ...group,
    get fill() {
      return fillOf(group.province)
    },
    // Ngay phía trên quần đảo, thẳng mép phải để không tràn khung trên màn hình hẹp.
    labelStyle: {
      right: `${(1 - right / MAP_WIDTH) * 100}%`,
      top: `calc(${(top / MAP_HEIGHT) * 100}% - 8px)`,
    },
  }
})

const legend = computed(() => [
  { label: 'Chưa có', fill: EMPTY_FILL },
  ...lowerBounds.value.map((bound, level) => {
    const next = lowerBounds.value[level + 1]
    const from = formatCount(bound)
    const label = !next
      ? `Từ ${from} khách`
      : next - 1 > bound
        ? `${from}–${formatCount(next - 1)}`
        : from
    return { label, fill: levelFill(level) }
  }),
])

const active = computed(() => {
  const province = MAP_PROVINCES.find((item) => item.name === activeName.value)
  if (!province) return null
  const item = itemByName.value.get(province.name)
  const former = formerProvinces(province.name)
  return {
    ...province,
    valueText: item
      ? `${formatCount(item.count)} khách · ${formatCount(item.secondary)} phiên`
      : 'Chưa có khách nào',
    formerText: former.length ? `Gồm cả ${former.join(', ')}` : '',
  }
})

// Khung chú thích nằm bên phải tỉnh (phía biển) nên không che đất liền.
const tooltipStyle = computed(() => {
  if (!active.value) return undefined
  const left = `${(active.value.x / MAP_WIDTH) * 100}% + 14px`
  return {
    left: `calc(${left})`,
    top: `${(active.value.y / MAP_HEIGHT) * 100}%`,
    maxWidth: `min(13rem, calc(100% - (${left})))`,
  }
})

const announcement = computed(() =>
  active.value
    ? [active.value.name, active.value.valueText, active.value.formerText]
        .filter(Boolean)
        .join('. ')
    : '',
)

const groupLabel = computed(() => {
  const top = mapped.value[0]
  const summary = top
    ? `Nhiều nhất là ${top.label} với ${formatCount(top.count)} khách. Dùng phím mũi tên để xem từng tỉnh.`
    : 'Chưa có số liệu.'
  return `Bản đồ khách truy cập theo tỉnh/thành. ${summary}`
})

const offMapText = computed(() => {
  const total = (items: TrafficRankItem[]) => items.reduce((sum, item) => sum + item.count, 0)
  const missing = total(props.items) - total(mapped.value)
  return missing > 0
    ? `Không có trên bản đồ: ${formatCount(missing)} khách từ nước ngoài hoặc không rõ tỉnh.`
    : ''
})

// Chạm trên điện thoại thì giữ chú thích lại sau khi nhấc tay.
function onPointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse') activeName.value = ''
}

function onFocus() {
  activeName.value ||= mapped.value[0]?.label ?? ''
}

function onKeydown(event: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (event.key === 'Escape') activeName.value = ''
  if (!step || !mapped.value.length) return
  event.preventDefault()
  const names = mapped.value.map((item) => item.label)
  const index = names.indexOf(activeName.value)
  const next = index < 0 ? 0 : (index + step + names.length) % names.length
  activeName.value = names[next] ?? ''
}
</script>

<style scoped>
.visitor-map__area {
  stroke: var(--ui-border-strong);
  stroke-width: 1;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.visitor-map__active {
  fill: none;
  stroke: var(--ui-text);
  stroke-width: 2;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
</style>
