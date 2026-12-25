<template>
  <UiInput
    :model-value="text"
    type="number"
    inputmode="numeric"
    step="1"
    :label="label"
    :placeholder="placeholder"
    :min="min"
    :max="finiteMax"
    :disabled="disabled"
    :aria-label="ariaLabel || undefined"
    @update:model-value="onInput"
    @focus="focused = true"
    @blur="onBlur"
    @change="commit"
  />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { UiInput } from '@/components/ui'

/**
 * Ô nhập số nguyên cho các hộp thoại của trình soạn thảo: đang gõ chỉ báo giá trị hợp lệ, rời ô
 * mới ép về khoảng min/max. `change` trả `null` khi ô bị xoá trống.
 */
const props = withDefaults(
  defineProps<{
    value?: number | null
    min?: number
    max?: number
    label?: string
    placeholder?: string
    ariaLabel?: string
    disabled?: boolean
  }>(),
  {
    value: null,
    min: undefined,
    max: undefined,
    label: '',
    placeholder: '',
    ariaLabel: '',
    disabled: false,
  },
)

const emit = defineEmits<{ change: [value: number | null] }>()

const text = ref(format(props.value))
const focused = ref(false)

// Không giới hạn (Infinity) thì không đặt thuộc tính max cho ô nhập.
const finiteMax = computed(() =>
  props.max !== undefined && Number.isFinite(props.max) ? props.max : undefined,
)

function format(value: number | null | undefined) {
  return value === null || value === undefined ? '' : String(value)
}

function parse(raw: string): number | null {
  if (raw.trim() === '') {
    return null
  }
  const value = Number(raw)
  return Number.isFinite(value) ? Math.round(value) : null
}

function clamp(value: number) {
  return Math.min(Math.max(value, props.min ?? -Infinity), props.max ?? Infinity)
}

watch(
  () => props.value,
  (value) => {
    // Đang xoá trống để gõ số mới: chờ rời ô mới hiện lại giá trị, tránh chèn số vào giữa lúc gõ.
    if (focused.value && text.value === '') {
      return
    }
    if (parse(text.value) !== (value ?? null)) {
      text.value = format(value)
    }
  },
)

function onInput(raw: string | number | null) {
  text.value = String(raw ?? '')
  const value = parse(text.value)
  if (value === null) {
    emit('change', null)
  } else if (clamp(value) === value) {
    // Ngoài khoảng cho phép thì chờ rời ô mới ép lại: đang gõ dở "30" để thành "300".
    emit('change', value)
  }
}

function onBlur() {
  focused.value = false
  void commit()
}

// Rời ô hoặc nhấn Enter: ép giá trị về khoảng cho phép rồi hiện lại đúng giá trị đang lưu.
async function commit() {
  const value = parse(text.value)
  if (value !== null && clamp(value) !== props.value) {
    emit('change', clamp(value))
  }
  await nextTick()
  text.value = format(props.value)
}
</script>
