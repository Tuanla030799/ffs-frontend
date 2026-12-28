<template>
  <label :class="wrapperClasses">
    <span v-if="label" class="mb-1.5 block text-sm font-semibold text-[var(--ui-text)]">
      {{ label }}
      <span v-if="required" class="text-[var(--text-error,var(--ui-danger))]" aria-hidden="true">
        *
      </span>
    </span>
    <input
      :value="displayValue"
      :type="inputType"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :min="min"
      :max="max"
      :disabled="disabled"
      :aria-required="required || undefined"
      :inputmode="type === 'currency' ? 'numeric' : undefined"
      :class="classes"
      v-bind="$attrs"
      @input="onInput"
    />
  </label>
</template>

<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { cn } from '@/utils/cn'
import { fieldSizeClass, useUiDensity } from './density'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    modelModifiers?: {
      number?: boolean
    }
    type?: string
    label?: string
    placeholder?: string
    maxlength?: number
    min?: string | number
    max?: string | number
    disabled?: boolean
    required?: boolean
    class?: string
  }>(),
  {
    modelValue: '',
    modelModifiers: () => ({}),
    type: 'text',
    label: '',
    placeholder: '',
    maxlength: undefined,
    min: undefined,
    max: undefined,
    disabled: false,
    required: false,
    class: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
}>()

// Chỉ tạo khi ô là kiểu tiền tệ: lần khởi tạo Intl.NumberFormat đầu tiên trong một isolate của
// Workers tốn khoảng 10 ms CPU, mà ô tìm kiếm ở header của mọi trang public không cần nó.
let currencyFormatter: Intl.NumberFormat | undefined
function formatCurrency(value: number) {
  currencyFormatter ||= new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
  return currencyFormatter.format(value)
}

const inputType = computed(() => (props.type === 'currency' ? 'text' : props.type))

const displayValue = computed(() => {
  if (props.type !== 'currency') return props.modelValue
  if (props.modelValue === null || props.modelValue === undefined || props.modelValue === '') {
    return ''
  }

  const numericValue = Number(props.modelValue)
  return Number.isFinite(numericValue) ? formatCurrency(numericValue) : ''
})

// Mặc định ('default') ghép lại đúng chuỗi class cũ; chỉ admin (compact) mới đổi kích thước ô.
const density = useUiDensity()

const classes = computed(() =>
  cn(
    'min-w-0 w-full rounded-[var(--ui-radius-md)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)]',
    fieldSizeClass(density),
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

// Đồng bộ lại ô nhập sau khi định dạng tiền: bỏ ký tự không phải số còn sót trên DOM (khi giá
// trị không đổi Vue sẽ không render lại) và giữ con trỏ đứng sau đúng chữ số đang gõ.
function syncCurrencyInput(input: HTMLInputElement, digitsBeforeCaret: number) {
  const formatted = String(displayValue.value ?? '')
  if (input.value !== formatted) input.value = formatted
  if (document.activeElement !== input) return

  let position = 0
  let digits = 0
  while (position < formatted.length && digits < digitsBeforeCaret) {
    if (/\d/.test(formatted[position]!)) digits += 1
    position += 1
  }
  input.setSelectionRange(position, position)
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.value
  if (props.type === 'currency') {
    const caret = input.selectionStart ?? value.length
    const digitsBeforeCaret = value.slice(0, caret).replace(/\D/g, '').length
    const numericText = value.replace(/\D/g, '')
    emit('update:modelValue', numericText ? Number(numericText) : null)
    void nextTick(() => syncCurrencyInput(input, digitsBeforeCaret))
    return
  }

  if (!props.modelModifiers.number) {
    emit('update:modelValue', value)
    return
  }

  const numericValue = Number.parseFloat(value)
  emit('update:modelValue', Number.isNaN(numericValue) ? value : numericValue)
}
</script>
