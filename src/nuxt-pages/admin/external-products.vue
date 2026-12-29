<template>
  <ExternalProductAdminPage />
</template>

<script setup lang="ts">
import ExternalProductAdminPage from '@/pages/admin/content/ExternalProductAdminPage.vue'

definePageMeta({ layout: 'admin', name: 'admin-external-products', middleware: 'admin' })
useSeoMeta({ robots: 'noindex, nofollow' })
</script>
