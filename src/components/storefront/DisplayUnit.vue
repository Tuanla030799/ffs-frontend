<template>
  <!-- Giữ sẵn chiều cao để nội dung không nhảy khi quảng cáo hiện ra. -->
  <aside v-if="enabled && !hidden" ref="rootRef" aria-label="Quảng cáo">
    <p class="mb-2 text-xs text-black/60">Quảng cáo</p>
    <div class="min-h-[280px]">
      <ins
        v-if="active"
        ref="unitRef"
        class="adsbygoogle"
        style="display: block"
        :data-ad-client="env.adsenseClientId"
        :data-ad-slot="env.adsenseSlotId"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  </aside>
</template>

<script setup lang="ts">
// Ô quảng cáo Google AdSense. Tên file tránh chữ "ad" vì trình chặn quảng cáo chặn cả module của
// dev server. Script chỉ tải khi khách cuộn gần tới ô, nên không làm chậm phần đầu trang.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { env } from '@/config/env'
import { adsensePublisherId, isAdsenseSlotId, loadAdsense } from '@/lib/adsense'

const enabled =
  Boolean(adsensePublisherId(env.adsenseClientId)) && isAdsenseSlotId(env.adsenseSlotId)
const rootRef = ref<HTMLElement | null>(null)
const unitRef = ref<HTMLElement | null>(null)
const active = ref(false)
const hidden = ref(false)
let nearObserver: IntersectionObserver | undefined
let statusObserver: MutationObserver | undefined
let unmounted = false

async function show() {
  try {
    await loadAdsense(env.adsenseClientId)
    if (unmounted) return
    active.value = true
    await nextTick()
    if (!unitRef.value) return
    // Google không có quảng cáo phù hợp thì đánh dấu `unfilled`: bỏ khung trống.
    statusObserver = new MutationObserver(() => {
      if (unitRef.value?.dataset.adStatus === 'unfilled') hidden.value = true
    })
    statusObserver.observe(unitRef.value, { attributeFilter: ['data-ad-status'] })
    const queue = (window.adsbygoogle = window.adsbygoogle || [])
    queue.push({})
  } catch {
    // Bị chặn hoặc lỗi mạng: ẩn ô, trang vẫn dùng bình thường.
    hidden.value = true
  }
}

onMounted(() => {
  if (!rootRef.value) return
  nearObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      nearObserver?.disconnect()
      void show()
    },
    { rootMargin: '400px' },
  )
  nearObserver.observe(rootRef.value)
})

onBeforeUnmount(() => {
  unmounted = true
  nearObserver?.disconnect()
  statusObserver?.disconnect()
})
</script>
