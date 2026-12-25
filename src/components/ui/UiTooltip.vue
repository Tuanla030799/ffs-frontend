<template>
  <TooltipProvider :delay-duration="delay">
    <TooltipRoot :disabled="disabled || (!content && !$slots.content)">
      <!-- as-child: gắn sự kiện hover/focus thẳng lên phần tử trong slot (phải là một phần tử gốc). -->
      <TooltipTrigger as-child>
        <slot />
      </TooltipTrigger>
      <!-- <ClientOnly>: nội dung được teleport ra body nên chỉ render ở client. -->
      <ClientOnly>
        <TooltipPortal>
          <TooltipContent
            :side="side"
            :side-offset="6"
            :collision-padding="8"
            class="z-[100] max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs leading-5 font-medium text-white shadow-md select-none"
          >
            <slot name="content">{{ content }}</slot>
          </TooltipContent>
        </TooltipPortal>
      </ClientOnly>
    </TooltipRoot>
  </TooltipProvider>
</template>

<script setup lang="ts">
// Tooltip cho nút chỉ có icon: hiện khi rê chuột và khi focus bằng bàn phím, Esc để ẩn.
// Tooltip chỉ là mô tả bổ sung: nút icon vẫn cần aria-label riêng.
import {
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from 'reka-ui'

withDefaults(
  defineProps<{
    content?: string
    side?: 'top' | 'right' | 'bottom' | 'left'
    delay?: number
    disabled?: boolean
  }>(),
  {
    content: '',
    side: 'top',
    delay: 300,
    disabled: false,
  },
)
</script>
