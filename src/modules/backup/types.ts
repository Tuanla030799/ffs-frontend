export type BackupType = 'DATABASE' | 'IMAGES'

// Danh sách ảnh để trình duyệt tự tải thẳng từ địa chỉ ảnh công khai. `path` là tên trong file ZIP
// (dưới thư mục files/), `guide` là nội dung file hướng dẫn khôi phục.
export interface BackupImageFile {
  path: string
  url: string
  sizeBytes?: number | null
}
export interface BackupImageList {
  guide: string
  files: BackupImageFile[]
}

export interface BackupSummary {
  collections: number
  documents: number
  images: number
  imageBytes: number
  // Đang có một lượt tải bản sao lưu chạy ở backend (mỗi lúc chỉ cho một lượt).
  running: boolean
}
