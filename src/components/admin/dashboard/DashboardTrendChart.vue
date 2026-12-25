<template>
  <div>
    <!-- Một điểm dừng Tab cho cả biểu đồ; mũi tên trái/phải di chuyển giữa các ngày. -->
    <div
      ref="wrapper"
      class="trend-chart relative rounded-[var(--ui-radius-sm)] outline-none focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)]"
      role="group"
      tabindex="0"
      :aria-label="groupLabel"
      @pointermove="onPointerMove"
      @pointerdown="onPointerMove"
      @pointerleave="onPointerLeave"
      @focus="onFocus"
      @blur="activeIndex = null"
      @keydown="onKeydown"
    >
      <svg
        class="block w-full"
        :viewBox="`0 0 ${width} ${HEIGHT}`"
        :height="HEIGHT"
        aria-hidden="true"
        focusable="false"
      >
        <!-- Lưới ngang + nhãn trục y -->
        <g v-for="tick in yTicks" :key="tick.value">
          <line
            class="trend-chart__grid"
            :x1="geometry.padLeft"
            :x2="width - PAD_RIGHT"
            :y1="tick.y"
            :y2="tick.y"
          />
          <text
            class="trend-chart__label"
            :x="geometry.padLeft - 8"
            :y="tick.y"
            text-anchor="end"
            dominant-baseline="middle"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- Đường gióng theo ngày đang chọn -->
        <line
          v-if="active"
          class="trend-chart__crosshair"
          :x1="active.x"
          :x2="active.x"
          :y1="PAD_TOP"
          :y2="baselineY"
        />

        <path v-if="areaPath" class="trend-chart__area" :d="areaPath" />
        <path v-if="linePath" class="trend-chart__line" :d="linePath" />
        <!-- Chỉ có một ngày thì không vẽ được đường: hiện một chấm. -->
        <circle
          v-if="singlePoint"
          class="trend-chart__dot"
          :cx="singlePoint.x"
          :cy="singlePoint.y"
          r="5"
        />
        <circle v-if="active" class="trend-chart__dot" :cx="active.x" :cy="active.y" r="5" />

        <!-- Nhãn ngày: tự thưa bớt theo bề rộng để không đè nhau trên màn hình hẹp -->
        <text
          v-for="label in xLabels"
          :key="label.date"
          class="trend-chart__label"
          :x="label.x"
          :y="HEIGHT - 6"
          text-anchor="middle"
        >
          {{ label.text }}
        </text>
      </svg>

      <p
        v-if="isEmpty"
        class="pointer-events-none absolute inset-x-0 top-1/3 px-10 text-center text-sm text-[var(--ui-text-soft)]"
      >
        Chưa có dữ liệu trong khoảng thời gian này.
      </p>

      <div
        v-if="active"
        class="pointer-events-none absolute top-1 z-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs whitespace-nowrap shadow-md"
        :style="tooltipStyle"
      >
        <p class="font-semibold text-[var(--ui-text)]">{{ active.valueText }}</p>
        <p v-if="active.secondaryText" class="mt-0.5 text-[var(--ui-text-muted)]">
          {{ active.secondaryText }}
        </p>
        <p class="mt-0.5 text-[var(--ui-text-soft)]">{{ active.dateText }}</p>
      </div>
    </div>

    <!-- Đọc cho trình đọc màn hình khi di chuyển bằng bàn phím -->
    <p class="sr-only" aria-live="polite" aria-atomic="true">{{ activeAnnouncement }}</p>

    <!-- Bảng số liệu thay thế cho biểu đồ -->
    <div class="sr-only">
      <table>
        <caption>
          {{
            title
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">Ngày</th>
            <th scope="col">{{ seriesLabel }}</th>
            <th v-if="secondaryLabel" scope="col">{{ secondaryLabel }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="point in points" :key="point.date">
            <th scope="row">{{ formatFullDate(point.date) }}</th>
            <td>{{ formatCount(point.value) }}</td>
            <td v-if="secondaryLabel">{{ formatCount(point.secondary) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatCount, formatDayMonth, formatFullDate, niceTicks } from '@/modules/analytics/helpers'

const props = withDefaults(
  defineProps<{
    // `value` được vẽ thành đường; `secondary` chỉ hiện trong tooltip và bảng số liệu.
    points: { date: string; value: number; secondary?: number }[]
    title: string
    // Tên cột trong bảng số liệu, ví dụ "Lượt xem".
    seriesLabel: string
    // Đơn vị đi kèm con số trong tooltip, ví dụ "lượt xem".
    unit?: string
    secondaryLabel?: string
    secondaryUnit?: string
  }>(),
  { unit: '', secondaryLabel: '', secondaryUnit: '' },
)

const HEIGHT = 220
const PAD_TOP = 12
const PAD_BOTTOM = 28
// Điểm cuối nằm sát mép phải nên chừa chỗ cho nửa nhãn ngày cuối.
const PAD_RIGHT = 18
// Khoảng cách tối thiểu giữa hai nhãn ngày ("26/11" rộng khoảng 30px ở cỡ chữ 11px).
const LABEL_MIN_GAP = 46

const wrapper = ref<HTMLElement | null>(null)
// viewBox lấy đúng bề rộng thật của khung nên chữ giữ nguyên cỡ ở mọi màn hình; trước khi đo
// xong (hoặc không có ResizeObserver) SVG vẫn co giãn theo viewBox nên không tràn ngang.
const width = ref(640)
const activeIndex = ref<number | null>(null)
let observer: ResizeObserver | null = null

onMounted(() => {
  const element = wrapper.value
  if (!element) return
  if (element.clientWidth) width.value = element.clientWidth
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver((entries) => {
    const measured = entries[0]?.contentRect.width
    if (measured) width.value = Math.round(measured)
  })
  observer.observe(element)
})

onBeforeUnmount(() => observer?.disconnect())

const maxValue = computed(() => props.points.reduce((max, point) => Math.max(max, point.value), 0))
const isEmpty = computed(() => maxValue.value <= 0)

const tickValues = computed(() => niceTicks(isEmpty.value ? 4 : maxValue.value))
const axisMax = computed(() => tickValues.value[tickValues.value.length - 1] || 1)

function withUnit(value: number | undefined, unit: string) {
  return unit ? `${formatCount(value)} ${unit}` : formatCount(value)
}

const geometry = computed(() => {
  const longestTick = tickValues.value.reduce(
    (longest, value) => Math.max(longest, formatCount(value).length),
    1,
  )
  const padLeft = Math.max(28, Math.round(longestTick * 6.4) + 14)
  const plotWidth = Math.max(40, width.value - padLeft - PAD_RIGHT)
  const count = props.points.length
  return {
    padLeft,
    plotWidth,
    plotHeight: HEIGHT - PAD_TOP - PAD_BOTTOM,
    step: count > 1 ? plotWidth / (count - 1) : 0,
  }
})

const baselineY = computed(() => PAD_TOP + geometry.value.plotHeight)

function xAt(index: number) {
  const { padLeft, plotWidth, step } = geometry.value
  return props.points.length > 1 ? padLeft + step * index : padLeft + plotWidth / 2
}

function yAt(value: number) {
  return baselineY.value - (Math.max(0, value) / axisMax.value) * geometry.value.plotHeight
}

function round(value: number) {
  return Math.round(value * 10) / 10
}

const yTicks = computed(() =>
  tickValues.value.map((value) => ({ value, y: round(yAt(value)), label: formatCount(value) })),
)

const linePath = computed(() => {
  if (props.points.length < 2) return ''
  return props.points
    .map((point, index) => `${index ? 'L' : 'M'}${round(xAt(index))},${round(yAt(point.value))}`)
    .join(' ')
})

const areaPath = computed(() => {
  if (!linePath.value) return ''
  const last = round(xAt(props.points.length - 1))
  return `${linePath.value} L${last},${baselineY.value} L${round(xAt(0))},${baselineY.value} Z`
})

const singlePoint = computed(() => {
  const [point] = props.points
  if (props.points.length !== 1 || !point) return null
  return { x: round(xAt(0)), y: round(yAt(point.value)) }
})

const xLabels = computed(() => {
  const count = props.points.length
  if (!count) return []
  const maxLabels = Math.max(2, Math.floor(geometry.value.plotWidth / LABEL_MIN_GAP))
  const every = Math.max(1, Math.ceil(count / maxLabels))
  // Neo theo ngày mới nhất để nhãn cuối luôn là ngày kết thúc kỳ.
  return props.points
    .map((point, index) => ({ point, index }))
    .filter(({ index }) => (count - 1 - index) % every === 0)
    .map(({ point, index }) => ({
      date: point.date,
      x: round(xAt(index)),
      text: formatDayMonth(point.date),
    }))
})

const active = computed(() => {
  const index = activeIndex.value
  const point = index === null ? undefined : props.points[index]
  if (index === null || !point) return null
  return {
    x: round(xAt(index)),
    y: round(yAt(point.value)),
    dateText: formatFullDate(point.date),
    valueText: withUnit(point.value, props.unit),
    secondaryText: props.secondaryLabel ? withUnit(point.secondary, props.secondaryUnit) : '',
  }
})

const activeAnnouncement = computed(() => {
  if (!active.value) return ''
  const { dateText, valueText, secondaryText } = active.value
  return secondaryText ? `${dateText}: ${valueText}, ${secondaryText}` : `${dateText}: ${valueText}`
})

// Tooltip nằm bên phải điểm đang chọn, lật sang trái ở nửa phải để không tràn khung.
const tooltipStyle = computed(() => {
  if (!active.value) return {}
  return active.value.x > width.value / 2
    ? { right: `${Math.round(width.value - active.value.x + 10)}px` }
    : { left: `${Math.round(active.value.x + 10)}px` }
})

const groupLabel = computed(() => {
  const count = props.points.length
  if (!count) return `${props.title}. Chưa có dữ liệu.`
  return `${props.title}, ${count} ngày. Dùng phím mũi tên trái và phải để xem từng ngày.`
})

function clampIndex(index: number) {
  return Math.min(props.points.length - 1, Math.max(0, index))
}

function onPointerMove(event: PointerEvent) {
  const element = wrapper.value
  if (!element || !props.points.length) return
  const rect = element.getBoundingClientRect()
  if (!rect.width) return
  const x = ((event.clientX - rect.left) / rect.width) * width.value
  const { padLeft, step } = geometry.value
  activeIndex.value = step ? clampIndex(Math.round((x - padLeft) / step)) : 0
}

function onPointerLeave() {
  // Giữ tooltip nếu người dùng đang điều khiển bằng bàn phím.
  if (document.activeElement !== wrapper.value) activeIndex.value = null
}

function onFocus() {
  if (activeIndex.value === null && props.points.length) {
    activeIndex.value = props.points.length - 1
  }
}

function onKeydown(event: KeyboardEvent) {
  const count = props.points.length
  if (!count) return
  const current = activeIndex.value ?? count - 1
  let next: number | null
  if (event.key === 'ArrowLeft') next = clampIndex(current - 1)
  else if (event.key === 'ArrowRight') next = clampIndex(current + 1)
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = count - 1
  else if (event.key === 'Escape') next = null
  else return
  event.preventDefault()
  activeIndex.value = next
}
</script>

<style scoped>
.trend-chart {
  touch-action: pan-y;
}
.trend-chart__grid {
  stroke: var(--ui-border);
  stroke-width: 1;
  shape-rendering: crispEdges;
}
.trend-chart__label {
  fill: var(--ui-text-soft);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.trend-chart__line {
  fill: none;
  stroke: var(--ui-primary);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.trend-chart__area {
  fill: var(--ui-primary);
  opacity: 0.1;
}
.trend-chart__dot {
  fill: var(--ui-primary);
  stroke: var(--ui-surface);
  stroke-width: 2;
}
.trend-chart__crosshair {
  stroke: var(--ui-border-strong);
  stroke-width: 1;
}
</style>
