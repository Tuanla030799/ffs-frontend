import type { H3Event } from 'h3'
import {
  classifyQuery,
  isCacheablePath,
  isJunkPath,
  workersCacheTtl,
} from '../utils/edgeCacheRules'

// Giảm số lần Worker phải render HTML (CPU) trên gói Free. Có hai lớp cache, cả hai chỉ chạy
// trên Workers (có event.context.cloudflare); build Node/Docker chỉ dùng phần 404 sớm bên dưới.
//
// 1. Workers Cache (`cache.enabled` trong wrangler.jsonc): Cloudflare trả HTML đã cache trước
//    khi gọi Worker. Plugin chỉ đặt header cho từng response; khoá cache gồm cả query string
//    nên link quảng cáo (utm_*, fbclid...) luôn trượt lớp này.
// 2. Cache API (caches.default, theo từng data center, 5 phút): phục vụ link quảng cáo từ bản
//    HTML của URL sạch. Khi Workers Cache tắt, lớp này phục vụ cả URL sạch như trước đây.
//    Cache API không hoạt động trên *.workers.dev.
const LAYER2_TTL_SECONDS = 300

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

type CloudflareContext = {
  request?: Request
  env?: Record<string, unknown>
  context?: { waitUntil(promise: Promise<unknown>): void }
}

type EdgePlan = {
  pathname: string
  workersCache: boolean
  // HTML của request này giống nhau cho mọi khách (GET, trang public, không có bộ lọc).
  cacheable: boolean
  // Query chỉ gồm tham số đo lường: trang được render và lưu theo URL sạch.
  tracking: boolean
  // Khoá Cache API của bản HTML sạch.
  key?: Request
  hit: boolean
}

function edgeCache(): EdgeCache | undefined {
  return (globalThis as { caches?: { default?: EdgeCache } }).caches?.default
}

function cloudflareContext(event: H3Event) {
  return event.context.cloudflare as CloudflareContext | undefined
}

// Phải khớp với `cache.enabled` trong wrangler.jsonc (Worker không tự biết cấu hình đó).
function workersCacheEnabled(event: H3Event) {
  return cloudflareContext(event)?.env?.WORKERS_CACHE_ENABLED === 'true'
}

function planRequest(event: H3Event): EdgePlan | undefined {
  const request = cloudflareContext(event)?.request
  if (!request) return undefined

  const url = new URL(request.url)
  const plan: EdgePlan = {
    pathname: url.pathname,
    workersCache: workersCacheEnabled(event),
    cacheable: false,
    tracking: false,
    hit: false,
  }
  if (request.method !== 'GET' || request.headers.has('authorization')) return plan
  if (!isCacheablePath(url.pathname)) return plan

  // Query khác tham số đo lường (bộ lọc, phân trang...) không cache để không phình cache.
  const query = classifyQuery(url.search)
  if (query.other) return plan

  plan.cacheable = true
  plan.tracking = query.tracking
  if (edgeCache()) {
    // Gắn build ID vào khoá: sau mỗi lần deploy, HTML cũ (trỏ tới chunk JS của bản trước) không
    // còn được trả về nữa.
    const keyUrl = new URL(url.pathname, url.origin)
    const buildId = String(useRuntimeConfig(event).app?.buildId || '')
    if (buildId) keyUrl.searchParams.set('__build', buildId)
    plan.key = new Request(keyUrl.toString(), { method: 'GET' })
  }
  return plan
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:before', async (ctx) => {
    const { event } = ctx
    const pathname = event.path.split('?')[0] || '/'

    // Bot dò lỗ hổng và file không tồn tại: trả 404 dạng text ngay, không dựng trang 404 của
    // Nuxt (đỡ CPU). 404 của /_nuxt không được cache: URL đó có thể tồn tại lại sau khi rollback.
    if (isJunkPath(pathname)) {
      ctx.response = {
        body: 'Not Found',
        statusCode: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': pathname.startsWith('/_nuxt/') ? 'no-store' : 'public, max-age=3600',
        },
      }
      return
    }

    const plan = planRequest(event)
    if (!plan) return
    event.context.edgePlan = plan
    if (!plan.cacheable) return

    if (plan.tracking) {
      // Render từ URL sạch: bản HTML ở lớp 2 dùng chung cho mọi link quảng cáo nên không được
      // chứa query của riêng một khách (Nuxt ghi URL lúc render vào payload.path và client sẽ
      // dùng lại nó thay cho query thật trên thanh địa chỉ).
      event._path = plan.pathname
      event.node.req.url = plan.pathname
    }

    // URL sạch tới được Worker nghĩa là Workers Cache vừa hết hạn hoặc vừa bị xoá: phải render
    // mới, vì bản ở lớp 2 có thể là HTML cũ và sẽ bị Workers Cache giữ tiếp cả ngày.
    if (!plan.key || (plan.workersCache && !plan.tracking)) return

    const cached = await edgeCache()!.match(plan.key)
    if (!cached) return

    plan.hit = true
    ctx.response = {
      body: await cached.text(),
      statusCode: 200,
      headers: {
        'content-type': cached.headers.get('content-type') || 'text/html;charset=utf-8',
      },
    }
  })

  nitroApp.hooks.hook('render:response', (response, { event }) => {
    const plan = event.context.edgePlan as EdgePlan | undefined
    if (!plan) return

    const statusCode = response.statusCode ?? getResponseStatus(event)
    const renderedHeaders = new Headers(response.headers as Record<string, string>)
    // Không cache trang lỗi, trang thiếu dữ liệu (skipEdgeCache) hay response có cookie.
    const storable =
      plan.cacheable &&
      statusCode === 200 &&
      typeof response.body === 'string' &&
      !event.context.skipEdgeCache &&
      !renderedHeaders.has('set-cookie')

    const headers: Record<string, string> = {}
    if (plan.key) headers['x-edge-cache'] = plan.hit ? 'HIT' : 'MISS'
    if (plan.workersCache) {
      // Mọi response HTML phải nói rõ có cache hay không: thiếu Cache-Control thì Workers Cache
      // tự giữ 200 trong 2 giờ. `Cloudflare-CDN-Cache-Control` chỉ dành cho edge và được ưu tiên
      // hơn Cache-Control; trình duyệt luôn hỏi lại edge để thấy nội dung ngay sau khi xoá cache.
      // Admin, checkout, trang có bộ lọc, link quảng cáo và trang lỗi không bao giờ vào lớp này.
      const shared = storable && !plan.tracking
      headers['cache-control'] = shared ? 'public, max-age=0' : 'private, no-cache'
      headers['cloudflare-cdn-cache-control'] = shared
        ? `public, max-age=${workersCacheTtl(plan.pathname)}`
        : 'no-store'
    }
    response.headers = { ...response.headers, ...headers }

    if (!storable || !plan.key || plan.hit) return

    const put = edgeCache()!.put(
      plan.key,
      new Response(response.body as string, {
        status: 200,
        headers: {
          'content-type': renderedHeaders.get('content-type') || 'text/html;charset=utf-8',
          'cache-control': `public, max-age=${LAYER2_TTL_SECONDS}`,
        },
      }),
    )
    cloudflareContext(event)?.context?.waitUntil(put.catch(() => undefined))
  })

  // Lưới an toàn khi bật Workers Cache: server route quên đặt Cache-Control và trang lỗi không
  // được rơi vào TTL mặc định của Cloudflare (200: 2 giờ, 404: 3 phút).
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (workersCacheEnabled(event) && !getResponseHeader(event, 'cache-control')) {
      setResponseHeader(event, 'cache-control', 'no-store')
    }
  })
  nitroApp.hooks.hook('error', (_error, context) => {
    const event = context.event
    if (event && !event.handled && workersCacheEnabled(event)) {
      setResponseHeader(event, 'cache-control', 'no-store')
    }
  })
})
