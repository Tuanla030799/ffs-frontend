const countFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const percentFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function formatCount(value?: number | null) {
  return countFormat.format(Number(value || 0))
}

export function formatPercent(value: number) {
  return `${percentFormat.format(value)}%`
}

// Số có tối đa một chữ số thập phân, ví dụ "3,2" (số trang mỗi phiên).
export function formatDecimal(value: number) {
  return percentFormat.format(Number.isFinite(value) ? value : 0)
}

// Thời lượng dễ đọc: "45 giây", "1 phút 23 giây", "1 giờ 5 phút".
export function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours) return `${hours} giờ ${minutes} phút`
  if (minutes) return `${minutes} phút ${total % 60} giây`
  return `${total} giây`
}

export interface PeriodChange {
  // `new`: kỳ trước bằng 0 nên không tính được phần trăm.
  direction: 'up' | 'down' | 'flat' | 'new'
  percent: number | null
}

// So sánh với kỳ trước; trả `null` khi không có số liệu kỳ trước.
export function periodChange(current: number, previous?: number | null): PeriodChange | null {
  if (previous === undefined || previous === null || !Number.isFinite(previous)) return null
  if (previous === 0) {
    // Tránh chia cho 0: từ 0 lên một số dương không có phần trăm có nghĩa.
    return current > 0 ? { direction: 'new', percent: null } : { direction: 'flat', percent: 0 }
  }

  const percent = ((current - previous) / Math.abs(previous)) * 100
  if (Math.abs(percent) < 0.05) return { direction: 'flat', percent: 0 }
  return { direction: percent > 0 ? 'up' : 'down', percent }
}

export function periodChangeText(change: PeriodChange) {
  if (change.direction === 'new') return 'Mới phát sinh'
  if (change.direction === 'flat' || change.percent === null) return 'Không đổi'
  return `${change.percent > 0 ? '+' : '-'}${formatPercent(Math.abs(change.percent))}`
}

// Tách chuỗi `yyyy-MM-dd` thay vì `new Date()` để không lệch ngày theo múi giờ trình duyệt.
function dateParts(date: string) {
  const [year = '', month = '', day = ''] = date.slice(0, 10).split('-')
  return { year, month, day }
}

export function formatDayMonth(date: string) {
  const { month, day } = dateParts(date)
  return day && month ? `${day}/${month}` : date
}

export function formatFullDate(date: string) {
  const { year, month, day } = dateParts(date)
  return day && month && year ? `${day}/${month}/${year}` : date
}

// Các mốc trục y là số nguyên tròn (1, 2, 5 × 10^n), bắt đầu từ 0 và phủ hết `max`.
export function niceTicks(max: number, targetCount = 4) {
  const rough = Math.max(max, 1) / targetCount
  const power = 10 ** Math.max(0, Math.floor(Math.log10(rough)))
  const fraction = rough / power
  const step = ([1, 2, 5].find((candidate) => fraction <= candidate) ?? 10) * power
  const top = Math.ceil(Math.max(max, 1) / step) * step
  const ticks: number[] = []
  for (let value = 0; value <= top; value += step) ticks.push(value)
  return ticks
}
