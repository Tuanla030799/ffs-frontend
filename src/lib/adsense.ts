// Google AdSense. Mã tài khoản có dạng `ca-pub-` và 16 chữ số; sai dạng thì coi như chưa cấu hình.
const CLIENT_ID = /^ca-(pub-\d{16})$/
const SLOT_ID = /^\d{6,20}$/

// `pub-...` dùng trong /ads.txt; chuỗi rỗng khi chưa cấu hình.
export function adsensePublisherId(clientId: string) {
  return CLIENT_ID.exec(clientId.trim())?.[1] || ''
}

export function isAdsenseSlotId(slotId: string) {
  return SLOT_ID.test(slotId.trim())
}

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

let scriptPromise: Promise<void> | undefined

// Tải script một lần cho cả phiên. Lỗi (mất mạng, trình chặn quảng cáo) thì cho phép thử lại ở
// trang sau.
export function loadAdsense(clientId: string) {
  scriptPromise ||= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      scriptPromise = undefined
      reject(new Error('AdSense script failed to load'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}
