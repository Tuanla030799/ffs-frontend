const BLOCKED_TAGS = ['script', 'style', 'object', 'embed', 'link', 'meta', 'base', 'form']

// Iframe chỉ giữ video YouTube (https), khớp với sanitizer của API.
const ALLOWED_IFRAME_HOSTNAMES = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com']

function isAllowedIframe(el: Element): boolean {
  try {
    const url = new URL(el.getAttribute('src') ?? '')
    return url.protocol === 'https:' && ALLOWED_IFRAME_HOSTNAMES.includes(url.hostname)
  } catch {
    return false
  }
}

/** HTML rỗng về mặt nội dung (vd `<p></p>`, `<p><br></p>`), không tính ảnh/video. */
export function isEmptyHtml(html: string | null | undefined): boolean {
  if (!html) {
    return true
  }
  if (/<(img|video|iframe|figure)\b/i.test(html)) {
    return false
  }
  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim()
  return text === ''
}

/** Làm sạch HTML trước khi render preview (nội dung chưa qua sanitize của server). */
export function sanitizePreviewHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll(BLOCKED_TAGS.join(',')).forEach((el) => el.remove())
  doc.querySelectorAll('iframe').forEach((el) => {
    if (isAllowedIframe(el)) {
      el.removeAttribute('srcdoc')
    } else {
      el.remove()
    }
  })
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      const unsafeUrl =
        ['href', 'src', 'xlink:href', 'action', 'formaction'].includes(name) &&
        /^(javascript|data(?!:image\/)|vbscript):/.test(
          [...value].filter((ch) => ch.charCodeAt(0) > 32).join(''),
        )
      if (name.startsWith('on') || unsafeUrl) {
        el.removeAttribute(attr.name)
      }
    }
  })
  return doc.body.innerHTML
}
