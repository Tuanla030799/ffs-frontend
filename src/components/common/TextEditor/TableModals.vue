<template>
  <!-- Modal Chèn bảng tùy chỉnh -->
  <UiModal
    :open="insertVisible"
    title="Chèn bảng tùy chỉnh"
    max-width="md"
    @close="insertVisible = false"
  >
    <div class="space-y-3.5">
      <div class="grid grid-cols-2 gap-3">
        <EditorNumberInput
          label="Số hàng"
          :value="insertForm.rows"
          :min="1"
          :max="30"
          @change="insertForm.rows = $event"
        />
        <EditorNumberInput
          label="Số cột"
          :value="insertForm.cols"
          :min="1"
          :max="15"
          @change="insertForm.cols = $event"
        />
      </div>

      <UiSwitch v-model="insertForm.withHeaderRow" label="Hàng tiêu đề (in đậm, nền xám)" />

      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-1.5">
          <UiSelect
            v-model="insertForm.tableWidthPreset"
            label="Độ rộng bảng"
            :options="INSERT_WIDTH_OPTIONS"
          />
          <UiInput
            v-if="insertForm.tableWidthPreset === 'custom'"
            v-model="insertForm.customWidth"
            placeholder="Ví dụ: 600px hoặc 80%"
            aria-label="Độ rộng bảng tùy chỉnh"
          />
        </div>

        <UiSelect v-model="insertForm.borderPreset" label="Đường viền" :options="BORDER_OPTIONS" />
      </div>

      <div
        v-if="insertForm.borderPreset !== 'none'"
        class="flex items-center gap-2.5"
        role="group"
        aria-label="Màu viền"
      >
        <span class="tm-label tm-label--inline">Màu viền:</span>
        <div class="tm-swatches">
          <button
            v-for="c in TABLE_BORDER_COLORS"
            :key="c"
            type="button"
            class="tm-color-dot"
            :class="{ 'is-active': insertForm.borderColor === c }"
            :style="{ backgroundColor: c }"
            :aria-label="`Màu viền ${c}`"
            :aria-pressed="insertForm.borderColor === c"
            :title="c"
            @click="insertForm.borderColor = c"
          />
          <input
            v-model="insertForm.borderColor"
            type="color"
            class="tm-color-picker"
            aria-label="Màu viền khác"
            title="Màu khác"
          />
        </div>
      </div>
    </div>

    <div class="tm-footer">
      <UiButton variant="secondary" @click="insertVisible = false">Hủy</UiButton>
      <UiButton @click="submitInsert">Chèn bảng</UiButton>
    </div>
  </UiModal>

  <!-- Modal Tùy chỉnh bảng / hàng / cột / ô -->
  <UiModal
    :open="formatVisible"
    title="Tùy chỉnh bảng / hàng / cột / ô"
    max-width="lg"
    @close="formatVisible = false"
  >
    <div class="space-y-3.5">
      <div
        v-if="metaSummary"
        class="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] px-2.5 py-1.5 text-xs text-[var(--ui-text-muted)]"
      >
        {{ metaSummary }}
      </div>

      <div role="group" :aria-labelledby="scopeLabelId">
        <p :id="scopeLabelId" class="tm-label">Phạm vi áp dụng</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="item in SCOPE_OPTIONS"
            :key="item.value"
            type="button"
            class="tm-segment"
            :class="{ 'is-active': formatForm.scope === item.value }"
            :aria-pressed="formatForm.scope === item.value"
            @click="formatForm.scope = item.value"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <EditorNumberInput
          label="Rộng cột (px)"
          placeholder="Tự động"
          :value="formatForm.colWidthPx"
          :min="40"
          :max="1200"
          @change="formatForm.colWidthPx = $event ?? undefined"
        />
        <EditorNumberInput
          label="Cao hàng (px)"
          placeholder="Tự động"
          :value="formatForm.rowHeightPx"
          :min="24"
          :max="800"
          @change="formatForm.rowHeightPx = $event ?? undefined"
        />
        <UiSelect
          v-model="formatForm.tableWidthPreset"
          label="Độ rộng bảng"
          :options="FORMAT_WIDTH_OPTIONS"
        />
      </div>

      <UiInput
        v-if="formatForm.tableWidthPreset === 'custom'"
        v-model="formatForm.customTableWidth"
        placeholder="Nhập độ rộng bảng (vd: 640px hoặc 80%)"
        aria-label="Độ rộng bảng tùy chỉnh"
      />

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <UiSelect
          v-model="formatForm.borderPreset"
          label="Kiểu & độ đậm viền"
          :options="FORMAT_BORDER_OPTIONS"
        />

        <div role="group" :aria-labelledby="borderColorLabelId">
          <p :id="borderColorLabelId" class="tm-label">Màu viền</p>
          <div class="tm-swatches tm-swatches--tall">
            <button
              v-for="c in TABLE_BORDER_COLORS"
              :key="c"
              type="button"
              class="tm-color-dot"
              :class="{ 'is-active': formatForm.borderColor === c }"
              :style="{ backgroundColor: c }"
              :aria-label="`Màu viền ${c}`"
              :aria-pressed="formatForm.borderColor === c"
              :title="c"
              @click="formatForm.borderColor = c"
            />
            <input
              :value="formatForm.borderColor || '#d9d9d9'"
              type="color"
              class="tm-color-picker"
              aria-label="Màu viền khác"
              title="Màu khác"
              @input="formatForm.borderColor = ($event.target as HTMLInputElement).value"
            />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <UiSelect
          v-model="formatForm.padding"
          label="Khoảng đệm trong ô"
          :options="PADDING_OPTIONS"
        />
        <UiSelect
          v-model="formatForm.verticalAlign"
          label="Căn dọc nội dung"
          :options="VERTICAL_ALIGN_OPTIONS"
        />
      </div>

      <div role="group" :aria-labelledby="bgLabelId">
        <p :id="bgLabelId" class="tm-label">Màu nền</p>
        <div class="tm-swatches">
          <button
            v-for="c in TABLE_BG_COLORS"
            :key="c"
            type="button"
            class="tm-color-dot"
            :class="{ 'is-active': formatForm.backgroundColor === c }"
            :style="{ backgroundColor: c }"
            :aria-label="`Màu nền ${c}`"
            :aria-pressed="formatForm.backgroundColor === c"
            :title="c"
            @click="formatForm.backgroundColor = c"
          />
          <input
            :value="formatForm.backgroundColor || '#ffffff'"
            type="color"
            class="tm-color-picker"
            aria-label="Màu nền khác"
            title="Màu khác"
            @input="formatForm.backgroundColor = ($event.target as HTMLInputElement).value"
          />
          <button type="button" class="tm-link" @click="formatForm.backgroundColor = ''">
            Xóa màu nền
          </button>
        </div>
      </div>
    </div>

    <div class="tm-footer">
      <UiButton variant="secondary" @click="formatVisible = false">Đóng</UiButton>
      <UiButton @click="submitFormat">Áp dụng</UiButton>
    </div>
  </UiModal>
</template>

<script setup lang="ts">
import { reactive, ref, useId } from 'vue'
import type { Editor } from '@tiptap/core'
import { UiButton, UiInput, UiModal, UiSelect, UiSwitch } from '@/components/ui'
import EditorNumberInput from './EditorNumberInput.vue'
import {
  BORDER_PRESETS,
  TABLE_BG_COLORS,
  TABLE_BORDER_COLORS,
  applyTableFormat,
  detectBorderPreset,
  getActiveTableContext,
  insertConfiguredTable,
  resolveBorderPreset,
  type BorderPresetKey,
  type TableFormatScope,
} from './tiptap-extensions'

const props = defineProps<{
  editor?: Editor
  locked?: boolean
}>()

const emit = defineEmits<{
  (e: 'updated'): void
}>()

const KEEP_OPTION = { value: 'keep', label: 'Giữ nguyên' }

const INSERT_WIDTH_OPTIONS = [
  { value: '100%', label: 'Toàn khung (100%)' },
  { value: 'auto', label: 'Tự động theo nội dung' },
  { value: 'custom', label: 'Tùy chỉnh (px / %)' },
]

const BORDER_OPTIONS = BORDER_PRESETS.map((item) => ({ value: item.key, label: item.label }))
const FORMAT_BORDER_OPTIONS = [KEEP_OPTION, ...BORDER_OPTIONS]

const SCOPE_OPTIONS: { value: TableFormatScope; label: string }[] = [
  { value: 'cell', label: 'Ô đang chọn' },
  { value: 'row', label: 'Cả hàng' },
  { value: 'column', label: 'Cả cột' },
  { value: 'table', label: 'Toàn bộ bảng' },
]

const FORMAT_WIDTH_OPTIONS = [
  KEEP_OPTION,
  { value: '100%', label: '100% khung' },
  { value: 'auto', label: 'Tự động' },
  { value: 'custom', label: 'Nhập tay' },
]

const PADDING_OPTIONS = [
  KEEP_OPTION,
  { value: '4px 6px', label: 'Gọn (4px 6px)' },
  { value: '6px 10px', label: 'Mặc định (6px 10px)' },
  { value: '12px 16px', label: 'Rộng (12px 16px)' },
]

const VERTICAL_ALIGN_OPTIONS = [
  KEEP_OPTION,
  { value: 'top', label: 'Trên (Top)' },
  { value: 'middle', label: 'Giữa (Middle)' },
  { value: 'bottom', label: 'Dưới (Bottom)' },
]

const scopeLabelId = useId()
const borderColorLabelId = useId()
const bgLabelId = useId()

const insertVisible = ref(false)
const insertForm = reactive({
  // null khi ô số bị xoá trống: lúc chèn sẽ dùng lại mặc định 3.
  rows: 3 as number | null,
  cols: 3 as number | null,
  withHeaderRow: true,
  tableWidthPreset: '100%' as '100%' | 'auto' | 'custom',
  customWidth: '600px',
  borderPreset: 'thin' as BorderPresetKey,
  borderColor: '#d9d9d9',
})

const formatVisible = ref(false)
const metaSummary = ref('')
const formatForm = reactive({
  scope: 'table' as TableFormatScope,
  colWidthPx: undefined as number | undefined,
  rowHeightPx: undefined as number | undefined,
  tableWidthPreset: 'keep' as 'keep' | '100%' | 'auto' | 'custom',
  customTableWidth: '',
  borderPreset: 'keep' as 'keep' | BorderPresetKey,
  borderColor: null as string | null,
  backgroundColor: null as string | null,
  padding: 'keep',
  verticalAlign: 'keep',
})

function openInsert() {
  if (!props.locked) {
    insertVisible.value = true
  }
}

function submitInsert() {
  if (props.locked || !props.editor) {
    insertVisible.value = false
    return
  }
  const border = resolveBorderPreset(insertForm.borderPreset, insertForm.borderColor) || {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#d9d9d9',
  }
  const tableWidth =
    insertForm.tableWidthPreset === 'auto'
      ? 'auto'
      : insertForm.tableWidthPreset === 'custom'
        ? insertForm.customWidth.trim() || '100%'
        : '100%'

  insertConfiguredTable(props.editor, {
    rows: insertForm.rows || 3,
    cols: insertForm.cols || 3,
    withHeaderRow: insertForm.withHeaderRow,
    tableWidth,
    ...border,
  })
  insertVisible.value = false
  emit('updated')
}

function openFormat() {
  if (props.locked || !props.editor) {
    return
  }
  const ctx = getActiveTableContext(props.editor)
  if (!ctx) {
    return
  }
  metaSummary.value = `Bảng ${ctx.rows} hàng × ${ctx.cols} cột — Đang chọn: Hàng ${ctx.rowIndex + 1}, Cột ${ctx.colIndex + 1}`
  formatForm.scope = 'table'
  formatForm.colWidthPx = ctx.colWidthPx ?? undefined
  formatForm.rowHeightPx = ctx.rowHeightPx ?? undefined
  if (ctx.tableWidth === '100%' || ctx.tableWidth === 'auto') {
    formatForm.tableWidthPreset = ctx.tableWidth
    formatForm.customTableWidth = ''
  } else if (ctx.tableWidth) {
    formatForm.tableWidthPreset = 'custom'
    formatForm.customTableWidth = ctx.tableWidth
  } else {
    formatForm.tableWidthPreset = 'keep'
    formatForm.customTableWidth = ''
  }
  formatForm.borderPreset =
    detectBorderPreset(ctx.borderWidth, ctx.borderStyle) ?? (ctx.borderless ? 'none' : 'keep')
  formatForm.borderColor = ctx.borderColor === 'transparent' ? null : ctx.borderColor
  formatForm.backgroundColor = ctx.backgroundColor
  formatForm.padding = ['4px 6px', '6px 10px', '12px 16px'].includes(ctx.padding || '')
    ? ctx.padding!
    : 'keep'
  formatForm.verticalAlign = ['top', 'middle', 'bottom'].includes(ctx.verticalAlign || '')
    ? ctx.verticalAlign!
    : 'keep'
  formatVisible.value = true
}

function submitFormat() {
  if (props.locked || !props.editor) {
    formatVisible.value = false
    return
  }
  const border = resolveBorderPreset(formatForm.borderPreset, formatForm.borderColor)
  const tableWidth =
    formatForm.tableWidthPreset === 'keep'
      ? undefined
      : formatForm.tableWidthPreset === 'custom'
        ? formatForm.customTableWidth.trim() || null
        : formatForm.tableWidthPreset

  applyTableFormat(props.editor, {
    scope: formatForm.scope,
    colWidthPx: formatForm.colWidthPx ?? null,
    rowHeightPx: formatForm.rowHeightPx ?? null,
    tableWidth,
    ...(border ? border : formatForm.borderColor ? { borderColor: formatForm.borderColor } : {}),
    ...(formatForm.backgroundColor !== null
      ? { backgroundColor: formatForm.backgroundColor || null }
      : {}),
    ...(formatForm.padding !== 'keep' ? { padding: formatForm.padding } : {}),
    ...(formatForm.verticalAlign !== 'keep' ? { verticalAlign: formatForm.verticalAlign } : {}),
  })
  formatVisible.value = false
  emit('updated')
}

function closeAll() {
  insertVisible.value = false
  formatVisible.value = false
}

defineExpose({ openInsert, openFormat, closeAll })
</script>

<style scoped>
.tm-label {
  display: block;
  margin-bottom: 6px;
  color: var(--ui-text);
  font-size: 14px;
  font-weight: 600;
}

.tm-label--inline {
  margin-bottom: 0;
}

/* Ghim dưới đáy vùng cuộn của hộp thoại: nội dung dài vẫn luôn thấy nút xác nhận. */
.tm-footer {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin: 16px -4px -4px;
  padding: 12px 4px 4px;
  border-top: 1px solid var(--ui-border);
  background: var(--ui-surface);
}

/* Nhóm nút chọn một (thay cho radio dạng nút): nút đang chọn tô màu chủ đạo. */
.tm-segment {
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--ui-border-strong);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s;
}

.tm-segment:hover {
  background: var(--ui-surface-soft);
}

.tm-segment.is-active {
  border-color: var(--ui-primary);
  background: var(--ui-primary);
  color: #fff;
}

.tm-segment:focus-visible,
.tm-color-dot:focus-visible,
.tm-color-picker:focus-visible,
.tm-link:focus-visible {
  outline: none;
  box-shadow: 0 0 0 4px var(--ui-primary-ring);
}

.tm-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

/* Cao bằng ô chọn bên cạnh (40px ở mật độ compact của admin) để hai cột thẳng hàng. */
.tm-swatches--tall {
  min-height: 40px;
}

.tm-color-dot {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--ui-border-strong);
  border-radius: 4px;
  cursor: pointer;
  transition: transform 0.1s;
}

.tm-color-dot:hover {
  transform: scale(1.15);
}

.tm-color-dot.is-active {
  outline: 2px solid var(--ui-primary);
  outline-offset: 1px;
}

.tm-color-picker {
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}

.tm-link {
  padding: 0 4px;
  border-radius: 4px;
  color: var(--ui-primary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.tm-link:hover {
  text-decoration: underline;
}
</style>
