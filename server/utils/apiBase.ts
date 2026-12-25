import type { H3Event } from 'h3'

// URL tuyệt đối của API backend cho code chạy trong Nitro (sitemap, xoá cache). Base tương đối
// (`/api`, build Docker sau Nginx) được ghép với origin của request.
export function apiBaseUrl(event: H3Event) {
  const configured = String(useRuntimeConfig(event).public.apiBaseUrl || '/api').replace(/\/+$/, '')
  if (/^https?:\/\//i.test(configured)) return configured
  return `${getRequestURL(event).origin}${configured.startsWith('/') ? '' : '/'}${configured}`
}
