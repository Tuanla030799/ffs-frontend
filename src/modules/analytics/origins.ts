import type { TrafficLocation, TrafficRankItem, TrafficSource } from './types'

// Gộp và đặt tên tiếng Việt cho hai bảng "Khách ở tỉnh/thành nào" và "Khách đến từ nguồn nào".
// BE trả đúng tên GA4 ghi nhận: tỉnh bằng tiếng Anh, nguồn là tên miền hoặc giá trị `utm_source`.

const VIETNAM = 'VN'

// 34 tỉnh/thành từ tháng 7/2025, kèm các tỉnh cũ đã nhập vào. Chưa rõ Google dùng tên cũ hay mới nên
// nhận cả hai và luôn cộng về tỉnh hiện nay.
const PROVINCES: Record<string, string[]> = {
  'Cao Bằng': [],
  'Điện Biên': [],
  'Hà Nội': [],
  'Hà Tĩnh': [],
  Huế: [],
  'Lai Châu': [],
  'Lạng Sơn': [],
  'Nghệ An': [],
  'Quảng Ninh': [],
  'Sơn La': [],
  'Thanh Hóa': [],
  'Tuyên Quang': ['Hà Giang'],
  'Lào Cai': ['Yên Bái'],
  'Thái Nguyên': ['Bắc Kạn'],
  'Phú Thọ': ['Vĩnh Phúc', 'Hòa Bình'],
  'Bắc Ninh': ['Bắc Giang'],
  'Hưng Yên': ['Thái Bình'],
  'Hải Phòng': ['Hải Dương'],
  'Ninh Bình': ['Hà Nam', 'Nam Định'],
  'Quảng Trị': ['Quảng Bình'],
  'Đà Nẵng': ['Quảng Nam'],
  'Quảng Ngãi': ['Kon Tum'],
  'Gia Lai': ['Bình Định'],
  'Khánh Hòa': ['Ninh Thuận'],
  'Lâm Đồng': ['Đắk Nông', 'Bình Thuận'],
  'Đắk Lắk': ['Phú Yên'],
  'TP. Hồ Chí Minh': ['Bình Dương', 'Bà Rịa - Vũng Tàu'],
  'Đồng Nai': ['Bình Phước'],
  'Tây Ninh': ['Long An'],
  'Cần Thơ': ['Sóc Trăng', 'Hậu Giang'],
  'Vĩnh Long': ['Bến Tre', 'Trà Vinh'],
  'Đồng Tháp': ['Tiền Giang'],
  'Cà Mau': ['Bạc Liêu'],
  'An Giang': ['Kiên Giang'],
}

// Các tỉnh cũ nay thuộc `name`, ví dụ "Bình Dương" của TP. Hồ Chí Minh.
export function formerProvinces(name: string) {
  return PROVINCES[name] ?? []
}

// "Ho Chi Minh City", "Quang Ninh Province", "Haiphong" → "hochiminh", "quangninh", "haiphong".
function provinceKey(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/\b(province|city|tp)\b/g, '')
    .replace(/[^a-z]/g, '')
}

const PROVINCE_NAMES = new Map<string, string>([
  ...Object.entries(PROVINCES).flatMap(([name, former]) =>
    [name, ...former].map((label): [string, string] => [provinceKey(label), name]),
  ),
  ['thuathienhue', 'Huế'],
  ['daclak', 'Đắk Lắk'],
  ['dacnong', 'Đắk Nông'],
])

// Google ghi "(not set)" khi không xác định được; rỗng thì coi như vậy.
function isUnknown(value: string) {
  return !value || value === '(not set)'
}

let countryNames: Intl.DisplayNames | undefined

function countryName(countryId: string) {
  countryNames ??= new Intl.DisplayNames('vi', { type: 'region' })
  try {
    return countryNames.of(countryId) || countryId
  } catch {
    // Mã không đúng dạng ISO thì hiện nguyên văn.
    return countryId
  }
}

function locationLabel({ countryId, region }: TrafficLocation) {
  if (isUnknown(countryId)) return 'Không rõ vị trí'
  // Khách nước ngoài gộp theo quốc gia: shop chỉ cần biết từng tỉnh trong nước.
  if (countryId !== VIETNAM) return countryName(countryId)
  if (isUnknown(region)) return 'Việt Nam (không rõ tỉnh)'
  return PROVINCE_NAMES.get(provinceKey(region)) ?? region
}

// Mỗi nền tảng có nhiều tên: tên miền chính, tên miền chuyển hướng (`l.facebook.com`) và giá trị
// `utm_source` trong link quảng cáo (`fb`, `ig`).
const SOURCES: [label: string, pattern: RegExp][] = [
  ['Facebook', /^(fb|facebook|messenger|m\.me)$|facebook|messenger\.com$/],
  ['Instagram', /^(ig|insta)$|instagram/],
  ['TikTok', /tiktok/],
  ['Zalo', /zalo/],
  ['YouTube', /youtube|^youtu\.be$/],
  ['Threads', /^threads$|threads\.(net|com)$/],
  ['Shopee', /shopee/],
  ['Gmail', /^mail\.google\.|^gmail/],
  ['Google', /^google$|(^|\.)google\./],
  ['Bing', /(^|\.)bing(\.com)?$/],
  ['Cốc Cốc', /coccoc/],
  ['ChatGPT', /chatgpt|openai/],
]

function sourceLabel(source: string) {
  if (isUnknown(source)) return 'Không rõ nguồn'
  if (source === '(direct)') return 'Vào thẳng website'
  const name = source.toLowerCase()
  return SOURCES.find(([, pattern]) => pattern.test(name))?.[0] ?? source
}

interface OriginCount {
  label: string
  count: number
  secondary: number
}

// Cộng các dòng cùng tên. Số phiên cộng đúng; số khách là gần đúng vì một người có thể nằm ở nhiều
// dòng.
function rankOrigins(rows: OriginCount[]): TrafficRankItem[] {
  const groups = new Map<string, TrafficRankItem>()
  for (const row of rows) {
    if (row.count <= 0) continue
    const { label } = row
    const group = groups.get(label) ?? { key: label, label, count: 0, secondary: 0 }
    group.count += row.count
    group.secondary += row.secondary
    groups.set(label, group)
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

// Xếp theo số khách, con số phụ là số phiên.
export function rankLocations(locations: TrafficLocation[]) {
  return rankOrigins(
    locations.map((row) => ({
      label: locationLabel(row),
      count: row.visitors,
      secondary: row.sessions,
    })),
  )
}

// Xếp theo số phiên: một nền tảng có nhiều tên miền nên cộng số khách dễ bị trùng hơn.
export function rankSources(sources: TrafficSource[]) {
  return rankOrigins(
    sources.map((row) => ({
      label: sourceLabel(row.source),
      count: row.sessions,
      secondary: row.visitors,
    })),
  )
}
