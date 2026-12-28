<template>
  <div
    class="admin-layout-shell flex flex-col overflow-hidden bg-[var(--ui-bg)] lg:grid lg:grid-cols-[256px_minmax(0,1fr)]"
  >
    <div class="hidden min-h-0 lg:block">
      <SidebarNav />
    </div>
    <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Topbar
        class="shrink-0"
        :title="pageTitle"
        :description="pageDescription"
        :clearing-cache="clearingCache"
        @clear-cache="clearCache"
        @logout="logout"
      />

      <nav
        class="shrink-0 border-b border-slate-200 bg-white p-2 lg:hidden"
        aria-label="Menu quản trị"
      >
        <div class="flex gap-2 overflow-x-auto p-1">
          <NuxtLink
            v-for="item in quickLinks"
            :key="item.to"
            :to="item.to"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold no-underline transition focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-1 focus-visible:outline-none"
            :class="quickLinkClass(item.to)"
            :aria-current="isAdminNavActive(route.path, item.to) ? 'page' : undefined"
          >
            <component :is="item.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
            {{ item.label }}
          </NuxtLink>
        </div>
      </nav>
      <main
        class="admin-layout-main min-h-0 flex-1 overflow-y-scroll overscroll-contain p-4 sm:p-6"
      >
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useHead } from '#imports'
import { computed, ref } from 'vue'
import SidebarNav from '@/components/admin/SidebarNav.vue'
import Topbar from '@/components/admin/Topbar.vue'
import { useAppStore } from '@/stores/app'
import {
  adminStorefrontLink,
  findAdminNavItem,
  isAdminNavActive,
  visibleAdminNavGroups,
} from '@/config/adminNav'
import { provideUiDensity } from '@/components/ui/density'
import { adminAuthService } from '@/services/admin/auth.service'
import { useToast } from '@/composables/useToast'
import { purgeEdgeCacheNow } from '@/lib/edgeCachePurge'
import { refreshAccessToken } from '@/lib/http/httpClient'
import { cn } from '@/utils/cn'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const toast = useToast()

// data-area="admin" trên <html>: token bo góc/bóng riêng cho admin trong src/style.css (đặt trên
// <html> vì modal/dropdown được teleport ra body). Bỏ layout này thì thuộc tính tự gỡ.
useHead({
  htmlAttrs: { class: 'admin-scroll-lock', 'data-area': 'admin' },
  bodyAttrs: { class: 'admin-scroll-lock' },
})

// Ô nhập và nút trong admin dùng cỡ gọn (cao 40px); storefront không provide nên giữ nguyên.
provideUiDensity('compact')

const quickLinks = computed(() => [
  ...visibleAdminNavGroups(appStore.isFullAdmin).flatMap((group) => group.items),
  adminStorefrontLink,
])

// Tiêu đề theo mục menu đang mở để luôn là tiếng Việt; trang ngoài menu mới dùng meta.title.
const pageTitle = computed(
  () => findAdminNavItem(route.path)?.label || String(route.meta.title || 'Quản trị'),
)
const pageDescription = computed(() => String(route.meta.description || 'Quản trị bán giày.'))

function quickLinkClass(to: string) {
  return cn(
    isAdminNavActive(route.path, to)
      ? 'border-slate-950 bg-slate-950 text-white'
      : 'border-slate-200 bg-white text-slate-700',
  )
}

const clearingCache = ref(false)

// Xoá thủ công cache HTML ở edge, dùng khi dữ liệu đổi mà không qua trang admin hoặc lần xoá tự
// động sau khi lưu bị lỗi.
async function clearCache() {
  if (clearingCache.value) return
  clearingCache.value = true
  try {
    let result = await purgeEdgeCacheNow()
    if (result === 'unauthorized') {
      // Access token hết hạn khi để trang mở lâu: làm mới rồi thử lại một lần.
      const refreshed = await refreshAccessToken().catch(() => '')
      if (refreshed) result = await purgeEdgeCacheNow()
    }
    if (result === 'purged') {
      toast.push('Khách sẽ thấy nội dung mới ở lần tải trang tiếp theo.', 'success', 'Đã xoá cache')
    } else if (result === 'unsupported') {
      toast.push('Môi trường này không lưu sẵn trang nên không cần xoá cache.', 'info')
    } else if (result === 'unauthorized') {
      toast.push('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại rồi thử lại.', 'error')
    } else {
      toast.push('Không xoá được cache trang. Vui lòng thử lại sau.', 'error')
    }
  } finally {
    clearingCache.value = false
  }
}

async function logout() {
  try {
    // Luôn gọi logout: BE thu hồi token trong cookie HttpOnly và xoá cookie.
    await adminAuthService.logout(appStore.refreshToken)
  } finally {
    appStore.clearAuthSession()
    await router.replace({ name: 'admin-login' })
  }
}
</script>
