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

// Mức độ gắn bó trong một kỳ. `engagementSeconds`: tổng thời gian website nằm ở phía trước màn
// hình của khách (giây); `returningVisitors`: khách có ít nhất một phiên không phải phiên đầu.
export interface TrafficEngagement {
  engagementSeconds: number
  returningVisitors: number
}

// Một sự kiện GA4: `count` là số lần, `visitors` là số khách khác nhau đã gửi sự kiện đó.
export interface TrafficEvent {
  name: string
  count: number
  visitors: number
}

// Vị trí của khách, Google đoán theo địa chỉ IP. `countryId`: mã ISO 3166-1 alpha-2; `region`: tên
// tỉnh/thành bằng tiếng Anh; là "(not set)" khi Google không xác định được.
export interface TrafficLocation {
  countryId: string
  region: string
  visitors: number
  sessions: number
}

// Nơi dẫn khách tới website: tên miền, giá trị `utm_source` hoặc "(direct)".
export interface TrafficSource {
  source: string
  visitors: number
  sessions: number
}

// Một dòng trong bảng xếp hạng của trang Tổng quan (trang được xem, tính năng được dùng, vị trí và
// nguồn của khách).
export interface TrafficRankItem {
  key: string
  label: string
  // Đường dẫn trên storefront; để trống thì dòng không có link.
  href?: string
  // Con số chính dùng để xếp hạng, và con số phụ hiện bên dưới (mặc định là số khách).
  count: number
  secondary: number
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
  // Ba phần dưới là `null` khi backend không lấy được (lần gọi Google thứ hai lỗi) hoặc bản
  // backend đang chạy chưa hỗ trợ.
  engagement: TrafficEngagement | null
  previousEngagement: TrafficEngagement | null
  // Mọi sự kiện GA4 ghi nhận trong kỳ, kể cả sự kiện tự động (`page_view`, `session_start`...).
  events: TrafficEvent[] | null
  // Cũng là `null` như trên, nhưng thuộc một lần gọi Google khác.
  locations: TrafficLocation[] | null
  sources: TrafficSource[] | null
  generatedAt: string
}
