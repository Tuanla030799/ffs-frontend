import { useToast } from '@/composables/useToast'
import { useAppStore } from '@/stores/app'

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return

  const appStore = useAppStore()
  appStore.hydrate()

  if (!appStore.isAuthenticated) {
    return navigateTo({
      name: 'admin-login',
      query: { redirect: to.fullPath },
    })
  }

  if (to.meta.fullAdminOnly && !appStore.isFullAdmin) {
    useToast().push('Chỉ tài khoản Quản trị viên được vào trang này.', 'warning')
    return navigateTo({ name: 'admin-dashboard' })
  }
})
