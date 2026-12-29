<template>
  <div class="public-layout flex min-h-screen flex-col bg-white text-black">
    <StorefrontHeader />

    <main class="min-h-0 flex-1">
      <slot />
    </main>

    <StorefrontFooter />
  </div>
</template>

<script setup lang="ts">
import { useHead } from '#imports'
import StorefrontFooter from '@/components/storefront/StorefrontFooter.vue'
import StorefrontHeader from '@/components/storefront/StorefrontHeader.vue'
import { env } from '@/config/env'
import { adsensePublisherId } from '@/lib/adsense'

// AdSense dùng thẻ này để xác minh website, kể cả khi chưa có mã đơn vị quảng cáo.
if (adsensePublisherId(env.adsenseClientId)) {
  useHead({ meta: [{ name: 'google-adsense-account', content: env.adsenseClientId }] })
}
</script>

<style scoped>
.public-layout {
  --public-header-height: 65px;
}
</style>
