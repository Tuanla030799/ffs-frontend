<template>
  <span ref="rootRef" class="color-button">
    <button
      type="button"
      class="color-button__btn color-button__apply"
      :aria-label="label"
      :title="title"
      :disabled="disabled"
      @click="apply(lastColor)"
    >
      <slot name="icon" />
      <span class="color-button__bar" :style="{ backgroundColor: lastColor ?? 'transparent' }" />
    </button>
    <button
      ref="arrowRef"
      type="button"
      class="color-button__btn color-button__arrow"
      :aria-label="pickLabel"
      :title="pickLabel"
      aria-haspopup="dialog"
      :aria-expanded="visible"
      :disabled="disabled"
      @click="toggle"
    >
      <ChevronDown :size="10" aria-hidden="true" />
    </button>

    <!-- Teleport ra body: thanh công cụ có thể cắt (overflow) hoặc ghim (sticky) nên bảng màu
         không nằm trong đó. <ClientOnly> vì Nuxt không hydrate được Teleport. Sau lần mở đầu chỉ
         ẩn bằng v-show: hộp chọn màu của trình duyệt vẫn báo `change` khi bảng đã đóng. -->
    <ClientOnly>
      <Teleport to="body">
        <div
          v-if="rendered"
          v-show="visible"
          ref="panelRef"
          class="color-palette"
          role="dialog"
          :aria-label="pickLabel"
          :style="{ left: `${place.x}px`, top: `${place.y}px` }"
          @keydown="onPanelKeydown"
        >
          <div class="color-palette__title">Màu chủ đề</div>
          <div class="color-palette__grid">
            <button
              v-for="(item, index) in THEME_COLORS"
              :key="item.name"
              type="button"
              class="color-palette__color"
              :class="{ 'is-active': item.color === color }"
              :style="{ backgroundColor: item.color }"
              :title="item.name"
              :aria-label="item.name"
              :aria-pressed="item.color === color"
              :tabindex="index === focusIndex ? 0 : -1"
              @focus="focusIndex = index"
              @click="apply(item.color)"
            />
          </div>
          <div class="color-palette__title">Màu chuẩn</div>
          <div class="color-palette__grid">
            <button
              v-for="(item, index) in STANDARD_COLORS"
              :key="item.name"
              type="button"
              class="color-palette__color"
              :class="{ 'is-active': item.color === color }"
              :style="{ backgroundColor: item.color }"
              :title="item.name"
              :aria-label="item.name"
              :aria-pressed="item.color === color"
              :tabindex="THEME_COLORS.length + index === focusIndex ? 0 : -1"
              @focus="focusIndex = THEME_COLORS.length + index"
              @click="apply(item.color)"
            />
          </div>
          <div class="color-palette__actions">
            <button type="button" class="color-palette__action" @click="apply(null)">
              <Ban :size="14" aria-hidden="true" />
              Không màu
            </button>
            <button type="button" class="color-palette__action" @click="customInputRef?.click()">
              <Palette :size="14" aria-hidden="true" />
              Màu khác…
            </button>
            <!-- `change`, không phải `input`: chọn màu lâu đến đâu cũng chỉ là một bước hoàn tác. -->
            <input
              ref="customInputRef"
              type="color"
              class="color-palette__custom"
              tabindex="-1"
              aria-hidden="true"
              :value="color ?? lastColor ?? '#ffffff'"
              @change="apply(($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>
      </Teleport>
    </ClientOnly>
  </span>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Ban, ChevronDown, Palette } from 'lucide-vue-next'

/** Nút màu kiểu Word: biểu tượng áp dụng màu gần nhất, mũi tên mở bảng màu. */
const props = defineProps<{
  /** Màu tại con trỏ, dạng #rrggbb; null nếu không có. */
  color: string | null
  /** Màu mà biểu tượng áp dụng cho tới khi chọn màu khác. */
  initialColor: string
  label: string
  pickLabel: string
  /** Chú thích (tooltip) của biểu tượng. */
  title: string
  disabled?: boolean
}>()

const emit = defineEmits<{ apply: [color: string | null] }>()

/** Đẩy một màu về phía trắng (share > 0) hoặc đen (share < 0). */
function tint(color: string, share: number) {
  const target = share > 0 ? 255 : 0
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
  return `#${channels
    .map((channel) => Math.round(channel + (target - channel) * Math.abs(share)))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

const TINTS = [0, 0.8, 0.6, 0.4, -0.25, -0.5]

// Mỗi cột một màu, từ màu gốc xuống các sắc độ của nó, như trong Word.
const THEME_COLUMNS = [
  { name: 'Trắng', color: '#ffffff', tints: [0, -0.05, -0.15, -0.25, -0.35, -0.5] },
  { name: 'Đen', color: '#000000', tints: [0, 0.5, 0.35, 0.25, 0.15, 0.05] },
  { name: 'Xám', color: '#eeeeee', tints: [0, -0.1, -0.25, -0.5, -0.75, -0.9] },
  { name: 'Xanh đậm', color: '#44546a', tints: TINTS },
  { name: 'Xanh lam', color: '#005aaa', tints: TINTS },
  { name: 'Vàng', color: '#ffc000', tints: TINTS },
  { name: 'Cam', color: '#ed7d31', tints: TINTS },
  { name: 'Đỏ', color: '#f5222d', tints: TINTS },
  { name: 'Tím', color: '#722ed1', tints: TINTS },
  { name: 'Xanh lá', color: '#70ad47', tints: TINTS },
]

const THEME_COLORS = TINTS.flatMap((_, row) =>
  THEME_COLUMNS.map(({ name, color, tints }) => {
    const share = tints[row] ?? 0
    const change = share ? `, ${share > 0 ? 'nhạt' : 'đậm'} hơn ${Math.abs(share) * 100}%` : ''
    return { name: name + change, color: tint(color, share) }
  }),
)

const STANDARD_COLORS = [
  { name: 'Đỏ đậm', color: '#c00000' },
  { name: 'Đỏ tươi', color: '#ff0000' },
  { name: 'Vàng cam', color: '#ffc000' },
  { name: 'Vàng tươi', color: '#ffff00' },
  { name: 'Xanh lá nhạt', color: '#92d050' },
  { name: 'Xanh lá tươi', color: '#00b050' },
  { name: 'Xanh da trời', color: '#00b0f0' },
  { name: 'Xanh dương', color: '#0070c0' },
  { name: 'Xanh than', color: '#002060' },
  { name: 'Tím đậm', color: '#7030a0' },
]

/** Số ô màu trên một hàng của bảng màu. */
const COLUMNS = 10
const SWATCH_COUNT = THEME_COLORS.length + STANDARD_COLORS.length
/** Khoảng cách (px) giữa bảng màu với nút và với mép cửa sổ. */
const GAP = 6
const EDGE = 8

const visible = ref(false)
/** Bảng màu chỉ được dựng từ lần mở đầu tiên. */
const rendered = ref(false)
const customInputRef = ref<HTMLInputElement>()
const lastColor = ref<string | null>(props.initialColor)
const rootRef = ref<HTMLElement | null>(null)
const arrowRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const place = reactive({ x: 0, y: 0 })
/** Ô màu nhận Tab (roving tabindex); các ô khác di chuyển bằng phím mũi tên. */
const focusIndex = ref(0)

function apply(color: string | null) {
  lastColor.value = color
  hide()
  emit('apply', color)
}

function toggle() {
  if (visible.value) {
    hide()
  } else {
    void show()
  }
}

async function show() {
  const active = [...THEME_COLORS, ...STANDARD_COLORS].findIndex(
    (item) => item.color === props.color,
  )
  focusIndex.value = Math.max(active, 0)
  // Đặt tạm ngay dưới nút để không nháy ở góc màn hình trước khi đo được kích thước bảng màu.
  const box = rootRef.value?.getBoundingClientRect()
  Object.assign(place, { x: box?.left ?? 0, y: (box?.bottom ?? 0) + GAP })
  rendered.value = true
  visible.value = true
  await nextTick()
  updatePlace()
  focusSwatch(focusIndex.value)
}

/** Đóng bảng màu; focus đang ở trong bảng thì trả về nút mũi tên thay vì rơi ra body. */
function hide() {
  if (!visible.value) {
    return
  }
  const focusInside = Boolean(panelRef.value?.contains(document.activeElement))
  visible.value = false
  if (focusInside) {
    arrowRef.value?.focus({ preventScroll: true })
  }
}

/** Bảng màu nằm dưới nút, canh trái; hết chỗ thì lật lên trên và lùi vào trong cửa sổ. */
function updatePlace() {
  const root = rootRef.value
  const panel = panelRef.value
  if (!root || !panel || !visible.value) {
    return
  }
  const box = root.getBoundingClientRect()
  const below = box.bottom + GAP
  const fitsBelow = below + panel.offsetHeight <= window.innerHeight - EDGE
  const above = box.top - GAP - panel.offsetHeight
  place.y = fitsBelow || above < EDGE ? below : above
  place.x = Math.max(EDGE, Math.min(box.left, window.innerWidth - panel.offsetWidth - EDGE))
}

function focusSwatch(index: number) {
  const swatches = panelRef.value?.querySelectorAll<HTMLElement>('.color-palette__color')
  swatches?.[index]?.focus({ preventScroll: true })
}

function onPanelKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (event.key === 'Tab') {
    // Bảng màu nằm cuối body: Tab ra khỏi bảng thì đóng và quay lại nút mũi tên trên thanh công cụ.
    const focusable = Array.from(
      panelRef.value?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])') ?? [],
    )
    const edge = event.shiftKey ? focusable[0] : focusable[focusable.length - 1]
    if (target === edge) {
      hide()
      if (event.shiftKey) {
        event.preventDefault()
      }
    }
    return
  }
  if (!target.classList.contains('color-palette__color')) {
    return
  }
  const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -COLUMNS,
    ArrowDown: COLUMNS,
  }
  let next = focusIndex.value
  if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = SWATCH_COUNT - 1
  } else if (event.key in steps) {
    next += steps[event.key] ?? 0
  } else {
    return
  }
  event.preventDefault()
  if (next >= 0 && next < SWATCH_COUNT) {
    focusSwatch(next)
  }
}

function onOutside(event: Event) {
  const target = event.target as Node
  if (!rootRef.value?.contains(target) && !panelRef.value?.contains(target)) {
    hide()
  }
}

/** Escape chỉ đóng bảng màu, không lan tới hộp thoại hay trình soạn thảo bên dưới. */
function onWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    hide()
  }
}

function addListeners() {
  window.addEventListener('pointerdown', onOutside, true)
  window.addEventListener('keydown', onWindowKeydown, true)
  window.addEventListener('scroll', updatePlace, true)
  window.addEventListener('resize', updatePlace)
}

function removeListeners() {
  window.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('keydown', onWindowKeydown, true)
  window.removeEventListener('scroll', updatePlace, true)
  window.removeEventListener('resize', updatePlace)
}

watch(visible, (isOpen) => (isOpen ? addListeners() : removeListeners()))

// Nút bị khoá (chế độ mã nguồn, không có vùng tô nền…) thì bảng màu đang mở cũng đóng theo.
watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      visible.value = false
    }
  },
)

onBeforeUnmount(removeListeners)

defineExpose({
  close: () => {
    visible.value = false
  },
})
</script>

<style scoped>
/* Cùng cỡ với các nút khác trên thanh công cụ (32px, bo 6px). */
.color-button {
  display: inline-flex;
  flex: none;
  border-radius: 6px;
  color: var(--ui-text-muted);
}

.color-button__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background-color 0.15s;
}

.color-button__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.color-button__btn:focus-visible {
  position: relative;
  outline: 2px solid var(--ui-primary);
  outline-offset: 1px;
}

.color-button__apply {
  flex-direction: column;
  width: 30px;
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

/* Biểu tượng truyền qua slot: cùng cỡ 16px với các nút khác. */
.color-button__apply :slotted(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}

.color-button__arrow {
  width: 16px;
  min-width: 16px;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}

/* Hai nửa hiện như một nút. */
.color-button:hover > .color-button__btn:not(:disabled) {
  background: rgb(128 128 128 / 14%);
  color: var(--ui-text);
}

.color-button > .color-button__btn:not(:disabled):hover {
  background: rgb(128 128 128 / 26%);
}

.color-button__bar {
  width: 14px;
  height: 4px;
  margin-top: 1px;
  border-radius: 1px;
  outline: 1px solid rgb(128 128 128 / 35%);
}

.color-palette {
  position: fixed;
  /* Cùng lớp với các bảng nổi khác của thanh công cụ, trên hộp thoại (50) và toast (60). */
  z-index: 80;
  box-sizing: content-box;
  width: 222px;
  padding: 12px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-surface);
  box-shadow: var(--ui-shadow);
  color: var(--ui-text);
}

.color-palette__title {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  opacity: 0.75;
}

.color-palette__grid {
  display: grid;
  grid-template-columns: repeat(10, 18px);
  gap: 4px;
  justify-content: space-between;
  margin-bottom: 12px;
}

.color-palette__color {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid rgb(128 128 128 / 40%);
  border-radius: 2px;
  cursor: pointer;
}

.color-palette__color:hover,
.color-palette__color:focus-visible,
.color-palette__color.is-active {
  outline: 2px solid #faad14;
}

.color-palette__actions {
  position: relative;
  padding-top: 6px;
  border-top: 1px solid rgb(128 128 128 / 25%);
}

.color-palette__action {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 5px 8px;
  border-radius: 6px;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.color-palette__action:hover,
.color-palette__action:focus-visible {
  outline: none;
  background: var(--ui-surface-soft);
}

.color-palette__action:focus-visible {
  box-shadow: 0 0 0 3px var(--ui-primary-ring);
}

/* Chỉ dùng hộp chọn màu của trình duyệt: nó mở cạnh vị trí ô này. */
.color-palette__custom {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  opacity: 0;
  pointer-events: none;
}
</style>
