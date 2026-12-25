<template>
  <div
    class="overflow-hidden rounded-[var(--ui-radius-md)] border border-slate-200 bg-white shadow-sm"
    :aria-busy="sortEnabled && sortBusy ? 'true' : undefined"
  >
    <div class="ui-table-scroll overflow-x-auto">
      <table
        class="min-w-full border-separate border-spacing-0 bg-white"
        :class="minWidth"
        :aria-label="ariaLabel || undefined"
      >
        <caption v-if="caption" class="sr-only">
          {{
            caption
          }}
        </caption>
        <thead class="bg-slate-50" :class="stickyHeader && 'sticky top-0 z-10'">
          <tr>
            <th v-if="sortEnabled" scope="col" :class="sortHeaderCellClass">
              <span class="sr-only">Sắp xếp</span>
            </th>
            <th
              v-for="(column, columnIndex) in displayedColumns"
              :key="column.key"
              :class="headerCellClass(column, columnIndex)"
              :style="columnStyle(column)"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody ref="tbodyRef">
          <tr v-if="loading">
            <td :colspan="columnCount" :class="emptyCellClass">
              <slot name="loading">
                <div
                  class="flex items-center justify-center gap-2 text-sm font-semibold text-slate-500"
                >
                  <span
                    class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                  />
                  {{ loadingText }}
                </div>
              </slot>
            </td>
          </tr>
          <tr v-else-if="!rows.length">
            <td :colspan="columnCount" :class="emptyCellClass">
              <slot name="empty">
                <div class="text-sm text-slate-500">
                  {{ emptyText }}
                </div>
              </slot>
            </td>
          </tr>
          <tr
            v-for="(row, rowIndex) in rows"
            :key="rowKey ? String(row[rowKey]) : rowIndex"
            :class="bodyRowClass(row, rowIndex)"
            :data-row-key="sortEnabled ? rowId(row) : undefined"
          >
            <td v-if="sortEnabled" :class="sortCellClass">
              <!-- Khi bận chỉ dùng aria-disabled: `disabled` làm nút mất focus giữa chừng. -->
              <button
                type="button"
                :class="sortHandleClass"
                :disabled="sortDisabled"
                :aria-disabled="interactionDisabled ? 'true' : undefined"
                :data-sort-key="rowId(row)"
                :aria-label="sortHandleText(row)"
                :title="sortHandleText(row)"
                @keydown="onSortHandleKeydown($event, row)"
              >
                <svg
                  class="h-4 w-4"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle cx="5.5" cy="3" r="1.4" />
                  <circle cx="10.5" cy="3" r="1.4" />
                  <circle cx="5.5" cy="8" r="1.4" />
                  <circle cx="10.5" cy="8" r="1.4" />
                  <circle cx="5.5" cy="13" r="1.4" />
                  <circle cx="10.5" cy="13" r="1.4" />
                </svg>
              </button>
            </td>
            <td
              v-for="(column, columnIndex) in displayedColumns"
              :key="column.key"
              :class="bodyCellClass(column, row, rowIndex, columnIndex)"
              :style="columnStyle(column)"
            >
              <slot
                :name="`cell-${column.key}`"
                :row="row"
                :value="row[column.key]"
                :index="rowIndex"
              >
                <span class="text-[var(--ui-text)]">{{ row[column.key] }}</span>
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="$slots.footer" class="border-t border-slate-200 bg-white px-4 py-3">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, unknown>">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type Sortable from 'sortablejs'
import { buildPositionAnchor, type TableMovePayload } from '@/lib/ordering'
import { cn } from '@/utils/cn'

const SORT_HANDLE_CLASS = 'ui-table-sort-handle'
const SORT_ROW_SELECTOR = 'tr[data-row-key]:not(.sortable-fallback)'

type TableColumn<Row extends Record<string, unknown>> = {
  key: (keyof Row & string) | string
  label: string
  align?: 'left' | 'center' | 'right'
  cellAlign?: 'left' | 'center' | 'right'
  width?: string
  class?: string | ((row: Row, index: number) => string)
  headerClass?: string
  cellClass?: string | ((row: Row, index: number) => string)
  widthClass?: string
}

const props = withDefaults(
  defineProps<{
    columns: readonly TableColumn<T>[]
    rows: T[]
    rowKey?: keyof T & string
    emptyText?: string
    loadingText?: string
    minWidth?: string
    loading?: boolean
    stickyHeader?: boolean
    striped?: boolean
    density?: 'sm' | 'md' | 'lg'
    rowClass?: string | ((row: T, index: number) => string)
    ariaLabel?: string
    caption?: string
    /** Bật kéo thả sắp xếp dòng (cần `rowKey`). Thứ tự mới chỉ đến từ `rows` của trang cha. */
    sortable?: boolean
    /** Vẫn hiện tay nắm nhưng không kéo được, ví dụ khi đang lọc danh sách. */
    sortDisabled?: boolean
    /** Đang lưu một lần chuyển chỗ: tạm khóa kéo thả và phím mũi tên. */
    sortBusy?: boolean
    /** Tên dòng cho nhãn đọc màn hình của tay nắm. Mặc định: `name`, `title`, `label` rồi khóa. */
    sortHandleLabel?: (row: T) => string
  }>(),
  {
    rowKey: undefined,
    emptyText: 'Không có dữ liệu.',
    loadingText: 'Đang tải...',
    minWidth: '',
    loading: false,
    stickyHeader: false,
    striped: false,
    density: 'md',
    rowClass: '',
    ariaLabel: '',
    caption: '',
    sortable: false,
    sortDisabled: false,
    sortBusy: false,
    sortHandleLabel: undefined,
  },
)

const emit = defineEmits<{
  move: [payload: TableMovePayload]
}>()

const cellPaddingClass = computed(() => {
  if (props.density === 'sm') return 'px-4 py-2.5'
  if (props.density === 'lg') return 'px-6 py-4'
  return 'px-5 py-3.5'
})

const emptyCellClass = computed(() =>
  cn(cellPaddingClass.value, props.density === 'lg' ? 'py-8' : 'py-6'),
)

// Thiếu `rowKey` thì không định danh được dòng nên không bật sắp xếp.
const sortEnabled = computed(() => props.sortable && Boolean(props.rowKey))
const interactionDisabled = computed(() => props.sortDisabled || props.sortBusy || props.loading)
const columnCount = computed(() => displayedColumns.value.length + (sortEnabled.value ? 1 : 0))
const rowKeys = computed(() => props.rows.map(rowId))

// Tay nắm 44px: bỏ padding của ô để cột gọn và không làm dòng cao thêm.
const sortHeaderCellClass = 'w-[52px] min-w-[52px] border-b border-slate-200 px-1'
const sortCellClass =
  'w-[52px] min-w-[52px] border-b border-slate-100 px-1 py-0 text-center align-middle'
const sortHandleClass = computed(() =>
  cn(
    SORT_HANDLE_CLASS,
    'inline-flex h-11 w-11 touch-none items-center justify-center rounded-lg text-slate-400 transition-colors',
    'focus-visible:ring-4 focus-visible:ring-[var(--ui-primary-ring)] focus-visible:outline-none',
    props.sortDisabled
      ? 'cursor-not-allowed opacity-40'
      : 'cursor-grab hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing',
  ),
)

const displayedColumns = computed<readonly TableColumn<T>[]>(() => {
  const regularColumns = props.columns.filter((column) => !isActionsColumn(column))
  const actionsColumns = props.columns.filter(isActionsColumn)
  return actionsColumns.length ? [...regularColumns, ...actionsColumns] : props.columns
})

function isActionsColumn(column: TableColumn<T>) {
  return column.key === 'actions'
}

function rowId(row: T) {
  return props.rowKey ? String(row[props.rowKey]) : ''
}

function sortHandleText(row: T) {
  const name = props.sortHandleLabel?.(row) ?? row.name ?? row.title ?? row.label ?? rowId(row)
  return `Sắp xếp ${String(name)}. Kéo hoặc dùng phím mũi tên lên, xuống để đổi vị trí.`
}

function alignClass(align?: 'left' | 'center' | 'right') {
  if (align === 'center') return 'text-center'
  if (align === 'right') return 'text-right'
  return 'text-left'
}

function resolveDynamicClass(
  value: string | ((row: T, index: number) => string) | undefined,
  row: T,
  index: number,
) {
  return typeof value === 'function' ? value(row, index) : value
}

function columnStyle(column: TableColumn<T>) {
  return column.width ? { width: column.width, minWidth: column.width } : undefined
}

function defaultBodyAlignClass(index: number) {
  if (index === 0) return 'text-left'
  if (index === displayedColumns.value.length - 1) return 'text-right'
  return 'text-center'
}

function defaultHeaderAlignClass(index: number) {
  if (index === 0) return 'text-left'
  if (index === displayedColumns.value.length - 1) return 'text-right'
  return 'text-center'
}

function headerCellClass(column: TableColumn<T>, columnIndex: number) {
  return cn(
    cellPaddingClass.value,
    'align-middle border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500',
    column.align ? alignClass(column.align) : defaultHeaderAlignClass(columnIndex),
    column.widthClass,
    column.headerClass,
    isActionsColumn(column) &&
      'sticky right-0 z-20 border-l border-slate-200 bg-slate-50 shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.45)]',
  )
}

function bodyRowClass(row: T, index: number) {
  return cn(
    'group align-middle hover:bg-[var(--ui-surface-muted)]/70',
    'transition-colors hover:bg-slate-50',
    props.striped && index % 2 === 1 && 'bg-slate-50/50',
    resolveDynamicClass(props.rowClass, row, index),
  )
}

function bodyCellClass(column: TableColumn<T>, row: T, index: number, columnIndex: number) {
  return cn(
    cellPaddingClass.value,
    'align-middle border-b border-slate-100 text-sm text-slate-600 last:border-b-0',
    column.cellAlign || column.align
      ? alignClass(column.cellAlign || column.align)
      : defaultBodyAlignClass(columnIndex),
    column.widthClass,
    resolveDynamicClass(column.class, row, index),
    resolveDynamicClass(column.cellClass, row, index),
    isActionsColumn(column) &&
      'sticky right-0 z-[5] border-l border-slate-200 bg-white shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.45)] group-hover:bg-slate-50',
    isActionsColumn(column) && props.striped && index % 2 === 1 && 'bg-slate-50',
  )
}

// ---- Kéo thả sắp xếp (chỉ chạy phía client, khi `sortable` bật) ----
const tbodyRef = ref<HTMLTableSectionElement | null>(null)
let sortableInstance: Sortable | null = null
let unmounted = false
// Node đứng ngay sau dòng lúc bắt đầu kéo, để trả dòng về đúng chỗ Vue đang quản lý.
let dragNextSibling: Node | null = null
// Dòng vừa chuyển bằng bàn phím: sau khi bảng vẽ lại thì trả focus về tay nắm của dòng đó.
let pendingFocusKey: string | null = null

function sortRowElements(tbody: HTMLElement) {
  return Array.from(tbody.querySelectorAll<HTMLElement>(`:scope > ${SORT_ROW_SELECTOR}`))
}

function onSortHandleKeydown(event: KeyboardEvent, row: T) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
  // Đang đứng ở tay nắm thì mũi tên là phím đổi vị trí, không cuộn trang (kể cả lúc tạm khóa).
  event.preventDefault()
  if (interactionDisabled.value) return

  const id = rowId(row)
  const keys = rowKeys.value
  const currentIndex = keys.indexOf(id)
  const nextIndex = currentIndex + (event.key === 'ArrowUp' ? -1 : 1)
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= keys.length) return

  const reordered = [...keys]
  reordered.splice(currentIndex, 1)
  reordered.splice(nextIndex, 0, id)
  const anchor = buildPositionAnchor(reordered, id, currentIndex)
  if (!anchor) return

  pendingFocusKey = id
  emit('move', { id, anchor })
  // Trang cha bỏ qua lần chuyển (không đổi `rows`, không báo bận): thôi không chờ trả focus.
  void nextTick(() => {
    if (!props.sortBusy && pendingFocusKey === id) pendingFocusKey = null
  })
}

// Vue dời node <tr> khi đổi thứ tự, trình duyệt làm rơi focus của nút nằm trong dòng bị dời.
function restoreSortHandleFocus() {
  const key = pendingFocusKey
  const tbody = tbodyRef.value
  if (!key || !tbody) return

  const handle = Array.from(
    tbody.querySelectorAll<HTMLButtonElement>(`.${SORT_HANDLE_CLASS}`),
  ).find((candidate) => candidate.dataset.sortKey === key)
  const active = document.activeElement
  const focusWasLost = !active || active === document.body
  // Người dùng đã tự chuyển focus sang chỗ khác thì không kéo focus về nữa.
  if (!handle || (!focusWasLost && active !== handle)) {
    pendingFocusKey = null
    return
  }
  handle.focus()
  if (!interactionDisabled.value) pendingFocusKey = null
}

// Trả dòng vừa thả về vị trí cũ trong DOM: Vue quản lý DOM, thứ tự mới chỉ đến từ `rows`.
function restoreDraggedRow(tbody: HTMLElement, item: HTMLElement) {
  const sibling = dragNextSibling
  dragNextSibling = null
  if (!sibling || sibling.parentNode === tbody) {
    tbody.insertBefore(item, sibling)
    return
  }
  // Hiếm gặp: bảng vẽ lại giữa lúc kéo nên mốc cũ không còn; đặt lại theo thứ tự của `rows`.
  const keys = rowKeys.value
  const nextKey = keys[keys.indexOf(item.dataset.rowKey ?? '') + 1]
  const nextRow = sortRowElements(tbody).find((row) => row.dataset.rowKey === nextKey)
  tbody.insertBefore(item, nextRow ?? null)
}

// Bản sao đi theo con trỏ là <tr> tách khỏi bảng nên mất độ rộng cột: chép lại từ dòng gốc.
function syncDragGhostWidths(tbody: HTMLElement, item: HTMLElement) {
  const ghost = tbody.querySelector<HTMLElement>(':scope > .sortable-fallback')
  if (!ghost) return
  Array.from(item.children).forEach((cell, index) => {
    const ghostCell = ghost.children[index]
    if (!(ghostCell instanceof HTMLElement)) return
    const width = `${cell.getBoundingClientRect().width}px`
    ghostCell.style.boxSizing = 'border-box'
    ghostCell.style.width = width
    ghostCell.style.minWidth = width
    ghostCell.style.maxWidth = width
  })
}

function destroySortable() {
  sortableInstance?.destroy()
  sortableInstance = null
}

async function syncSortable() {
  const tbody = tbodyRef.value
  if (!sortEnabled.value || !tbody) {
    destroySortable()
    return
  }
  if (!sortableInstance) {
    // Nạp động: chỉ bảng bật `sortable` mới tải sortablejs, và không bao giờ chạy lúc SSR.
    const { default: SortableJs } = await import('sortablejs')
    if (unmounted || !sortEnabled.value || tbodyRef.value !== tbody) return
    sortableInstance ??= SortableJs.create(tbody, {
      handle: `.${SORT_HANDLE_CLASS}`,
      draggable: SORT_ROW_SELECTOR,
      animation: 150,
      // Kéo bằng sự kiện chuột/chạm của Sortable thay cho HTML5 drag-and-drop: Firefox không
      // cho bắt đầu kéo HTML5 từ <button>, mà tay nắm phải là <button> để dùng được bàn phím.
      forceFallback: true,
      fallbackTolerance: 4,
      ghostClass: 'ui-table-sort-ghost',
      dragClass: 'ui-table-sort-drag',
      onStart(event) {
        dragNextSibling = event.item.nextSibling
        syncDragGhostWidths(tbody, event.item)
      },
      onEnd(event) {
        const { item, from } = event
        const movedId = item.dataset.rowKey
        const droppedKeys = sortRowElements(from).map((row) => row.dataset.rowKey ?? '')
        restoreDraggedRow(from, item)
        if (!movedId) return
        const anchor = buildPositionAnchor(droppedKeys, movedId, rowKeys.value.indexOf(movedId))
        if (anchor) emit('move', { id: movedId, anchor })
      },
    })
  }
  sortableInstance.option('disabled', interactionDisabled.value)
}

onMounted(() => void syncSortable())
watch([sortEnabled, interactionDisabled], () => void syncSortable())
watch([() => props.rows, interactionDisabled], restoreSortHandleFocus, { flush: 'post' })
onBeforeUnmount(() => {
  unmounted = true
  destroySortable()
})
</script>

<style scoped>
.ui-table-scroll {
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  touch-action: pan-x pan-y pinch-zoom;
}

/* Vị trí dòng sẽ được thả vào. */
.ui-table-sort-ghost {
  opacity: 0.35;
}

/* Bản sao của dòng đi theo con trỏ (Sortable đặt position: fixed). */
.ui-table-sort-drag {
  display: table;
  background: #fff;
  box-shadow: 0 10px 24px -10px rgb(15 23 42 / 0.45);
}
</style>
