<template>
  <!-- <ClientOnly>: Teleport tới body không hydrate được khi SSR, nên chỉ render sau khi mount. -->
  <ClientOnly>
    <Teleport to="body">
      <div
        v-if="visible"
        ref="menuRef"
        class="rte-context-menu rte-context-menu__panel"
        role="menu"
        aria-label="Thao tác trong khung soạn thảo"
        :style="{ left: `${position.x}px`, top: `${position.y}px` }"
        @mousedown.prevent
        @contextmenu.prevent
      >
        <div
          v-for="(item, index) in items"
          :key="item.key"
          class="rte-context-menu__row"
          :class="{ 'is-separated': item.separated }"
        >
          <button
            type="button"
            role="menuitem"
            tabindex="-1"
            class="rte-context-menu__item"
            :class="{
              'is-active': index === activeIndex || index === openIndex,
              'is-danger': item.danger,
            }"
            :aria-haspopup="item.children ? 'menu' : undefined"
            :aria-expanded="item.children ? index === openIndex : undefined"
            :disabled="item.disabled"
            @mouseenter="onItemEnter(index)"
            @click="choose(item, index)"
          >
            <component :is="item.icon" class="rte-context-menu__icon" aria-hidden="true" />
            <span class="rte-context-menu__label">{{ item.label }}</span>
            <span v-if="item.shortcut" class="rte-context-menu__hint">{{ item.shortcut }}</span>
            <ChevronRight v-if="item.children" class="rte-context-menu__arrow" aria-hidden="true" />
          </button>
          <div
            v-if="item.children && index === openIndex"
            ref="subRef"
            class="rte-context-menu__sub rte-context-menu__panel"
            :class="{ 'is-flipped': subPlace.flipped }"
            :style="{ top: `${subPlace.top}px` }"
            role="menu"
            :aria-label="item.label"
            @mouseenter="onSubEnter(index)"
          >
            <button
              v-for="(child, childIndex) in item.children"
              :key="child.key"
              type="button"
              role="menuitem"
              tabindex="-1"
              class="rte-context-menu__item"
              :class="{ 'is-active': childIndex === subIndex, 'is-danger': child.danger }"
              :disabled="child.disabled"
              @mouseenter="subIndex = childIndex"
              @click="choose(child, childIndex)"
            >
              <component :is="child.icon" class="rte-context-menu__icon" aria-hidden="true" />
              <span class="rte-context-menu__label">{{ child.label }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, reactive, ref, type Component } from 'vue'
import { ChevronRight } from 'lucide-vue-next'

export interface EditorMenuItem {
  key: string
  label: string
  icon: Component
  shortcut?: string
  disabled?: boolean
  /** Có đường kẻ phía trên mục này. */
  separated?: boolean
  danger?: boolean
  /** Menu con mở bên cạnh mục; khi đó bản thân mục không được chọn. */
  children?: EditorMenuItem[]
}

const emit = defineEmits<{ (e: 'select', key: string): void }>()

/** Khoảng trống (px) giữ giữa menu và mép cửa sổ. */
const EDGE = 8
/** Thời gian (ms) để con trỏ kịp đi tới menu con đang mở, băng qua các mục bên dưới mục cha. */
const SUB_CLOSE_DELAY = 250

const visible = ref(false)
const items = ref<EditorMenuItem[]>([])
const activeIndex = ref(-1)
/** Mục đang mở menu con, và mục đang được đánh dấu trong menu con đó. */
const openIndex = ref(-1)
const subIndex = ref(-1)
const subPlace = reactive({ top: -4, flipped: false })
const position = reactive({ x: 0, y: 0 })
const menuRef = ref<HTMLElement | null>(null)
const subRef = ref<HTMLElement[]>([])
let subCloseTimer: ReturnType<typeof setTimeout> | undefined

/** Mở tại một điểm của cửa sổ. Trình soạn thảo vẫn giữ focus nên vùng chọn không mất. */
async function open(x: number, y: number, menuItems: EditorMenuItem[]) {
  items.value = menuItems
  activeIndex.value = -1
  closeSub()
  Object.assign(position, { x, y })
  if (!visible.value) {
    visible.value = true
    window.addEventListener('keydown', onKeydown, true)
    window.addEventListener('mousedown', onOutside, true)
    // Bắt thao tác cuộn của người dùng, không phải sự kiện `scroll`: `scroll` của lần cuộn ngay
    // trước đó tới trễ một khung hình.
    window.addEventListener('wheel', close, true)
    window.addEventListener('touchmove', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
  }
  await nextTick()
  const menu = menuRef.value
  if (menu) {
    position.x = Math.max(EDGE, Math.min(x, window.innerWidth - menu.offsetWidth - EDGE))
    position.y = Math.max(EDGE, Math.min(y, window.innerHeight - menu.offsetHeight - EDGE))
  }
}

function close() {
  if (!visible.value) {
    return
  }
  visible.value = false
  closeSub()
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('mousedown', onOutside, true)
  window.removeEventListener('wheel', close, true)
  window.removeEventListener('touchmove', close, true)
  window.removeEventListener('resize', close)
  window.removeEventListener('blur', close)
}

/** Mở menu con cạnh mục cha: lật sang bên kia hoặc đẩy lên cao hơn khi chạm mép cửa sổ. */
async function openSub(index: number, markFirst = false) {
  clearTimeout(subCloseTimer)
  const parent = items.value[index]
  const children = parent?.children
  if (!children || parent?.disabled) {
    return
  }
  openIndex.value = index
  subIndex.value = markFirst ? children.findIndex((child) => !child.disabled) : -1
  Object.assign(subPlace, { top: -4, flipped: false })
  await nextTick()
  const sub = subRef.value[0]
  if (!sub) {
    return
  }
  const box = sub.getBoundingClientRect()
  subPlace.flipped = box.right > window.innerWidth - EDGE
  subPlace.top = Math.min(-4, -4 - (box.bottom - (window.innerHeight - EDGE)))
}

function closeSub() {
  clearTimeout(subCloseTimer)
  openIndex.value = -1
  subIndex.value = -1
}

function onItemEnter(index: number) {
  const item = items.value[index]
  activeIndex.value = index
  if (index === openIndex.value) {
    clearTimeout(subCloseTimer)
  } else if (item?.children && !item.disabled) {
    void openSub(index)
  } else if (openIndex.value >= 0) {
    clearTimeout(subCloseTimer)
    subCloseTimer = setTimeout(closeSub, SUB_CLOSE_DELAY)
  }
}

function onSubEnter(index: number) {
  clearTimeout(subCloseTimer)
  activeIndex.value = index
}

function choose(item: EditorMenuItem | undefined, index: number) {
  if (!item || item.disabled) {
    return
  }
  if (item.children) {
    void openSub(index, true)
    return
  }
  close()
  emit('select', item.key)
}

function onOutside(event: MouseEvent) {
  if (!menuRef.value?.contains(event.target as Node)) {
    close()
  }
}

/** Mục kế tiếp chọn được, tính từ `index` theo hướng `step`; -1 nếu không có. */
function nextEnabled(list: EditorMenuItem[], index: number, step: number) {
  const count = list.length
  for (let i = 0; i < count; i++) {
    index = index < 0 ? (step > 0 ? 0 : count - 1) : (index + step + count) % count
    if (!list[index]?.disabled) {
      return index
    }
  }
  return -1
}

function onKeydown(event: KeyboardEvent) {
  const parent = items.value[openIndex.value]
  const active = items.value[activeIndex.value]
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    const step = event.key === 'ArrowDown' ? 1 : -1
    if (parent?.children) {
      subIndex.value = nextEnabled(parent.children, subIndex.value, step)
    } else {
      activeIndex.value = nextEnabled(items.value, activeIndex.value, step)
    }
  } else if (event.key === 'Enter' && parent?.children && subIndex.value >= 0) {
    choose(parent.children[subIndex.value], subIndex.value)
  } else if (event.key === 'Enter' && active) {
    choose(active, activeIndex.value)
  } else if (event.key === 'ArrowRight' && !parent && active?.children) {
    void openSub(activeIndex.value, true)
  } else if ((event.key === 'ArrowLeft' || event.key === 'Escape') && parent) {
    closeSub()
  } else {
    // Phím khác đi tiếp tới trình soạn thảo như khi menu đóng; Escape thì chỉ đóng menu.
    close()
    if (event.key !== 'Escape') {
      return
    }
  }
  event.preventDefault()
  event.stopPropagation()
}

onBeforeUnmount(close)

defineExpose({ open, close })
</script>

<style scoped>
.rte-context-menu {
  position: fixed;
  /* Trên trình soạn thảo toàn màn hình, hộp thoại và các bảng nổi của thanh công cụ. */
  z-index: 1050;
  color: var(--ui-text);
}

.rte-context-menu__panel {
  min-width: 210px;
  padding: 4px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-surface);
  box-shadow: var(--ui-shadow);
}

.rte-context-menu__row {
  position: relative;
}

.rte-context-menu__sub {
  position: absolute;
  /* Đè nhẹ lên menu cha để con trỏ không rời khỏi menu trên đường sang menu con. */
  left: calc(100% - 2px);
  min-width: 190px;
}

.rte-context-menu__sub.is-flipped {
  right: calc(100% - 2px);
  left: auto;
}

.rte-context-menu__item {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 6px 12px;
  border: 0;
  border-radius: calc(var(--ui-radius-sm) - 4px);
  background: transparent;
  color: inherit;
  font-size: 14px;
  line-height: 22px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.rte-context-menu__row.is-separated {
  margin-top: 9px;
}

.rte-context-menu__row.is-separated::before {
  position: absolute;
  top: -5px;
  right: 0;
  left: 0;
  border-top: 1px solid var(--ui-border);
  content: '';
}

.rte-context-menu__item.is-danger {
  color: var(--ui-danger);
}

.rte-context-menu__item.is-active:not(:disabled) {
  background: var(--ui-surface-soft);
}

.rte-context-menu__item:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.rte-context-menu__icon {
  flex: none;
  width: 16px;
  height: 16px;
}

.rte-context-menu__label {
  flex: 1;
}

.rte-context-menu__hint {
  color: var(--ui-text-soft);
  font-size: 12px;
}

.rte-context-menu__arrow {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--ui-text-soft);
}
</style>
