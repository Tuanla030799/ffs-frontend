<template>
  <header
    class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6"
  >
    <div class="min-w-0">
      <h1 class="truncate text-lg font-bold text-slate-950">{{ title }}</h1>
      <p class="truncate text-sm text-slate-500">{{ description }}</p>
    </div>
    <UiButton class="shrink-0" variant="secondary" size="sm" @click="$emit('logout')">
      <template #icon><LogOut class="h-4 w-4" aria-hidden="true" /></template>
      Đăng xuất
    </UiButton>
  </header>
</template>
<script setup lang="ts">
import { LogOut } from 'lucide-vue-next'
import { UiButton } from '@/components/ui'
defineProps<{ title: string; description: string }>()
defineEmits<{ logout: [] }>()
</script>
