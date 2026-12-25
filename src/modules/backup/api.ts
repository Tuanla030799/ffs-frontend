import { env } from '@/config/env'
import { httpClient } from '@/lib/http/httpClient'
import type { ApiEnvelope } from '@/types/http'
import type { BackupImageList, BackupSummary, BackupType } from './types'

export const backupApi = {
  async summary() {
    const res = await httpClient.get<ApiEnvelope<BackupSummary>>('/admin/backups')
    return res.data.data
  },
  // `month` (yyyy-MM): chỉ lấy ảnh của tháng đó; bỏ trống là toàn bộ ảnh.
  async imageList(month?: string) {
    const res = await httpClient.get<ApiEnvelope<BackupImageList>>('/admin/backups/images', {
      params: month ? { month } : undefined,
    })
    return res.data.data
  },
  // Vé dùng một lần, hết hạn sau khoảng một phút. Trình duyệt tải thẳng file bằng vé này nên
  // file vài trăm MB không phải nằm trong bộ nhớ của trang (tải qua axios thì có).
  async downloadUrl(type: BackupType, month?: string) {
    const res = await httpClient.post<ApiEnvelope<{ ticket: string }>>('/admin/backups/tickets', {
      type,
      ...(month ? { month } : {}),
    })
    const base = env.apiBaseUrl.replace(/\/+$/, '')
    return `${base}/backups/download?ticket=${encodeURIComponent(res.data.data.ticket)}`
  },
}
