// Quy tắc thuần (không phụ thuộc Nitro) cho cache HTML ở edge, dùng trong
// server/plugins/edge-cache.ts.

// Trang public có HTML giống nhau cho mọi khách. Section public mới phải được thêm vào đây.
const CACHEABLE_PATHS = [
  /^\/$/,
  /^\/(products|collections|brands|blogs)\/?$/,
  /^\/(products|collections|brands|blogs)\/[^/]+\/?$/,
  /^\/(about|faq|chinh-sach-bao-mat)\/?$/,
]

export function isCacheablePath(pathname: string) {
  return CACHEABLE_PATHS.some((pattern) => pattern.test(pathname))
}

// Khu vực không bao giờ được cache chung, kể cả trang 404 của nó: quản trị, thanh toán, đơn hàng.
const PRIVATE_PATHS = /^\/(admin|checkout|order-success)(\/|$)/

export function isPrivatePath(pathname: string) {
  return PRIVATE_PATHS.test(pathname)
}

// Trang có nội dung tự đổi theo giờ mà không ai bấm lưu: banner hẹn giờ ở trang chủ, bài viết đặt
// lịch đăng ở trang chủ và danh sách bài viết.
const SCHEDULED_CONTENT_PATHS = /^\/(blogs\/?)?$/

// TTL dự phòng của Workers Cache (giây). Bình thường cache được xoá ngay khi admin lưu
// (POST /_cache/purge); TTL chỉ chặn các thay đổi không đi qua trang admin: nội dung hẹn giờ,
// dữ liệu sửa thẳng trong DB.
export function workersCacheTtl(pathname: string) {
  return SCHEDULED_CONTENT_PATHS.test(pathname) ? 60 * 60 : 24 * 60 * 60
}

// Trang 404 (đường dẫn sai, slug đã xoá) được Workers Cache giữ ngắn để bot và link hỏng không bắt
// Worker dựng lại trang mỗi lần. Ngắn vì slug đó có thể được tạo sau này mà không qua trang admin.
export const NOT_FOUND_TTL_SECONDS = 10 * 60

// Tham số do nền tảng quảng cáo, mạng xã hội gắn vào link. Chúng không đổi nội dung trang, chỉ
// được script đo lường phía client đọc từ thanh địa chỉ.
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'gclsrc',
  'gbraid',
  'wbraid',
  'dclid',
  'gad_source',
  'gad_campaignid',
  'msclkid',
  'ttclid',
  'twclid',
  'li_fat_id',
  'igshid',
  'mc_cid',
  'mc_eid',
  'yclid',
  'srsltid',
  'zarsrc',
  '_ga',
  '_gl',
])

function isTrackingParam(name: string) {
  const key = name.toLowerCase()
  return key.startsWith('utm_') || TRACKING_PARAMS.has(key)
}

// `tracking`: query có tham số đo lường; `other`: query có tham số khác (bộ lọc, phân trang...).
export function classifyQuery(search: string) {
  let tracking = false
  let other = false
  for (const name of new URLSearchParams(search).keys()) {
    if (isTrackingParam(name)) tracking = true
    else other = true
  }
  return { tracking, other }
}

const SCANNER_PREFIXES = [
  '/wp-',
  '/wordpress',
  '/cgi-bin',
  '/actuator',
  '/graphql',
  '/server-status',
  '/server-info',
  '/_ignition',
  '/vendor/',
  '/phpmyadmin',
  '/pma',
  '/xmlrpc',
  '/owa/',
  '/autodiscover',
  // FE không có /api và /files: trên Workers trình duyệt gọi thẳng BE, trên Docker Nginx chuyển hai
  // đường dẫn này sang BE trước khi tới Nuxt.
  '/api/',
  '/files/',
  '/_next/',
  '/administrator',
  '/telescope',
  '/_profiler',
  '/_debugbar',
  '/solr/',
  '/jenkins',
  '/remote/',
  '/ecp/',
  '/hnap1',
  '/boaform',
]
const CONTENT_SECTION = /^\/(products|collections|brands|blogs)\//
const HIDDEN_SEGMENT = /(^|\/)\./
const FILE_EXTENSION = /\.[a-z0-9]{1,10}$/

// Đường dẫn chắc chắn không phải trang của site: bot dò lỗ hổng (/.env, /wp-login.php...) và
// file không tồn tại (/meta.json, chunk /_nuxt của bản build cũ). Chỉ được gọi cho request đã
// rơi xuống bước render trang, tức không khớp file tĩnh hay server route nào.
export function isJunkPath(pathname: string) {
  const path = pathname.toLowerCase()
  if (HIDDEN_SEGMENT.test(path) || path.startsWith('/_nuxt/')) return true
  if (SCANNER_PREFIXES.some((prefix) => path.startsWith(prefix))) return true
  // Payload của Nuxt và slug sản phẩm/bài viết có dấu chấm vẫn phải được render.
  if (path.endsWith('/_payload.json') || CONTENT_SECTION.test(path)) return false
  return FILE_EXTENSION.test(path)
}
