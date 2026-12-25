import { httpClient } from '@/lib/http/httpClient'
import { unwrapList } from '@/modules/shared/types'
import type { ApiEnvelope } from '@/types/http'
import type { BackupDriveRunRecord, BackupDriveStatus, BackupSummary } from './types'

export const backupApi = {
  async summary() {
    const res = await httpClient.get<ApiEnvelope<BackupSummary>>('/admin/backups')
    return res.data.data
  },
  async driveStatus() {
    const res = await httpClient.get<ApiEnvelope<BackupDriveStatus>>('/admin/backups/drive')
    return res.data.data
  },
  // Lịch sử các lượt sao lưu lên Google Drive, mới nhất trước.
  async driveRuns(page: number, limit: number) {
    const res = await httpClient.get<ApiEnvelope<unknown>>('/admin/backups/drive/runs', {
      params: { page, limit },
    })
    return unwrapList<BackupDriveRunRecord>(res.data.data, page, limit)
  },
  // Bắt đầu một lượt sao lưu lên Google Drive. Trả về ngay, lượt sao lưu chạy nền ở backend: theo dõi
  // bằng driveStatus().
  async runDrive() {
    const res = await httpClient.post<ApiEnvelope<BackupDriveStatus>>('/admin/backups/drive/run')
    return res.data.data
  },
}
