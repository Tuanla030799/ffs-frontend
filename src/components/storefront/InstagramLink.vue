<template>
  <a
    :href="INSTAGRAM_URL"
    target="_blank"
    rel="noopener noreferrer"
    class="font-semibold text-black underline underline-offset-2 hover:opacity-60 focus-visible:ring-2 focus-visible:ring-black focus-visible:outline-none"
    @click="trackFeature('click_instagram', { link_url: INSTAGRAM_URL, link_position: position })"
    >The Pocket Shoes</a
  >
</template>

<script setup lang="ts">
import { trackFeature } from '@/composables/useAnalytics'
import { INSTAGRAM_URL } from '@/config/brand'

// Link Instagram của shop đặt giữa câu văn. `position`: nơi đặt link, gửi kèm sự kiện GA4.
defineProps<{ position: string }>()
</script>
