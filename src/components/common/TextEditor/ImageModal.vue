<template>
  <UiModal :open="visible" title="Thuộc tính của ảnh" max-width="xl" @close="close">
    <UiTabs :model-value="activeTab" :items="TABS" @update:model-value="setTab">
      <div v-show="activeTab === 'info'" class="space-y-4">
        <div
          v-if="form.src"
          class="flex items-center gap-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-soft)] p-2.5"
        >
          <div class="flex h-[100px] w-[150px] flex-none items-center justify-center">
            <img :src="form.src" alt="" class="im-preview" :style="previewStyle" />
          </div>
          <div v-if="natural" class="text-xs text-[var(--ui-text-muted)]">
            Cỡ gốc: {{ natural.width }} × {{ natural.height }} px
          </div>
        </div>

        <!-- Kích thước -->
        <div role="group" :aria-labelledby="sizeLabelId">
          <p :id="sizeLabelId" class="im-label">Kích thước <span class="im-hint">(px)</span></p>
          <div class="flex items-end gap-2">
            <EditorNumberInput
              class="flex-1"
              label="Rộng"
              aria-label="Chiều rộng ảnh"
              :value="form.width"
              :min="IMAGE_MIN_WIDTH"
              :max="maxWidth"
              @change="onWidth"
            />
            <EditorNumberInput
              class="flex-1"
              label="Cao"
              aria-label="Chiều cao ảnh"
              :value="form.height"
              :min="IMAGE_MIN_HEIGHT"
              :max="maxHeight"
              @change="onHeight"
            />
            <UiButton variant="secondary" @click="resetSize">Cỡ gốc</UiButton>
          </div>
          <!-- relative: ô checkbox ẩn (sr-only) bám theo khối này để cuộn cùng nội dung hộp thoại. -->
          <div class="relative mt-2">
            <UiCheckbox :model-value="form.keepRatio" @update:model-value="onKeepRatio">
              Giữ tỉ lệ ảnh
            </UiCheckbox>
          </div>
          <p class="im-note">
            <template v-if="!form.keepRatio">
              Ảnh được cắt bớt phần thừa cho vừa khung, không bị méo.
            </template>
            <template v-if="Number.isFinite(maxWidth)">
              Rộng tối đa {{ maxWidth }}px ở vị trí này.
            </template>
          </p>
        </div>

        <!-- Vị trí -->
        <div role="group" :aria-labelledby="alignLabelId">
          <p :id="alignLabelId" class="im-label">Vị trí ảnh</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="item in ALIGN_OPTIONS"
              :key="item.value"
              type="button"
              class="im-segment"
              :class="{ 'is-active': form.alignment === item.value }"
              :aria-pressed="form.alignment === item.value"
              @click="onAlign(item.value)"
            >
              <component :is="item.icon" :size="16" aria-hidden="true" />
              {{ item.label }}
            </button>
          </div>
          <p v-if="isWrapAlign(form.alignment)" class="im-note">
            Đoạn văn ngay sau ảnh sẽ nằm bên cạnh ảnh. Trên điện thoại, chữ nằm dưới ảnh.
          </p>
        </div>

        <!-- Khoảng cách -->
        <div role="group" :aria-labelledby="spaceLabelId">
          <p :id="spaceLabelId" class="im-label">
            Khoảng cách quanh ảnh <span class="im-hint">(px — để trống là mặc định)</span>
          </p>
          <div class="flex items-end gap-2">
            <EditorNumberInput
              class="flex-1"
              label="Ngang (HSpace)"
              aria-label="Khoảng cách ngang (HSpace)"
              placeholder="Mặc định"
              :value="form.alignment === 'center' ? null : form.hspace"
              :min="0"
              :max="imageMaxHspace(form.alignment)"
              :disabled="form.alignment === 'center'"
              @change="form.hspace = toNumber($event)"
            />
            <EditorNumberInput
              class="flex-1"
              label="Dọc (VSpace)"
              aria-label="Khoảng cách dọc (VSpace)"
              placeholder="Mặc định"
              :value="form.vspace"
              :min="0"
              :max="IMAGE_MAX_VSPACE"
              @change="form.vspace = toNumber($event)"
            />
          </div>
          <p class="im-note">{{ HSPACE_NOTES[form.alignment] }}</p>
        </div>

        <!-- Bo góc, viền -->
        <div role="group" :aria-labelledby="frameLabelId">
          <p :id="frameLabelId" class="im-label">
            Bo góc và viền <span class="im-hint">(px)</span>
          </p>
          <div class="flex items-end gap-2">
            <EditorNumberInput
              class="flex-1"
              label="Bo góc"
              aria-label="Bo góc ảnh"
              :value="form.borderRadius"
              :min="0"
              :max="IMAGE_MAX_RADIUS"
              @change="form.borderRadius = toNumber($event) ?? 0"
            />
            <EditorNumberInput
              class="flex-1"
              label="Viền dày"
              aria-label="Viền dày (độ dày viền ảnh)"
              :value="form.borderWidth"
              :min="0"
              :max="IMAGE_MAX_BORDER"
              @change="form.borderWidth = toNumber($event) ?? 0"
            />
          </div>
          <div v-if="form.borderWidth" class="mt-2 flex items-center gap-1.5">
            <button
              v-for="color in TABLE_BORDER_COLORS"
              :key="color"
              type="button"
              class="im-color"
              :class="{ 'is-active': form.borderColor === color }"
              :style="{ backgroundColor: color }"
              :aria-label="`Màu viền ${color}`"
              :aria-pressed="form.borderColor === color"
              :title="color"
              @click="form.borderColor = color"
            />
            <input
              v-model="form.borderColor"
              type="color"
              class="im-color-picker"
              aria-label="Màu viền khác"
              title="Màu khác"
            />
          </div>
        </div>

        <!-- Caption -->
        <div>
          <label :for="captionId" class="im-label">
            Chú thích ảnh <span class="im-hint">(Caption — hiển thị bên dưới ảnh)</span>
          </label>
          <UiInput :id="captionId" v-model="form.caption" placeholder="Chú thích ảnh" />
        </div>

        <!-- Alt -->
        <div>
          <label :for="altId" class="im-label">
            Văn bản thay thế <span class="im-hint">(Alt text)</span>
          </label>
          <UiInput
            :id="altId"
            v-model="form.alt"
            placeholder="Mô tả ngắn nội dung ảnh — quan trọng cho SEO"
          />
        </div>

        <!-- Title -->
        <div>
          <label :for="titleId" class="im-label">
            Tiêu đề ảnh <span class="im-hint">(Title — tùy chọn)</span>
          </label>
          <UiInput :id="titleId" v-model="form.title" />
        </div>
      </div>

      <div v-show="activeTab === 'link'" class="space-y-4">
        <div>
          <label :for="hrefId" class="im-label">Đường dẫn khi bấm vào ảnh</label>
          <UiInput
            :id="hrefId"
            v-model="form.href"
            placeholder="https://... hoặc #ten-neo"
            @keydown.enter.prevent="save"
          />
          <p class="im-note">
            Để trống thì ảnh không có liên kết: trên trang bài viết, bấm vào ảnh sẽ phóng to.
          </p>
        </div>
        <div class="relative">
          <UiCheckbox v-model="form.newTab" :disabled="!isWebLink">Mở trong tab mới</UiCheckbox>
        </div>
      </div>
    </UiTabs>

    <!-- Ghim dưới đáy vùng cuộn của hộp thoại: nội dung dài vẫn luôn thấy nút Lưu. -->
    <div
      class="sticky bottom-0 z-10 -mx-1 mt-4 -mb-1 flex justify-end gap-2 border-t border-[var(--ui-border)] bg-[var(--ui-surface)] px-1 pt-3 pb-1"
    >
      <UiButton variant="secondary" @click="close">Bỏ qua</UiButton>
      <UiButton @click="save">Lưu</UiButton>
    </div>
  </UiModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId, type Component } from 'vue'
import type { Editor } from '@tiptap/core'
import {
  PanelLeft,
  PanelRight,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
} from 'lucide-vue-next'
import { UiButton, UiCheckbox, UiInput, UiModal, UiTabs } from '@/components/ui'
import { useToast } from '@/composables/useToast'
import EditorNumberInput from './EditorNumberInput.vue'
import {
  IMAGE_BORDER_DEFAULT_COLOR,
  IMAGE_MAX_BORDER,
  IMAGE_MAX_RADIUS,
  IMAGE_MAX_VSPACE,
  IMAGE_MIN_HEIGHT,
  IMAGE_MIN_WIDTH,
  TABLE_BORDER_COLORS,
  colorToHex,
  contentBoxWidth,
  fitImageSize,
  imageFrameStyle,
  imageMaxHspace,
  imageMaxWidth,
  isValidLinkUrl,
  isWrapAlign,
  normalizeLinkUrl,
  updateImage,
  type ImageAlign,
} from './tiptap-extensions'

const props = defineProps<{ editor: Editor | undefined; locked: boolean }>()
const emit = defineEmits<{ (e: 'updated'): void }>()

const toast = useToast()

const ALIGN_OPTIONS: { value: ImageAlign; label: string; icon: Component }[] = [
  { value: 'left', label: 'Trái', icon: TextAlignStart },
  { value: 'center', label: 'Giữa', icon: TextAlignCenter },
  { value: 'right', label: 'Phải', icon: TextAlignEnd },
  { value: 'wrap-left', label: 'Chữ bên phải', icon: PanelLeft },
  { value: 'wrap-right', label: 'Chữ bên trái', icon: PanelRight },
]

const HSPACE_NOTES: Record<ImageAlign, string> = {
  left: 'Ngang: ảnh cách mép trái. Dọc: ảnh cách phần trên và dưới.',
  center: 'Ảnh nằm giữa nên không có khoảng cách ngang. Dọc: ảnh cách phần trên và dưới.',
  right: 'Ngang: ảnh cách mép phải. Dọc: ảnh cách phần trên và dưới.',
  'wrap-left': 'Ngang: ảnh cách chữ bên phải. Dọc: ảnh cách phần trên và dưới.',
  'wrap-right': 'Ngang: ảnh cách chữ bên trái. Dọc: ảnh cách phần trên và dưới.',
}

type ImageTab = 'info' | 'link'

const TABS: { key: ImageTab; label: string }[] = [
  { key: 'info', label: 'Thông tin ảnh' },
  { key: 'link', label: 'Liên kết' },
]

const sizeLabelId = useId()
const alignLabelId = useId()
const spaceLabelId = useId()
const frameLabelId = useId()
const captionId = useId()
const altId = useId()
const titleId = useId()
const hrefId = useId()

const visible = ref(false)
const activeTab = ref<ImageTab>('info')
const form = reactive({
  src: '',
  alt: '',
  title: '',
  caption: '',
  width: null as number | null,
  height: null as number | null,
  keepRatio: true,
  alignment: 'left' as ImageAlign,
  borderRadius: 0,
  borderWidth: 0,
  borderColor: IMAGE_BORDER_DEFAULT_COLOR,
  hspace: null as number | null,
  vspace: null as number | null,
  href: '',
  newTab: true,
})
/** Kích thước của file ảnh, sau khi tải xong. */
const natural = ref<{ width: number; height: number } | null>(null)
/** Bề rộng vùng chữ chứa ảnh (0 nếu chưa biết). */
const parentWidth = ref(0)
/** Chưa chọn kích thước: ảnh giữ cỡ gốc, tối đa bằng bề rộng vùng chữ. */
const autoSize = ref(true)
let position = -1
let savedHref = ''

/** Điểm neo, thư hay số điện thoại thì không mở tab mới. */
const isWebLink = computed(() => !/^(#|mailto:|tel:)/i.test(form.href?.trim() ?? ''))

const ratio = computed(() => (natural.value ? natural.value.width / natural.value.height : null))
const maxWidth = computed(() => imageMaxWidth(parentWidth.value, form.alignment))
const maxHeight = computed(() =>
  form.keepRatio && ratio.value ? Math.floor(maxWidth.value / ratio.value) : 3000,
)

/** Khung (px) của ảnh xem trước: ảnh theo hình dạng đã chọn, kèm bo góc và viền. */
const PREVIEW = { width: 150, height: 100 }
const previewStyle = computed(() => {
  const width = form.width || natural.value?.width || PREVIEW.width
  const height = form.height || natural.value?.height || PREVIEW.height
  const scale = Math.min(PREVIEW.width / width, PREVIEW.height / height)
  return `width: ${width * scale}px; height: ${height * scale}px; ${imageFrameStyle({ ...form, borderRadius: form.borderRadius * Math.min(scale, 1) })}`
})

function setTab(key: string) {
  activeTab.value = key === 'link' ? 'link' : 'info'
}

/** Mở hộp thoại cho ảnh tại vị trí `pos`. */
function open(pos: number, tab: ImageTab = 'info') {
  const node = props.editor?.state.doc.nodeAt(pos)
  if (props.locked || !props.editor || node?.type.name !== 'figureImage') {
    return
  }
  const { attrs } = node
  position = pos
  Object.assign(form, {
    src: attrs.src || '',
    alt: attrs.alt || '',
    title: attrs.title || '',
    caption: attrs.caption || '',
    width: attrs.width,
    height: attrs.height,
    keepRatio: !attrs.fixedHeight,
    alignment: attrs.alignment || 'left',
    borderRadius: attrs.borderRadius ?? 0,
    borderWidth: attrs.borderWidth ?? 0,
    borderColor: colorToHex(attrs.borderColor) ?? IMAGE_BORDER_DEFAULT_COLOR,
    hspace: attrs.hspace,
    vspace: attrs.vspace,
    href: attrs.href || '',
    // Liên kết mới mặc định mở trong tab mới, trừ khi người dùng bỏ chọn.
    newTab: attrs.href ? attrs.newTab : true,
  })
  savedHref = form.href
  activeTab.value = tab
  autoSize.value = !attrs.width && !attrs.height
  const parent = (props.editor.view.nodeDOM(pos) as HTMLElement | null)?.parentElement
  parentWidth.value = parent ? contentBoxWidth(parent) : 0
  natural.value = null
  loadNaturalSize(form.src)
  visible.value = true
}

function loadNaturalSize(src: string) {
  if (!src) {
    return
  }
  const image = new Image()
  image.onload = () => {
    if (form.src !== src || !image.naturalWidth || !image.naturalHeight) {
      return
    }
    natural.value = { width: image.naturalWidth, height: image.naturalHeight }
    if (autoSize.value) {
      setNaturalSize()
    } else if (form.width && form.keepRatio) {
      setWidth(form.width)
    } else if (form.height && !form.width) {
      setHeight(form.height)
    }
  }
  image.src = src
}

/** Cỡ gốc của ảnh, tối đa bằng chỗ trống ảnh có ở vị trí này. */
function setNaturalSize() {
  if (natural.value) {
    const { width, height } = natural.value
    Object.assign(form, fitImageSize(width, height, maxWidth.value))
  }
}

function setWidth(width: number) {
  form.width = Math.min(Math.round(width), maxWidth.value)
  if (form.keepRatio && ratio.value) {
    form.height = Math.round(form.width / ratio.value)
  }
}

function setHeight(height: number) {
  form.height = Math.round(height)
  if (form.keepRatio && ratio.value) {
    setWidth(height * ratio.value)
  }
}

/** Giá trị của ô số; null khi ô bị xoá trống. */
function toNumber(value: unknown): number | null {
  return typeof value === 'number' ? value : null
}

function onWidth(value: unknown) {
  if (typeof value === 'number') {
    autoSize.value = false
    setWidth(value)
  }
}

function onHeight(value: unknown) {
  if (typeof value === 'number') {
    autoSize.value = false
    setHeight(value)
  }
}

function onKeepRatio(checked: boolean) {
  form.keepRatio = checked
  if (form.keepRatio && form.width) {
    setWidth(form.width)
  }
}

function resetSize() {
  form.keepRatio = true
  // Ảnh nằm cạnh chữ thì phải có bề rộng riêng.
  autoSize.value = !isWrapAlign(form.alignment)
  setNaturalSize()
}

function onAlign(value: ImageAlign) {
  form.alignment = value
  if (form.hspace !== null) {
    form.hspace = Math.min(form.hspace, imageMaxHspace(form.alignment))
  }
  if (!isWrapAlign(form.alignment)) {
    return
  }
  autoSize.value = false
  // Ảnh quá rộng, không còn chỗ cho chữ: thu về nửa cột.
  if (form.width && form.width > maxWidth.value) {
    const half = Math.round(parentWidth.value / 2)
    Object.assign(form, fitImageSize(form.width, form.height ?? 0, half))
  }
}

function save() {
  if (props.locked || !props.editor) {
    visible.value = false
    return
  }
  const href = normalizeLinkUrl(form.href ?? '')
  if (href && href !== savedHref && !isValidLinkUrl(href)) {
    activeTab.value = 'link'
    toast.push(
      'URL không hợp lệ. Chỉ chấp nhận http, https, mailto, tel hoặc điểm neo (#ten-neo).',
      'warning',
    )
    return
  }
  visible.value = false
  const sized = !autoSize.value && Boolean(form.width)
  updateImage(props.editor, position, form.src, {
    alt: form.alt.trim() || null,
    title: form.title.trim() || null,
    caption: form.caption.trim() || null,
    width: sized ? form.width : null,
    height: sized ? form.height : null,
    fixedHeight: sized && !form.keepRatio && Boolean(form.height),
    alignment: form.alignment,
    borderRadius: form.borderRadius || null,
    borderWidth: form.borderWidth || null,
    borderColor: form.borderWidth ? form.borderColor : null,
    hspace: form.alignment === 'center' ? null : form.hspace,
    vspace: form.vspace,
    href: href || null,
    newTab: Boolean(href) && isWebLink.value && form.newTab,
  })
  emit('updated')
}

function close() {
  visible.value = false
}

defineExpose({ open, close })
</script>

<style scoped>
.im-label {
  display: block;
  margin-bottom: 6px;
  color: var(--ui-text);
  font-size: 14px;
  font-weight: 600;
}

.im-hint {
  color: var(--ui-text-soft);
  font-weight: 400;
}

.im-note {
  margin-top: 4px;
  color: var(--ui-text-soft);
  font-size: 12px;
}

.im-preview {
  box-sizing: border-box;
  max-width: none;
  object-fit: cover;
}

/* Nhóm nút chọn một (thay cho radio dạng nút): nút đang chọn tô màu chủ đạo. */
.im-segment {
  display: inline-flex;
  gap: 6px;
  align-items: center;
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

.im-segment:hover {
  background: var(--ui-surface-soft);
}

.im-segment.is-active {
  border-color: var(--ui-primary);
  background: var(--ui-primary);
  color: #fff;
}

.im-segment:focus-visible,
.im-color:focus-visible,
.im-color-picker:focus-visible {
  outline: none;
  box-shadow: 0 0 0 4px var(--ui-primary-ring);
}

.im-color {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--ui-border-strong);
  border-radius: 4px;
  cursor: pointer;
}

.im-color.is-active {
  outline: 2px solid var(--ui-primary);
  outline-offset: 1px;
}

.im-color-picker {
  width: 28px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
</style>
