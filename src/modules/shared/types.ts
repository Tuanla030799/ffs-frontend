import type { PageResult } from '@/types/http'
export type Status = 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'DELETED' | string
export type Paginated<T> = PageResult<T>
export interface ListQuery {
  keyword?: string
  page?: number
  limit?: number
  status?: string
}
export function unwrapList<T>(data: unknown, fallbackPage = 1, fallbackLimit = 20): PageResult<T> {
  if (Array.isArray(data)) {
    return {
      items: data as T[],
      total: data.length,
      page: fallbackPage,
      limit: fallbackLimit,
      totalPages: data.length ? 1 : 0,
    }
  }
  const row = (data || {}) as Record<string, unknown>
  const raw = row.items || row.content || row.rows || row.data || []
  const items = Array.isArray(raw) ? (raw as T[]) : []
  const total = Number(row.total ?? row.totalElements ?? items.length)
  const limit = Number(row.limit ?? row.size ?? fallbackLimit)
  const totalPages = Number(
    row.totalPages ?? row.total_pages ?? Math.ceil(total / Math.max(limit, 1)),
  )

  return {
    items,
    total,
    page: Number(row.page ?? row.pageNumber ?? fallbackPage),
    limit,
    totalPages,
  }
}
// Tạo formatter một lần: khởi tạo Intl.NumberFormat tốn CPU và hàm này chạy cho từng giá khi SSR.
let vndFormatter: Intl.NumberFormat | undefined
export function money(value?: number | null) {
  vndFormatter ||= new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  })
  return vndFormatter.format(Number(value || 0))
}
export function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : []
}
