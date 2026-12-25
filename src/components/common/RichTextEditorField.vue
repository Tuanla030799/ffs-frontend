<template>
  <UiCard :class="wrapperClass" padding="none" overflow="clip">
    <template v-if="heading" #header>
      <div class="min-w-0">
        <h3 class="text-base font-black text-[var(--ui-text)]">{{ heading }}</h3>
        <p v-if="description" class="mt-1 text-sm leading-6 text-[var(--ui-text-soft)]">
          {{ description }}
        </p>
      </div>
    </template>

    <!-- Soạn toàn màn hình: dùng nút "Phóng to toàn màn hình" trên thanh công cụ của editor. -->
    <div
      class="rich-text-editor-field space-y-2 p-3 sm:p-4"
      :style="{ '--rte-field-min-height': `${minHeight}px` }"
    >
      <component
        :is="RichTextEditor"
        v-if="RichTextEditor"
        :model-value="editorValue"
        :placeholder="placeholder"
        :disabled="disabled && !readonly"
        :readonly="readonly"
        :aria-label="heading || undefined"
        :upload-image="uploadImage"
        :error="Boolean(error || localError)"
        show-char-count
        @update:model-value="onUpdate"
      />
      <p v-if="error || localError" class="text-sm font-semibold text-red-600">
        {{ error || localError }}
      </p>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { isEmptyHtml } from './TextEditor/html-utils'
import { UiCard } from '@/components/ui'
import { fileService } from '@/services/file.service'
import { normalizeRichTextInput } from '@/lib/richText'
import { resolveFileUrl } from '@/lib/fileUrl'

// Trang admin là `ssr: false` nên server không bao giờ dựng editor. `import.meta.client` để bản build
// server bỏ hẳn Tiptap/ProseMirror, giữ Worker nhỏ; trình duyệt chỉ tải khi mở form có editor.
const RichTextEditor = import.meta.client
  ? defineAsyncComponent(() => import('./TextEditor/RichTextEditor.vue'))
  : null

const props = withDefaults(
  defineProps<{
    modelValue?: unknown
    label?: string
    title?: string
    description?: string
    placeholder?: string
    minHeight?: number
    disabled?: boolean
    readonly?: boolean
    error?: string
    wrapperClass?: string
  }>(),
  {
    modelValue: undefined,
    label: '',
    title: '',
    description: '',
    placeholder: 'Nhập nội dung...',
    minHeight: 420,
    disabled: false,
    readonly: false,
    error: '',
    wrapperClass: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

const localError = ref('')
// HTML đang hiển thị trong editor, đúng như editor phát ra (kể cả các dòng trống).
const editorValue = ref(normalizeRichTextInput(props.modelValue))
// Giá trị form cha đang giữ. Khác `editorValue` khi editor trống: Tiptap phát `<p></p>` còn form
// nhận chuỗi rỗng, như TinyMCE trước đây, để kiểm tra "bắt buộc nhập" ở các trang vẫn đúng.
let emittedValue = editorValue.value
const heading = computed(() => props.title || props.label)

// Chỉ gồm các đoạn <p> không có chữ: người dùng chưa nhập gì. Bảng, đường kẻ, ảnh, video... dù
// chưa có chữ vẫn là nội dung.
function isBlankDocument(html: string) {
  return isEmptyHtml(html) && !/<(?!\/?(?:p|br)\b)[a-z]/i.test(html)
}

watch(
  () => props.modelValue,
  (next) => {
    const normalized = normalizeRichTextInput(next)
    // Giá trị do chính component vừa phát ra quay lại: không nạp lại vào editor.
    if (normalized === emittedValue) return
    emittedValue = normalized
    editorValue.value = normalized
  },
)

function onUpdate(html: string) {
  editorValue.value = html

  const content = isBlankDocument(html) ? '' : html
  if (content === emittedValue) return

  emittedValue = content
  emit('update:modelValue', content)
  emit('change', content)
}

// Tải ảnh lên bằng cùng service và cùng cách dựng URL như trình soạn thảo trước đây.
async function uploadImage(files: File[]): Promise<string[]> {
  localError.value = ''

  try {
    const urls: string[] = []

    for (const file of files) {
      const uploaded = await fileService.upload(file, {
        scope: 'admin',
        fieldName: 'file',
      })

      if (!uploaded.url) {
        throw new Error('Upload image failed')
      }

      urls.push(resolveFileUrl(uploaded.rawUrl || uploaded.path || uploaded.url))
    }

    return urls
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload image failed'
    localError.value = message
    throw new Error(message)
  }
}
</script>

<style scoped>
/* `minHeight` của field áp lên vùng soạn thảo (mặc định của editor là 260px). */
.rich-text-editor-field :deep(.rte-content),
.rich-text-editor-field :deep(.rte-content .ProseMirror) {
  min-height: var(--rte-field-min-height);
}
</style>
