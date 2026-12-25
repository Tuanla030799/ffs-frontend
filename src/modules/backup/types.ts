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
  // Có giá trị (yyyy-MM) khi danh sách chỉ gồm ảnh của một tháng.
  month?: string | null
  files: BackupImageFile[]
}

// Một tháng có ảnh (yyyy-MM, tính theo thư mục ngày tải lên) và lượng ảnh của tháng đó.
export interface BackupImageMonth {
  month: string
  images: number
  imageBytes: number
}

export interface BackupSummary {
  collections: number
  documents: number
  images: number
  imageBytes: number
  // Đang có một lượt tải bản sao lưu chạy ở backend (mỗi lúc chỉ cho một lượt).
  running: boolean
  // Các tháng có ảnh, mới nhất trước. Bản backend cũ chưa trả trường này.
  imageMonths?: BackupImageMonth[]
}
