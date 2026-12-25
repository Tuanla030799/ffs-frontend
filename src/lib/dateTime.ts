type DateTimeInput = string | Date | null | undefined

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime())
}

function toDate(value: DateTimeInput): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return isValidDate(date) ? date : null
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function toBackendDateTime(value: string | Date | null): string | null {
  const date = toDate(value)
  return date ? date.toISOString() : null
}

export function toDateTimeLocalInput(value: DateTimeInput): string {
  const date = toDate(value)
  if (!date) return ''

  return [
    date.getFullYear(),
    '-',
    pad(date.getMonth() + 1),
    '-',
    pad(date.getDate()),
    'T',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes()),
  ].join('')
}

export function formatLocalDateTime(value: DateTimeInput): string {
  const date = toDate(value)
  if (!date) return '-'

  return [
    pad(date.getDate()),
    '/',
    pad(date.getMonth() + 1),
    '/',
    date.getFullYear(),
    ' ',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes()),
    ':',
    pad(date.getSeconds()),
  ].join('')
}

// Việt Nam không đổi giờ mùa nên cộng thẳng 7 giờ rồi đọc theo UTC.
const VIETNAM_UTC_OFFSET_MS = 7 * 60 * 60 * 1000

// Ngày giờ theo giờ Việt Nam, dùng cho trang public. Không được phụ thuộc múi giờ của máy như
// formatLocalDateTime: HTML render trên server (Worker chạy giờ UTC) phải ra đúng chuỗi mà trình
// duyệt render lại lúc hydrate, nếu không giờ hiển thị bị nhảy và Vue báo lệch hydrate.
export function formatVietnamDateTime(value: DateTimeInput): string {
  const date = toDate(value)
  if (!date) return '-'

  const shifted = new Date(date.getTime() + VIETNAM_UTC_OFFSET_MS)
  return [
    pad(shifted.getUTCDate()),
    '/',
    pad(shifted.getUTCMonth() + 1),
    '/',
    shifted.getUTCFullYear(),
    ' ',
    pad(shifted.getUTCHours()),
    ':',
    pad(shifted.getUTCMinutes()),
    ':',
    pad(shifted.getUTCSeconds()),
  ].join('')
}
