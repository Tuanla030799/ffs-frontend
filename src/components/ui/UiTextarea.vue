<template>
  <label :class="wrapperClasses">
    <span v-if="label" class="mb-1.5 block text-sm font-semibold text-[var(--ui-text)]">
      {{ label }}
      <span v-if="required" class="text-[var(--ui-danger)]" aria-hidden="true"> * </span>
    </span>
    <textarea
      :value="modelValue"
      :rows="rows"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      :aria-required="required || undefined"
      :class="classes"
      v-bind="$attrs"
      @input="onInput"
    />
  </label>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/utils/cn'
import { useUiDensity } from './density'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string
    rows?: number | string
    label?: string
    placeholder?: string
    maxlength?: number
    disabled?: boolean
    required?: boolean
    class?: string
  }>(),
  {
    modelValue: '',
    rows: 4,
    label: '',
    placeholder: '',
    maxlength: undefined,
    disabled: false,
    required: false,
    class: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

// Mặc định ('default') ghép lại đúng chuỗi class cũ; chỉ admin (compact) mới giảm padding.
const density = useUiDensity()

const classes = computed(() =>
  cn(
    'min-h-28 w-full rounded-[var(--ui-radius-md)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)]',
    density === 'compact' ? 'px-3 py-2' : 'px-4 py-3',
    'text-sm text-[var(--ui-text)] outline-none transition placeholder:text-[var(--ui-text-soft)] focus:border-[var(--ui-primary)] focus:ring-4 focus:ring-[var(--ui-primary-ring)] disabled:cursor-not-allowed disabled:bg-[var(--ui-surface-soft)]',
  ),
)

const wrapperClasses = computed(() => cn('block min-w-0', wrapperOnlyClass(props.class)))

function wrapperOnlyClass(value?: string) {
  return (value || '')
    .split(/\s+/)
    .filter(
      (item) => item && !/^(border|rounded|p[trblxy]?-|bg-|text-|outline|focus:|ring)/.test(item),
    )
    .join(' ')
}

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
}
</script>
