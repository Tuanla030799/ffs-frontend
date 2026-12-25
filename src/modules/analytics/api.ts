import { httpClient } from '@/lib/http/httpClient'
import { ApiError, type ApiEnvelope } from '@/types/http'
import type { TrafficRangeDays, TrafficReport, TrafficTopPage, TrafficTotals } from './types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : []
}

function toNumber(value: unknown) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function normalizeTotals(value: unknown): TrafficTotals {
  const row = asRecord(value)
  return {
    views: toNumber(row.views),
    visitors: toNumber(row.visitors),
    sessions: toNumber(row.sessions),
  }
}

function normalizeTopPages(value: unknown): TrafficTopPage[] {
  return asRecords(value).map((item) => ({
    slug: String(item.slug || ''),
    name: typeof item.name === 'string' && item.name.trim() ? item.name : null,
    path: String(item.path || ''),
    views: toNumber(item.views),
    visitors: toNumber(item.visitors),
  }))
}

// Chuẩn hoá phòng thủ: khi `configured: false` BE có thể bỏ trống các phần còn lại, nên thiếu
// field nào thì coi như 0/rỗng thay vì để biểu đồ nhận `undefined`/`NaN`.
function normalizeTraffic(data: unknown, requestedDays: number): TrafficReport {
  const row = asRecord(data)
  const range = asRecord(row.range)

  return {
    configured: row.configured === true,
    range: {
      from: String(range.from || ''),
      to: String(range.to || ''),
      days: toNumber(range.days) || requestedDays,
    },
    totals: normalizeTotals(row.totals),
    previousTotals:
      row.previousTotals && typeof row.previousTotals === 'object'
        ? normalizeTotals(row.previousTotals)
        : null,
    daily: asRecords(row.daily)
      .filter((point) => point.date)
      .map((point) => ({
        date: String(point.date),
        views: toNumber(point.views),
        visitors: toNumber(point.visitors),
      })),
    topProducts: normalizeTopPages(row.topProducts),
    topBlogs: normalizeTopPages(row.topBlogs),
    generatedAt: String(row.generatedAt || ''),
  }
}

// 404 = bản backend đang chạy chưa có route thống kê truy cập (BE trả 404 cho route không tồn tại).
export function isAnalyticsUnsupported(error: unknown) {
  return error instanceof ApiError && error.status === 404
}

// 503 `ANALYTICS_UNAVAILABLE`: GA4 đã cấu hình nhưng backend tạm thời không lấy được số liệu.
export function isAnalyticsUnavailable(error: unknown) {
  return error instanceof ApiError && error.code === 'ANALYTICS_UNAVAILABLE'
}

export const analyticsApi = {
  async traffic(days: TrafficRangeDays) {
    const res = await httpClient.get<ApiEnvelope<unknown>>('/admin/analytics/traffic', {
      params: { days },
    })
    return normalizeTraffic(res.data.data, days)
  },
}
