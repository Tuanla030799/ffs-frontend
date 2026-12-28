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
let vndFormatter: Intl.NumberFormat | undefined
// Giá là số nguyên nên được ghép chuỗi trực tiếp, cho ra đúng kết quả của Intl.NumberFormat
// ('1.234.567 ₫', dấu cách không ngắt dòng). Không dùng Intl ở đây vì lần khởi tạo đầu tiên trong
// một isolate của Workers tốn khoảng 10 ms CPU, tức mỗi lần SSR sau cold start. Giá trị khác
// thường (số lẻ, NaN, vô cực) vẫn đi qua Intl.
export function money(value?: number | null) {
  const amount = Number(value || 0)
  if (Number.isSafeInteger(amount)) {
    const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    return `${amount < 0 ? '-' : ''}${digits}\u00A0₫`
  }
  vndFormatter ||= new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  })
  return vndFormatter.format(amount)
}
export function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : []
}
