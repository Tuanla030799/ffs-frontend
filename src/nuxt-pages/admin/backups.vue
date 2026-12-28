<template>
  <BackupPage />
</template>

<script setup lang="ts">
import BackupPage from '@/pages/admin/system/BackupPage.vue'

definePageMeta({
  layout: 'admin',
  name: 'admin-backups',
  middleware: 'admin',
  fullAdminOnly: true,
  title: 'Sao lưu dữ liệu',
  description: 'Tự động sao lưu database và ảnh lên Google Drive.',
})
useSeoMeta({ robots: 'noindex, nofollow' })
</script>
