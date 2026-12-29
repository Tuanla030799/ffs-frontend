<template>
  <section v-if="products.length" :aria-labelledby="headingId">
    <h2 :id="headingId" class="text-2xl font-black tracking-tight">Gợi ý mua thêm</h2>
    <p class="mt-2 text-sm leading-6 text-black/60">
      Link tiếp thị liên kết: sản phẩm do nơi khác bán, The Pocket Shoes có thể nhận hoa hồng khi
      bạn mua qua link.
    </p>
    <ul class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <li v-for="product in products" :key="product.id" class="min-w-0">
        <NuxtLink
          :to="product.url"
          external
          target="_blank"
          rel="sponsored nofollow noopener"
          class="group flex h-full flex-col border border-black/10 bg-white text-black no-underline transition hover:border-black/40 focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:outline-none"
          @click="trackClick(product)"
        >
          <StorefrontImage
            :src="product.imageUrl"
            :alt="product.name"
            fit="contain"
            class="aspect-square w-full bg-[#f7f7f5]"
          />
          <span class="flex flex-1 flex-col p-3 md:p-4">
            <span v-if="product.merchant" class="mb-1 text-xs font-semibold text-black/60">
              {{ product.merchant }}
            </span>
            <span class="line-clamp-2 text-sm leading-5 font-bold break-words md:text-base">
              {{ product.name }}
            </span>
            <span
              v-if="product.description"
              class="mt-1 line-clamp-2 text-xs leading-5 break-words text-black/60"
            >
              {{ product.description }}
            </span>
            <span class="mt-auto pt-3">
              <span v-if="product.price" class="block text-sm">
                <span class="text-xs text-black/60">Giá tham khảo</span>
                <span class="block font-bold">{{ money(product.price) }}</span>
              </span>
              <span class="mt-2 block text-sm font-bold underline underline-offset-4">
                Xem nơi bán
                <span class="sr-only">(mở trong tab mới)</span>
              </span>
            </span>
          </span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import StorefrontImage from '@/components/storefront/StorefrontImage.vue'
import { trackFeature } from '@/composables/useAnalytics'
import { money } from '@/modules/shared/types'
import type {
  ExternalProductCard,
  ExternalProductPlacement,
} from '@/modules/content/external-product/types'

const props = defineProps<{
  products: ExternalProductCard[]
  placement: ExternalProductPlacement
}>()

const headingId = useId()

function trackClick(product: ExternalProductCard) {
  trackFeature('click_external_product', {
    item_id: product.id,
    item_name: product.name,
    merchant: product.merchant,
    link_position: props.placement.toLowerCase(),
  })
}
</script>
