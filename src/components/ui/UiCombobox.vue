<template>
  <div :class="wrapperClasses" @keydown.esc="onEscape">
    <label
      v-if="label"
      :for="inputId"
      class="mb-1.5 block text-sm font-semibold text-[var(--ui-text)]"
    >
      {{ label }}
      <span v-if="required" class="text-[var(--ui-danger)]" aria-hidden="true"> * </span>
    </label>
    <ComboboxRoot
      v-model:open="open"
      :model-value="selectedValue"
      :disabled="disabled"
      open-on-click
      @update:model-value="onSelect"
    >
      <ComboboxAnchor class="relative block">
        <ComboboxInput
          :id="inputId"
          v-model="searchTerm"
          :display-value="displayValue"
          :placeholder="placeholder"
          :aria-label="label ? undefined : ariaLabel || placeholder || undefined"
          :aria-required="required || undefined"
          :class="inputClasses"
          autocomplete="off"
        />
        <button
          v-if="showClear"
          type="button"
          class="absolute top-1/2 right-8 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ui-text-soft)] transition hover:bg-[var(--ui-surface-soft)] hover:text-[var(--ui-text)] focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:outline-none"
          :aria-label="clearLabel"
          @click="clear"
        >
          <X class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <!-- tabindex -1: mở danh sách bằng bàn phím đã có sẵn trên ô nhập (mũi tên xuống). -->
        <ComboboxTrigger
          class="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center text-[var(--ui-text-soft)] disabled:cursor-not-allowed"
          tabindex="-1"
          aria-label="Mở danh sách"
        >
          <ChevronDown
            class="h-4 w-4 transition-transform"
            :class="open && 'rotate-180'"
            aria-hidden="true"
          />
        </ComboboxTrigger>
      </ComboboxAnchor>

      <!-- <ClientOnly>: danh sách được teleport ra body nên chỉ render ở client. -->
      <ClientOnly>
        <ComboboxPortal>
          <ComboboxContent
            position="popper"
            align="start"
            :side-offset="6"
            :collision-padding="8"
            class="z-[90] w-[var(--reka-combobox-trigger-width)] min-w-40 rounded-[var(--ui-radius-md)] border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-[0_12px_32px_rgb(15_23_42/0.14)]"
          >
            <ComboboxViewport class="max-h-72 overflow-y-auto p-1.5">
              <ComboboxEmpty class="px-3 py-2 text-sm text-[var(--ui-text-soft)]">
                {{ emptyText }}
              </ComboboxEmpty>
              <ComboboxItem
                v-for="option in options"
                :key="String(option.value)"
                :value="option.value"
                :text-value="option.label"
                class="flex cursor-pointer items-center justify-between gap-3 rounded-[calc(var(--ui-radius-md)-4px)] px-3 py-2 text-sm text-[var(--ui-text)] outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-[var(--ui-surface-soft)] data-[state=checked]:font-semibold"
              >
                <span class="min-w-0 truncate">{{ option.label }}</span>
                <ComboboxItemIndicator class="shrink-0 text-[var(--ui-primary)]">
                  <Check class="h-4 w-4" aria-hidden="true" />
                </ComboboxItemIndicator>
              </ComboboxItem>
            </ComboboxViewport>
          </ComboboxContent>
        </ComboboxPortal>
      </ClientOnly>
    </ComboboxRoot>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
// Ô chọn một giá trị có tìm kiếm (dựng trên reka-ui Combobox): gõ để lọc, mũi tên lên/xuống để
// di chuyển, Enter để chọn, Esc để đóng. Kiểu ô giống UiSelect; giá trị rỗng '' nghĩa là chưa chọn.
import { computed, ref, useId, watch } from 'vue'
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxTrigger,
  ComboboxViewport,
} from 'reka-ui'
import { Check, ChevronDown, X } from 'lucide-vue-next'
import { cn } from '@/utils/cn'
import { fieldSizeClass, useUiDensity } from './density'

type ComboboxOption = { label: string; value: T }

const props = withDefaults(
  defineProps<{
    modelValue?: T | '' | null
    options?: ComboboxOption[]
    label?: string
    placeholder?: string
    ariaLabel?: string
    emptyText?: string
    clearLabel?: string
    disabled?: boolean
    required?: boolean
    clearable?: boolean
    class?: string
  }>(),
  {
    modelValue: '',
    options: () => [],
    label: '',
    placeholder: '',
    ariaLabel: '',
    emptyText: 'Không tìm thấy kết quả',
    clearLabel: 'Xóa lựa chọn',
    disabled: false,
    required: false,
    clearable: false,
    class: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: T | '']
}>()

const inputId = useId()
const open = ref(false)
const density = useUiDensity()
// Chữ đang hiển thị trong ô: nhãn của giá trị đã chọn, hoặc từ khoá người dùng đang gõ để lọc.
const searchTerm = ref('')

const hasValue = computed(
  () => props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined,
)
// reka-ui dùng null cho trạng thái chưa chọn.
const selectedValue = computed(() => (hasValue.value ? (props.modelValue as T) : null))
const showClear = computed(() => props.clearable && hasValue.value && !props.disabled)

const inputClasses = computed(() =>
  cn(
    'min-w-0 w-full truncate rounded-[var(--ui-radius-md)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)]',
    fieldSizeClass(density),
    showClear.value ? 'pr-16' : 'pr-10',
    'text-sm text-[var(--ui-text)] outline-none transition placeholder:text-[var(--ui-text-soft)] focus:border-[var(--ui-primary)] focus:ring-4 focus:ring-[var(--ui-primary-ring)] disabled:cursor-not-allowed disabled:bg-[var(--ui-surface-soft)]',
  ),
)

const wrapperClasses = computed(() => cn('block min-w-0', props.class))

function displayValue(value: unknown) {
  return props.options.find((option) => option.value === value)?.label ?? ''
}

// Khi danh sách đóng, ô luôn hiển thị nhãn của giá trị đang chọn: kể cả khi options tải về sau
// (master data), khi giá trị bị đổi/xoá từ bên ngoài, hoặc khi người dùng gõ dở rồi bỏ.
watch(
  () => [props.options, props.modelValue, open.value] as const,
  () => {
    if (!open.value) searchTerm.value = displayValue(selectedValue.value)
  },
  { immediate: true },
)

function onSelect(value: unknown) {
  if (value === null || value === undefined) return
  emit('update:modelValue', value as T)
}

function clear() {
  emit('update:modelValue', '')
  open.value = false
}

// Esc khi danh sách đang mở chỉ đóng danh sách: chặn sự kiện tại đây để modal chứa combobox
// (useDialog nghe keydown trên document) không đóng theo.
function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  open.value = false
}
</script>
