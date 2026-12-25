export type BackupType = 'DATABASE' | 'IMAGES'

export interface BackupSummary {
  collections: number
  documents: number
  images: number
  imageBytes: number
  // Đang có một lượt tải bản sao lưu chạy ở backend (mỗi lúc chỉ cho một lượt).
  running: boolean
}
