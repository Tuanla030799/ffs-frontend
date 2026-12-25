<template>
  <div>
    <p class="text-xs font-bold text-slate-400 uppercase">
      {{ label }}
    </p>
    <p class="mt-1 text-sm font-semibold break-words text-slate-800">
      <NuxtLink
        v-if="href && value"
        :to="href"
        external
        target="_blank"
        rel="noopener noreferrer"
        class="text-[var(--ui-primary)] underline underline-offset-2 hover:no-underline"
      >
        {{ value }}
      </NuxtLink>
      <template v-else>{{ value || '-' }}</template>
    </p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  label: string
  value?: string | number
  // Có href thì giá trị hiển thị thành link mở tab mới.
  href?: string
}>()
</script>
