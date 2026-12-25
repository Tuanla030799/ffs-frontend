<template>
  <select
    ref="selectRef"
    class="h-8 max-w-full shrink-0 cursor-pointer rounded-md border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-1.5 text-xs text-[var(--ui-text)] transition-colors hover:border-[var(--ui-primary)] focus-visible:border-[var(--ui-primary)] focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:ring-offset-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    :style="width ? { width: `${width}px` } : undefined"
    :value="value"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @change="onChange"
  >
    <option v-if="placeholder" value="" disabled hidden>{{ placeholder }}</option>
    <!-- Giá trị không có trong danh sách (vd cỡ chữ dán từ nơi khác) vẫn hiện đúng giá trị đó. -->
    <option v-if="isUnknownValue" :value="value" hidden>{{ value }}</option>
    <optgroup v-for="group in groups" :key="group.label" :label="group.label">
      <option
        v-for="option in group.options"
        :key="option.value"
        :value="option.value"
        :style="option.style"
      >
        {{ option.label }}
      </option>
    </optgroup>
    <option
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :style="option.style"
    >
      {{ option.label }}
    </option>
  </select>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

export interface ToolbarSelectOption {
  value: string
  label: string
  /** CSS áp cho dòng lựa chọn (xem trước kiểu chữ). */
  style?: string
}

export interface ToolbarSelectGroup {
  label: string
  options: ToolbarSelectOption[]
}

const props = withDefaults(
  defineProps<{
    /** Giá trị đang áp dụng tại con trỏ; `''` là mặc định. */
    value: string
    /** Tên ô chọn: dùng cho `aria-label` và tooltip (`title`). */
    label: string
    options?: ToolbarSelectOption[]
    groups?: ToolbarSelectGroup[]
    /** Chữ hiện khi `value` rỗng và danh sách không có lựa chọn rỗng. */
    placeholder?: string
    disabled?: boolean
    /** Độ rộng (px). */
    width?: number
  }>(),
  {
    options: () => [],
    groups: () => [],
    placeholder: '',
    disabled: false,
    width: undefined,
  },
)

const emit = defineEmits<{ change: [value: string] }>()

const selectRef = ref<HTMLSelectElement | null>(null)

const isUnknownValue = computed(() => {
  if (!props.value) {
    return false
  }
  const known = [...props.options, ...props.groups.flatMap((group) => group.options)]
  return !known.some((option) => option.value === props.value)
})

// <select> tự giữ lựa chọn vừa bấm: đưa về đúng giá trị của trình soạn thảo (lệnh có thể không
// áp dụng được, hoặc ô chọn chỉ dùng để ra lệnh và luôn hiện placeholder).
async function syncDomValue() {
  await nextTick()
  if (selectRef.value && selectRef.value.value !== props.value) {
    selectRef.value.value = props.value
  }
}

function onChange(event: Event) {
  emit('change', (event.target as HTMLSelectElement).value)
  void syncDomValue()
}

watch(() => props.value, syncDomValue, { flush: 'post' })
</script>
