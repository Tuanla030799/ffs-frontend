export interface BackupDriveFile {
  name: string
  sizeBytes: number
}

// Một lượt sao lưu lên Google Drive: tự động theo lịch (SCHEDULED) hoặc do admin bấm nút (MANUAL).
export interface BackupDriveRun {
  trigger: 'SCHEDULED' | 'MANUAL'
  startedAt: string | null
  finishedAt: string | null
  ok: boolean
  message: string
  files: BackupDriveFile[]
}

export interface BackupDriveStatus {
  // false khi backend chưa được cấp quyền vào Google Drive.
  configured: boolean
  running: boolean
  // Có sau lượt sao lưu đầu tiên.
  folderUrl: string | null
  // Ngày gần nhất (yyyy-MM-dd, giờ Việt Nam) đã có bản sao database trên Drive.
  lastDatabaseDay: string | null
  // Database tự sao lưu sau mỗi `databaseIntervalDays` ngày (7 = mỗi tuần) kể từ bản gần nhất, từ giờ
  // `databaseHour`, và giữ `databaseRetention` bản gần nhất.
  databaseHour: number
  databaseIntervalDays: number
  databaseRetention: number
  lastRun: BackupDriveRun | null
}

// Một dòng lịch sử: mỗi lượt sao lưu lên Google Drive để lại một bản ghi.
export interface BackupDriveRunRecord {
  id: string
  trigger: 'SCHEDULED' | 'MANUAL'
  status: 'RUNNING' | 'SUCCESS' | 'FAILED'
  // Tài khoản quản trị đã bấm nút; null với lượt tự động.
  requestedBy: string | null
  startedAt: string
  // Hai trường dưới là null khi lượt còn đang chạy.
  finishedAt: string | null
  message: string | null
  files: BackupDriveFile[]
  totalBytes: number
}

export interface BackupSummary {
  collections: number
  documents: number
  images: number
  imageBytes: number
  // Sao lưu tự động lên Google Drive. Bản backend cũ chưa trả trường này.
  drive?: BackupDriveStatus
}
