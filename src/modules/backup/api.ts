import { env } from '@/config/env'
import { httpClient } from '@/lib/http/httpClient'
import type { ApiEnvelope } from '@/types/http'
import type { BackupImageList, BackupSummary, BackupType } from './types'

export const backupApi = {
  async summary() {
    const res = await httpClient.get<ApiEnvelope<BackupSummary>>('/admin/backups')
    return res.data.data
  },
  async imageList() {
    const res = await httpClient.get<ApiEnvelope<BackupImageList>>('/admin/backups/images')
    return res.data.data
  },
  // Vé dùng một lần, hết hạn sau khoảng một phút. Trình duyệt tải thẳng file bằng vé này nên
  // file vài trăm MB không phải nằm trong bộ nhớ của trang (tải qua axios thì có).
  async downloadUrl(type: BackupType) {
    const res = await httpClient.post<ApiEnvelope<{ ticket: string }>>('/admin/backups/tickets', {
      type,
    })
    const base = env.apiBaseUrl.replace(/\/+$/, '')
    return `${base}/backups/download?ticket=${encodeURIComponent(res.data.data.ticket)}`
  },
}
