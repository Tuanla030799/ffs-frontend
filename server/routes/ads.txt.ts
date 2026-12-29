import { adsensePublisherId } from '../../src/lib/adsense'

// Khai báo với các mạng quảng cáo rằng chỉ tài khoản AdSense này được bán quảng cáo trên domain.
export default defineEventHandler((event) => {
  const publisherId = adsensePublisherId(
    String(useRuntimeConfig(event).public.adsenseClientId || ''),
  )

  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  // Nội dung chỉ đổi khi deploy; bot hỏi file này thường xuyên.
  setHeader(event, 'cache-control', 'public, max-age=3600')

  if (!publisherId) {
    setResponseStatus(event, 404)
    return 'Not found\n'
  }
  // f08c47fec0942fa0 là mã chứng nhận cố định của Google, giống nhau cho mọi tài khoản.
  return `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`
})
