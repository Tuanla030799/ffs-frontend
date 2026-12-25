// Thống kê lượt truy cập website (Google Analytics 4) cho trang Dashboard admin:
// `GET /admin/analytics/traffic?days=7|30|90`.

export const TRAFFIC_RANGE_OPTIONS = [7, 30, 90] as const
export type TrafficRangeDays = (typeof TRAFFIC_RANGE_OPTIONS)[number]

export interface TrafficRange {
  from: string
  to: string
  days: number
}

export interface TrafficTotals {
  views: number
  visitors: number
  sessions: number
}

// `date` dạng `yyyy-MM-dd`, BE đã điền 0 cho ngày không có lượt xem, ngày cũ nhất đứng trước.
export interface TrafficDailyPoint {
  date: string
  views: number
  visitors: number
}

// Một trang sản phẩm/bài viết: `name` là `null` khi BE không tìm thấy bản ghi theo `slug`;
// `path` là đường dẫn trên storefront (ví dụ `/products/<slug>`).
export interface TrafficTopPage {
  slug: string
  name: string | null
  path: string
  views: number
  visitors: number
}

export interface TrafficReport {
  // `false`: backend chưa được cấu hình GA4, các số liệu còn lại không có ý nghĩa.
  configured: boolean
  range: TrafficRange
  totals: TrafficTotals
  // Kỳ liền trước, cùng số ngày với kỳ đang xem.
  previousTotals: TrafficTotals | null
  daily: TrafficDailyPoint[]
  topProducts: TrafficTopPage[]
  topBlogs: TrafficTopPage[]
  generatedAt: string
}
