<template>
  <header
    class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6"
  >
    <div class="min-w-0">
      <h1 class="truncate text-lg font-bold text-slate-950">{{ title }}</h1>
      <p class="truncate text-sm text-slate-500">{{ description }}</p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <UiButton
        variant="secondary"
        size="sm"
        :loading="clearingCache"
        aria-label="Xoá cache trang"
        title="Xoá bản lưu sẵn của các trang public để khách thấy nội dung mới nhất"
        @click="$emit('clear-cache')"
      >
        <template #icon><RefreshCw class="h-4 w-4" aria-hidden="true" /></template>
        <span class="hidden sm:inline">Xoá cache</span>
      </UiButton>
      <UiButton variant="secondary" size="sm" @click="$emit('logout')">
        <template #icon><LogOut class="h-4 w-4" aria-hidden="true" /></template>
        Đăng xuất
      </UiButton>
    </div>
  </header>
</template>
<script setup lang="ts">
import { LogOut, RefreshCw } from 'lucide-vue-next'
import { UiButton } from '@/components/ui'
defineProps<{ title: string; description: string; clearingCache?: boolean }>()
defineEmits<{ logout: []; 'clear-cache': [] }>()
</script>
