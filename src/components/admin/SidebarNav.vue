<template>
  <aside class="flex h-full flex-col border-r border-slate-800 bg-slate-950 text-white">
    <RouterLink
      to="/admin/dashboard"
      class="flex shrink-0 items-center gap-3 px-4 py-4 text-white no-underline focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none focus-visible:ring-inset"
    >
      <span
        class="grid h-9 w-9 place-items-center rounded-lg bg-white text-sm font-black text-slate-950"
        aria-hidden="true"
        >FS</span
      >
      <span class="font-bold">Quản trị</span>
    </RouterLink>

    <nav
      class="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.2)_transparent] space-y-4 overflow-y-auto px-3 pb-4"
      aria-label="Menu quản trị"
    >
      <div v-for="group in groups" :key="group.label">
        <!-- Nhóm chỉ có một mục trùng tên (Tổng quan) thì không cần tiêu đề nhóm. -->
        <p
          v-if="showGroupLabel(group)"
          class="mb-1 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"
        >
          {{ group.label }}
        </p>
        <ul class="m-0 list-none space-y-0.5 p-0">
          <li v-for="item in group.items" :key="item.to">
            <RouterLink v-slot="{ isActive, href, navigate }" :to="item.to" custom>
              <a
                :href="href"
                :class="navClass(isActive)"
                :aria-current="isActive ? 'page' : undefined"
                @click="navigate"
              >
                <component :is="item.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
                <span class="min-w-0 truncate">{{ item.label }}</span>
              </a>
            </RouterLink>
          </li>
        </ul>
      </div>
    </nav>

    <div class="shrink-0 border-t border-white/10 p-3">
      <RouterLink :to="storefrontLink.to" :class="navClass(false)">
        <component :is="storefrontLink.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ storefrontLink.label }}</span>
      </RouterLink>
    </div>
  </aside>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import {
  adminStorefrontLink as storefrontLink,
  visibleAdminNavGroups,
  type AdminNavGroup,
} from '@/config/adminNav'
import { useAppStore } from '@/stores/app'
import { cn } from '@/utils/cn'

const appStore = useAppStore()
const groups = computed(() => visibleAdminNavGroups(appStore.isFullAdmin))

function showGroupLabel(group: AdminNavGroup) {
  return !(group.items.length === 1 && group.items[0]?.label === group.label)
}

function navClass(isActive: boolean) {
  return cn(
    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium no-underline transition focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none',
    isActive
      ? 'bg-white font-semibold text-slate-950'
      : 'text-slate-300 hover:bg-white/10 hover:text-white',
  )
}
</script>
