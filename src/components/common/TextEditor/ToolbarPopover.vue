<template>
  <span
    ref="rootRef"
    class="inline-flex"
    @click.capture="onTriggerClickCapture"
    @click="onTriggerClick"
    @keydown.esc="onEscape"
  >
    <slot name="trigger" />
    <ClientOnly>
      <Teleport to="body">
        <!-- Sau lần mở đầu chỉ ẩn bằng v-show: hộp chọn màu của trình duyệt (input type="color")
             vẫn báo sự kiện sau khi bảng đã đóng, gỡ khỏi DOM thì hộp chọn màu đóng theo. -->
        <div
          v-if="rendered"
          v-show="open"
          ref="panelRef"
          class="fixed z-[80] max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] text-sm text-[var(--ui-text)] shadow-xl"
          :class="role === 'menu' ? 'min-w-52 p-1' : 'p-3'"
          :style="panelStyle"
          :role="role"
          :aria-label="label"
          @keydown="onPanelKeydown"
        >
          <slot />
        </div>
      </Teleport>
    </ClientOnly>
  </span>
</template>

<script setup lang="ts">
// Popover/menu nhỏ của thanh công cụ, đóng mở theo `v-model:open` (UiPopover tự giữ trạng thái
// nên không dùng được cho các popover mà trình soạn thảo cần mở/đóng bằng code).
// <ClientOnly>: Teleport tới body không hydrate được khi SSR, nên chỉ render sau khi mount.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** Tên của bảng nổi cho trình đọc màn hình. */
    label: string
    /** `menu`: các mục `role="menuitem"` đi được bằng phím mũi tên. */
    role?: 'dialog' | 'menu'
    /** Nút mở đang bị khóa: bấm vào không mở. */
    disabled?: boolean
  }>(),
  {
    role: 'dialog',
    disabled: false,
  },
)

const emit = defineEmits<{ 'update:open': [open: boolean] }>()

/** Khoảng cách (px) giữa bảng nổi và mép cửa sổ / nút mở. */
const EDGE = 8
const GAP = 6
const FOCUSABLE_SELECTOR =
  'input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
const MENU_ITEM_SELECTOR = '[role^="menuitem"]:not([disabled])'

const rootRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const rendered = ref(false)
// Ẩn tới khi đo xong vị trí để bảng không nháy ở góc màn hình.
const panelStyle = ref<Record<string, string>>({ top: '0px', left: '0px', visibility: 'hidden' })

function focusableElements() {
  return Array.from(panelRef.value?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])
}

function focusTrigger() {
  rootRef.value?.querySelector<HTMLElement>('button, [tabindex]')?.focus()
}

function close(returnFocus = false) {
  emit('update:open', false)
  if (returnFocus) {
    focusTrigger()
  }
}

async function updatePosition() {
  if (!props.open) {
    return
  }
  await nextTick()
  const anchor = rootRef.value?.getBoundingClientRect()
  const panel = panelRef.value
  if (!anchor || !panel) {
    return
  }
  const left = Math.max(EDGE, Math.min(anchor.left, window.innerWidth - panel.offsetWidth - EDGE))
  let top = anchor.bottom + GAP
  // Không đủ chỗ phía dưới mà phía trên vừa: mở lên trên nút.
  const topAbove = anchor.top - GAP - panel.offsetHeight
  if (top + panel.offsetHeight > window.innerHeight - EDGE && topAbove >= EDGE) {
    top = topAbove
  }
  panelStyle.value = { top: `${top}px`, left: `${left}px` }
}

// Đối tượng sự kiện (scroll/resize) không dùng tới.
function onViewportChange() {
  void updatePosition()
}

// Trạng thái lúc cú bấm bắt đầu (pha capture, trước handler của nút mở): nút có thể tự bật
// `open` trong handler của nó, và Vue kịp render lại trước khi sự kiện nổi lên tới đây.
let openAtClickStart = false

function onTriggerClickCapture() {
  openAtClickStart = props.open
}

function onTriggerClick() {
  if (props.disabled) {
    return
  }
  emit('update:open', !openAtClickStart)
}

// Bắt Esc trước khi lên tới document để không đóng luôn modal đang chứa trình soạn thảo.
function onEscape(event: KeyboardEvent) {
  if (!props.open) {
    return
  }
  event.stopPropagation()
  close(true)
}

function onPanelKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    onEscape(event)
    return
  }
  if (event.key === 'Tab') {
    // Bảng nằm cuối <body>: Tab ra khỏi mục đầu/cuối thì đóng và trả focus về nút mở.
    const elements = focusableElements()
    const current = document.activeElement
    const leaving = event.shiftKey
      ? current === elements[0]
      : current === elements[elements.length - 1]
    if (!elements.length || leaving) {
      event.preventDefault()
      close(true)
    }
    return
  }
  if (props.role !== 'menu') {
    return
  }
  const items = Array.from(panelRef.value?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])
  if (!items.length) {
    return
  }
  const index = items.indexOf(document.activeElement as HTMLElement)
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    items[(index + step + items.length) % items.length]?.focus()
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    items[event.key === 'Home' ? 0 : items.length - 1]?.focus()
  }
}

function onDocumentMouseDown(event: MouseEvent) {
  if (!props.open) {
    return
  }
  const target = event.target as Node | null
  if (target && (rootRef.value?.contains(target) || panelRef.value?.contains(target))) {
    return
  }
  close()
}

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) {
      return
    }
    rendered.value = true
    panelStyle.value = { top: '0px', left: '0px', visibility: 'hidden' }
    await updatePosition()
    // Bảng không nằm cạnh nút trong DOM: đưa focus vào để dùng được bằng bàn phím.
    if (props.open) {
      const first =
        props.role === 'menu'
          ? panelRef.value?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)
          : focusableElements()[0]
      first?.focus({ preventScroll: true })
    }
  },
)

onMounted(() => {
  // Capture: vẫn nhận được khi phần tử bên dưới chặn sự kiện nổi bọt.
  document.addEventListener('mousedown', onDocumentMouseDown, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocumentMouseDown, true)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>
