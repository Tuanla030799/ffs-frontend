<template>
  <BackupPage />
</template>

<script setup lang="ts">
import BackupPage from '@/pages/admin/system/BackupPage.vue'

definePageMeta({
  layout: 'admin',
  name: 'admin-backups',
  middleware: 'admin',
  title: 'Sao lưu dữ liệu',
  description: 'Tải bản sao database và ảnh về máy.',
})
useSeoMeta({ robots: 'noindex, nofollow' })
</script>
