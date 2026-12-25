import DOMPurify from 'dompurify'

// ---------------------------------------------------------------------------
// Allowlist dùng chung cho cả hai đường lọc: DOMPurify (trình duyệt) và tokenizer (SSR).
// Mọi quyết định giữ/bỏ thuộc tính đều đi qua `sanitizeAttribute` nên hai đường cho cùng kết quả.
// Allowlist này khớp với sanitizer của backend (`HtmlSanitizerService`, mô tả ở `docs/API.md` của
// BE, mục "HTML rich text"): đổi một bên thì đổi cả bên kia, và FE không bao giờ được rộng hơn BE.
// Khác biệt có chủ ý: FE kiểm tra chặt hơn giá trị của `id`, `dir`, `target`, `data-*`, kích thước;
// còn `img[src]` giữ quy tắc URL sẵn có của FE (BE giới hạn thêm theo host `/files`).
// ---------------------------------------------------------------------------

const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'div',
  'span',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'mark',
  'sub',
  'sup',
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'colgroup',
  'col',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'iframe',
]

const SAFE_LINK_REL = 'noopener noreferrer'
const HTML_BLANK_PATTERN = /^[\t\n\f\r ]*$/

// --- style -----------------------------------------------------------------
// Mỗi khai báo được xét riêng: thuộc tính phải nằm trong danh sách và giá trị phải khớp trọn vẹn
// mẫu của thuộc tính đó. Không có thuộc tính nào nhận `url()`, nên không tải được tài nguyên ngoài.

const UNSAFE_STYLE_VALUE_PATTERN =
  /(?:url\s*\(|expression\s*\(|javascript:|data:|vbscript:|@import|behavior\s*:|\/\*|!\s*important|[\\<>])/i

// Khoảng trắng theo đúng `\s` của Java (BE) để hai bên chấp nhận cùng một tập giá trị.
const CSS_SPACE = '[ \\t\\n\\x0B\\f\\r]'
const CSS_NUMBER = '\\d+(?:\\.\\d+)?'
const CSS_ALPHA = `(?:,${CSS_SPACE}*(?:${CSS_NUMBER}|\\.\\d+)${CSS_SPACE}*)?`
const CSS_SPACE_SPLIT_PATTERN = new RegExp(`${CSS_SPACE}+`)

const COLOR_PATTERNS = [
  /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/,
  new RegExp(
    `^rgba?\\(${CSS_SPACE}*\\d{1,3}${CSS_SPACE}*,${CSS_SPACE}*\\d{1,3}${CSS_SPACE}*,${CSS_SPACE}*\\d{1,3}${CSS_SPACE}*${CSS_ALPHA}\\)$`,
  ),
  new RegExp(
    `^hsla?\\(${CSS_SPACE}*\\d{1,3}${CSS_SPACE}*,${CSS_SPACE}*\\d{1,3}%${CSS_SPACE}*,${CSS_SPACE}*\\d{1,3}%${CSS_SPACE}*${CSS_ALPHA}\\)$`,
  ),
  // Tên màu (`red`, `transparent`...): chỉ một từ gồm chữ cái.
  /^[a-z]{3,20}$/,
]

const TEXT_ALIGN_VALUES = new Set(['left', 'right', 'center', 'justify', 'start', 'end'])
const FONT_WEIGHT_VALUES = new Set(
  ['normal', 'bold', 'bolder', 'lighter'].concat([
    '100',
    '200',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
    '900',
  ]),
)
const FONT_STYLE_VALUES = new Set(['normal', 'italic', 'oblique'])
const TEXT_DECORATION_VALUES = new Set(['none', 'underline', 'line-through', 'overline'])
const FONT_SIZE_KEYWORDS = new Set(
  ['xx-small', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large'].concat([
    'smaller',
    'larger',
  ]),
)
const BORDER_STYLE_VALUES = new Set(['none', 'solid', 'dashed', 'dotted', 'double'])
const VERTICAL_ALIGN_VALUES = new Set(['top', 'middle', 'bottom', 'baseline'])
const PAGE_BREAK_VALUES = new Set(['always', 'auto', 'avoid'])

const FONT_SIZE_PATTERN = new RegExp(`^${CSS_NUMBER}(?:px|rem|em|%)$`)
const FONT_FAMILY_PATTERN = /^[\p{L}\p{N} \t\n\v\f\r,'"-]+$/u
const LINE_HEIGHT_PATTERN = new RegExp(`^(?:normal|${CSS_NUMBER}(?:px|rem|em|%)?)$`)
const LETTER_SPACING_PATTERN = new RegExp(`^-?${CSS_NUMBER}(?:px|rem|em)$`)
const BOX_SIZE_PATTERN = new RegExp(`^(?:auto|${CSS_NUMBER}(?:px|rem|em|%))$`)
const MARGIN_PATTERN = new RegExp(`^${CSS_NUMBER}(?:px|rem|em|%)$`)
const PADDING_PATTERN = new RegExp(
  `^${CSS_NUMBER}(?:px|rem|em)(?:${CSS_SPACE}+${CSS_NUMBER}(?:px|rem|em)){0,3}$`,
)
const BORDER_WIDTH_PATTERN = new RegExp(`^${CSS_NUMBER}px(?:${CSS_SPACE}+${CSS_NUMBER}px){0,3}$`)
const BORDER_PATTERN = new RegExp(
  `^${CSS_NUMBER}px${CSS_SPACE}+(?:solid|dashed|dotted|double|none)${CSS_SPACE}+(\\S.*)$`,
)
const IMAGE_RADIUS_PATTERN = /^\d{1,3}(?:\.\d+)?px$/
const IMAGE_SPACE_PATTERN = /^\d{1,3}px$/

function isSafeColor(lowerValue: string) {
  return COLOR_PATTERNS.some((pattern) => pattern.test(lowerValue))
}

function isSafeBorder(lowerValue: string) {
  if (lowerValue === 'none' || lowerValue === '0') return true
  const color = BORDER_PATTERN.exec(lowerValue)?.[1]
  return Boolean(color && isSafeColor(color))
}

// Giá trị được giữ cho một khai báo, hoặc null để bỏ. Mỗi thuộc tính có tập giá trị đóng riêng.
function safeStyleValue(tagName: string, property: string, rawValue: string) {
  const value = rawValue.trim()
  if (!value || UNSAFE_STYLE_VALUE_PATTERN.test(value)) return null

  const lower = value.toLowerCase()
  const keep = (valid: boolean) => (valid ? lower : null)

  switch (property) {
    case 'color':
    case 'background':
    case 'background-color':
    case 'border-color':
      return isSafeColor(lower) ? value : null
    case 'font-family':
      return value.length <= 160 && FONT_FAMILY_PATTERN.test(value) ? value : null
    case 'text-align':
      return keep(TEXT_ALIGN_VALUES.has(lower))
    case 'font-size':
      return keep(FONT_SIZE_KEYWORDS.has(lower) || FONT_SIZE_PATTERN.test(lower))
    case 'font-weight':
      return keep(FONT_WEIGHT_VALUES.has(lower))
    case 'font-style':
      return keep(FONT_STYLE_VALUES.has(lower))
    case 'text-decoration':
    case 'text-decoration-line':
      return keep(
        lower.split(CSS_SPACE_SPLIT_PATTERN).every((token) => TEXT_DECORATION_VALUES.has(token)),
      )
    case 'line-height':
      return keep(LINE_HEIGHT_PATTERN.test(lower))
    case 'letter-spacing':
      return keep(LETTER_SPACING_PATTERN.test(lower))
    case 'width':
    case 'height':
      return keep(BOX_SIZE_PATTERN.test(lower))
    case 'margin-left':
      return keep(MARGIN_PATTERN.test(lower))
    case 'padding':
      return keep(PADDING_PATTERN.test(lower))
    case 'border':
      return keep(isSafeBorder(lower))
    case 'border-width':
      return keep(BORDER_WIDTH_PATTERN.test(lower))
    case 'border-style':
      return keep(BORDER_STYLE_VALUES.has(lower))
    case 'vertical-align':
      return keep(VERTICAL_ALIGN_VALUES.has(lower))
    case 'page-break-after':
      return keep(PAGE_BREAK_VALUES.has(lower))
    // Bo góc: editor chỉ cho đặt trên ảnh.
    case 'border-radius':
      return keep(tagName === 'img' && IMAGE_RADIUS_PATTERN.test(lower))
    // Khoảng cách quanh ảnh, lưu trên <figure>; CSS của trang hiển thị đổi chúng thành margin.
    case '--image-hspace':
    case '--image-vspace':
      return keep(tagName === 'figure' && IMAGE_SPACE_PATTERN.test(lower))
    default:
      return null
  }
}

function sanitizeStyleAttribute(tagName: string, value: string) {
  return value
    .split(';')
    .map((declaration) => {
      const separatorIndex = declaration.indexOf(':')
      if (separatorIndex < 1) return ''

      const property = declaration.slice(0, separatorIndex).trim().toLowerCase()
      const propertyValue = safeStyleValue(tagName, property, declaration.slice(separatorIndex + 1))
      if (propertyValue === null) return ''

      // `background` chỉ nhận một màu nên ghi lại thành `background-color` (giống BE).
      return `${property === 'background' ? 'background-color' : property}: ${propertyValue}`
    })
    .filter(Boolean)
    .join('; ')
}

// --- class -----------------------------------------------------------------
// Chỉ <div> được mang class, và chỉ class của ngắt trang mà editor ghi ra. Class tuỳ ý sẽ cho
// nội dung mượn class tiện ích của trang (ví dụ phủ một lớp lên toàn màn hình).
const ALLOWED_CLASSES = new Set(['rte-page-break'])

function sanitizeClassAttribute(tagName: string, value: string) {
  if (tagName !== 'div') return ''
  return value
    .split(/[\t\n\f\r ]+/)
    .filter((token, index, tokens) => ALLOWED_CLASSES.has(token) && tokens.indexOf(token) === index)
    .join(' ')
}

// --- URL -------------------------------------------------------------------

const URL_SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:/i
const SAFE_URL_SCHEME_PATTERN = /^(?:https?|mailto|tel):/i
// `data:` phải viết thường: DOMPurify chỉ nhận đúng tiền tố này cho ảnh.
const SAFE_DATA_IMAGE_PATTERN = /^data:image\/(?:png|gif|jpe?g|webp|avif);base64,/
// Các ký tự DOMPurify bỏ đi trước khi xét scheme. Xét trên cùng chuỗi đã bỏ để hai đường lọc đồng
// nhất, và để `java\tscript:` hay `java script:` không lọt qua.
// eslint-disable-next-line no-control-regex
const URL_WHITESPACE_PATTERN = /[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g
// `\` được trình duyệt coi như `/`: `//host`, `/\host` và `\\host` đều dẫn ra khỏi site.
const OFFSITE_RELATIVE_URL_PATTERN = /^(?:\/\/|\\|\/\\)/
// Video nhúng của editor: <div data-youtube-video><iframe src="https://www.youtube.com/embed/...">.
const IFRAME_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'])
const IFRAME_SRC_PATTERN = /^https:\/\/([a-z0-9.-]+)(?::443)?(?:[/?#][\x21-\x7e]*)?$/i

// Chuẩn hoá giống trình duyệt khi phân tích URL: bỏ tab/xuống dòng ở mọi vị trí và ký tự điều
// khiển/khoảng trắng ở hai đầu (chặn ` javascript:` hay `java\tscript:`).
function normalizeUrl(value: string) {
  return (
    value
      .replace(/[\t\n\r]/g, '')
      // eslint-disable-next-line no-control-regex
      .replace(/^[\u0000- ]+|[\u0000- ]+$/g, '')
  )
}

function hasUnsafeScheme(url: string) {
  const compact = url.replace(URL_WHITESPACE_PATTERN, '')
  return URL_SCHEME_PATTERN.test(compact) && !SAFE_URL_SCHEME_PATTERN.test(compact)
}

// Link: URL tuyệt đối phải là http/https/mailto/tel; URL tương đối được giữ, trừ dạng trỏ sang
// host khác.
function sanitizeLinkUrl(value: string) {
  const url = normalizeUrl(value)
  if (!url || hasUnsafeScheme(url)) return null
  return OFFSITE_RELATIVE_URL_PATTERN.test(url.replace(URL_WHITESPACE_PATTERN, '')) ? null : url
}

function sanitizeImageUrl(value: string) {
  const url = normalizeUrl(value)
  if (!url) return null
  return !hasUnsafeScheme(url) || SAFE_DATA_IMAGE_PATTERN.test(url) ? url : null
}

// Chỉ nhúng trình phát YouTube qua https, không userinfo, không cổng lạ.
function sanitizeFrameUrl(value: string) {
  const host = IFRAME_SRC_PATTERN.exec(value)?.[1]
  return host && IFRAME_HOSTS.has(host.toLowerCase()) ? value : null
}

// --- thuộc tính theo từng thẻ ----------------------------------------------

type AttributeValidator = (value: string) => string | null

const matching =
  (pattern: RegExp): AttributeValidator =>
  (value) =>
    pattern.test(value) ? value : null
const anyText: AttributeValidator = (value) => value

const dimension = matching(/^\d{1,5}(?:\.\d{1,3})?(?:px|%)?$/)
const pixels = matching(/^\d{1,4}$/)
const flag = matching(/^(?:true)?$/)
const blockAlign = matching(/^(?:left|center|right)$/)

// Reserved: id mà Nuxt và script đo lường tra cứu qua `getElementById`/`window[id]`. Mẫu bên dưới
// còn loại mọi id bắt đầu bằng `_` (`__nuxt`, `__NUXT_DATA__`).
const RESERVED_IDS = new Set(['teleports', 'datalayer', 'gtag', 'ga', 'fbq'])
const ANCHOR_ID_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,63}$/u
// Điểm neo trong bài (`<h2 id="...">` cho link `#...`).
const anchorId: AttributeValidator = (value) =>
  ANCHOR_ID_PATTERN.test(value) && !RESERVED_IDS.has(value.toLowerCase()) ? value : null

const TEXT_BLOCK_TAGS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']
const ATTRIBUTE_RULES = new Map<string, Map<string, AttributeValidator>>()

function allowAttributes(tagNames: string[], rules: Record<string, AttributeValidator>) {
  for (const tagName of tagNames) {
    const tagRules = ATTRIBUTE_RULES.get(tagName) ?? new Map<string, AttributeValidator>()
    for (const [attrName, validator] of Object.entries(rules)) tagRules.set(attrName, validator)
    ATTRIBUTE_RULES.set(tagName, tagRules)
  }
}

// `rel` không nhận từ nội dung: mọi <a> luôn được gắn `SAFE_LINK_REL`.
allowAttributes(['a'], {
  href: sanitizeLinkUrl,
  title: anyText,
  target: matching(/^_(?:blank|self|parent|top)$/),
})
allowAttributes(['img'], {
  src: sanitizeImageUrl,
  alt: anyText,
  title: anyText,
  width: dimension,
  height: dimension,
})
allowAttributes(['figure'], {
  'data-align': matching(/^(?:left|center|right|wrap-left|wrap-right)$/),
})
allowAttributes(['div'], {
  'data-youtube-video': flag,
  'data-special-container': flag,
  'data-page-break': flag,
  'data-align': blockAlign,
})
// Không có `srcdoc`, `name`, `sandbox`, `allow`...: iframe chỉ mang đúng bốn thuộc tính này.
allowAttributes(['iframe'], {
  src: sanitizeFrameUrl,
  width: pixels,
  height: pixels,
  allowfullscreen: matching(/^(?:true|allowfullscreen)?$/),
})
allowAttributes(['ol'], { start: matching(/^-?\d{1,9}$/) })
allowAttributes(TEXT_BLOCK_TAGS, { dir: matching(/^(?:ltr|rtl)$/), id: anchorId })
allowAttributes(['table'], {
  'data-borderless': matching(/^true$/),
  'data-align': blockAlign,
  width: dimension,
})
allowAttributes(['col'], { width: dimension })
allowAttributes(['th', 'td'], {
  colspan: pixels,
  rowspan: pixels,
  colwidth: matching(/^\d{1,5}(?:,\d{1,5})*$/),
})

// DOMPurify bỏ thuộc tính có giá trị chứa các chuỗi này (chống mXSS); làm giống ở cả hai đường.
const MARKUP_BREAKING_VALUE_PATTERN =
  /(?:--!?|\])>|<\/(?:style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i

// Điểm quyết định duy nhất cho thuộc tính: trả về giá trị được giữ, hoặc null để bỏ thuộc tính.
function sanitizeAttribute(tagName: string, attrName: string, rawValue: string) {
  const value = rawValue.trim()
  if (attrName.startsWith('on') || MARKUP_BREAKING_VALUE_PATTERN.test(value)) return null

  if (attrName === 'style') return sanitizeStyleAttribute(tagName, value) || null
  if (attrName === 'class') return sanitizeClassAttribute(tagName, value) || null

  const validator = ATTRIBUTE_RULES.get(tagName)?.get(attrName)
  return validator ? validator(value) : null
}

// --- DOMPurify (trình duyệt) -----------------------------------------------

const URL_ATTRS = new Set(['href', 'src'])
const RULED_ATTR_NAMES = Array.from(
  new Set(Array.from(ATTRIBUTE_RULES.values()).flatMap((rules) => Array.from(rules.keys()))),
)
// `id` không nằm ở đây: nó chỉ được giữ qua `forceKeepAttr` sau khi `anchorId` đã duyệt.
const DOMPURIFY_ALLOWED_ATTR = ['style', 'class', ...RULED_ATTR_NAMES.filter((n) => n !== 'id')]
// Các thuộc tính không chứa URL: không để DOMPurify áp biểu thức kiểm tra URL lên giá trị của
// chúng (ví dụ `colwidth="120,80"`), vì giá trị đã được duyệt bằng mẫu riêng ở trên.
const DOMPURIFY_URI_SAFE_ATTR = RULED_ATTR_NAMES.filter((name) => !URL_ATTRS.has(name))
// Đánh dấu tạm trên khung video vừa bị gỡ iframe; không thể đến từ nội dung vì không có trong
// allowlist, và luôn được gỡ trước khi trả kết quả.
const REMOVED_FRAME_MARKER = 'data-rte-removed-frame'

let isDomPurifyConfigured = false
let hasRemovedFrame = false

function configureDomPurify() {
  if (isDomPurifyConfigured || typeof DOMPurify.addHook !== 'function') return

  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName !== 'iframe') return

    const frame = node as Element
    if (sanitizeAttribute('iframe', 'src', frame.getAttribute('src') ?? '') !== null) {
      // Nội dung trong <iframe> là raw text và không bao giờ hiển thị: luôn bỏ.
      frame.textContent = ''
      return
    }

    // iframe không phải YouTube bị gỡ hẳn; khung bọc của editor sẽ được gỡ nếu sau đó rỗng.
    const wrapper = frame.parentNode as Element | null
    wrapper?.removeChild(frame)
    if (wrapper?.nodeName === 'DIV' && wrapper.hasAttribute('data-youtube-video')) {
      wrapper.setAttribute(REMOVED_FRAME_MARKER, '')
      hasRemovedFrame = true
    }
  })
  DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
    const attrName = data.attrName.toLowerCase()
    if (attrName === REMOVED_FRAME_MARKER) {
      // Chỉ hook ở trên mới đặt được marker này, sau khi thuộc tính của khung bọc đã được lọc.
      data.keepAttr = false
      return
    }

    const value = sanitizeAttribute(node.nodeName.toLowerCase(), attrName, data.attrValue)
    if (value === null) {
      data.keepAttr = false
      return
    }

    data.attrValue = value
    if (attrName === 'id') {
      // DOMPurify bỏ id trùng tên thuộc tính của `document` (ví dụ `title`), điều tokenizer SSR
      // không tái hiện được. `anchorId` đã duyệt giá trị nên giữ nguyên để hai đường đồng nhất.
      if (node.getAttribute('id') !== value) node.setAttribute('id', value)
      data.forceKeepAttr = true
    }
  })
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') node.setAttribute('rel', SAFE_LINK_REL)
  })

  isDomPurifyConfigured = true
}

// Gỡ khung video đã mất iframe nếu bên trong không còn gì (giống BE), trên một document tách rời.
function removeEmptiedFrameWrappers(html: string) {
  const container = document.implementation.createHTMLDocument('').body
  container.innerHTML = html

  // Duyệt ngược để khung lồng bên trong được xét trước khung bên ngoài.
  const wrappers = Array.from(container.querySelectorAll(`[${REMOVED_FRAME_MARKER}]`)).reverse()
  for (const wrapper of wrappers) {
    wrapper.removeAttribute(REMOVED_FRAME_MARKER)
    if (!wrapper.firstElementChild && HTML_BLANK_PATTERN.test(wrapper.textContent ?? '')) {
      wrapper.remove()
    }
  }

  return container.innerHTML
}

// ---------------------------------------------------------------------------
// Bộ lọc dùng khi SSR (Node/Workers không có DOM nên DOMPurify không chạy được).
// Nguyên tắc an toàn: đọc input thành token rồi tự dựng lại toàn bộ output. Mọi ký tự `<`/`>`
// không thuộc một thẻ được cho phép đều bị escape, mọi thẻ/thuộc tính trong output do chính
// hàm này tạo ra, nên trình duyệt không thể đọc ra thẻ hay thuộc tính nào ngoài allowlist.
// ---------------------------------------------------------------------------

const ALLOWED_TAG_SET = new Set(ALLOWED_TAGS)
const VOID_TAGS = new Set(['br', 'hr', 'img', 'col'])
// Bỏ cả phần nội dung bên trong (tương tự FORBID_CONTENTS của DOMPurify).
const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'object',
  'template',
  'noscript',
  'noembed',
  'noframes',
  'textarea',
  'title',
  'xmp',
  'svg',
  'math',
  'audio',
  'video',
])
// Thẻ mở các phần tử này sẽ tự đóng thẻ <p> đang mở (theo quy tắc phân tích HTML).
const CLOSES_PARAGRAPH = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'div',
  'ul',
  'ol',
  'blockquote',
  'pre',
  'figure',
  'figcaption',
  'hr',
  'table',
])
const SCOPE_BOUNDARY_TAGS = new Set(['table', 'td', 'th'])
const TABLE_SECTION_TAGS = new Set(['thead', 'tbody', 'tfoot'])
const HTML_WHITESPACE = /[\t\n\f\r ]/
const TAG_NAME_PATTERN = /[a-zA-Z][^\t\n\f\r />]*/y
const BASIC_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

type ParsedTag = {
  name: string
  closing: boolean
  attrs: Array<[name: string, value: string | null]>
  end: number
}

function escapeText(value: string) {
  return value.replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeAttribute(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// Giải mã một phần entity để kiểm tra giá trị thuộc tính. Output luôn escape mọi `&`, nên giá trị
// trình duyệt nhận được đúng bằng chuỗi đã kiểm tra ở đây (entity lạ chỉ hiển thị nguyên văn).
function decodeEntities(value: string) {
  return value.replace(
    /&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,31}));/gi,
    (match, decimal?: string, hex?: string, named?: string) => {
      if (named) return BASIC_ENTITIES[named.toLowerCase()] ?? match

      const codePoint = decimal ? Number.parseInt(decimal, 10) : Number.parseInt(hex || '', 16)
      if (!codePoint || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
        return '�'
      }
      return String.fromCodePoint(codePoint)
    },
  )
}

function parseTag(html: string, start: number): ParsedTag | null {
  let index = start + 1
  const closing = html[index] === '/'
  if (closing) index += 1

  TAG_NAME_PATTERN.lastIndex = index
  const nameMatch = TAG_NAME_PATTERN.exec(html)
  if (!nameMatch) return null

  const name = nameMatch[0].toLowerCase()
  const attrs: ParsedTag['attrs'] = []
  index += nameMatch[0].length

  while (index < html.length) {
    while (index < html.length && (HTML_WHITESPACE.test(html[index]!) || html[index] === '/')) {
      index += 1
    }
    if (index >= html.length) return null
    if (html[index] === '>') return { name, closing, attrs, end: index + 1 }

    const attrNameStart = index
    if (html[index] === '=') index += 1
    while (index < html.length && !/[\t\n\f\r />=]/.test(html[index]!)) index += 1
    const attrName = html.slice(attrNameStart, index).toLowerCase()

    while (index < html.length && HTML_WHITESPACE.test(html[index]!)) index += 1

    let value: string | null = null
    if (html[index] === '=') {
      index += 1
      while (index < html.length && HTML_WHITESPACE.test(html[index]!)) index += 1

      const quote = html[index]
      if (quote === '"' || quote === "'") {
        const closeIndex = html.indexOf(quote, index + 1)
        if (closeIndex === -1) return null
        value = html.slice(index + 1, closeIndex)
        index = closeIndex + 1
      } else {
        const valueStart = index
        while (index < html.length && !/[\t\n\f\r >]/.test(html[index]!)) index += 1
        value = html.slice(valueStart, index)
      }
    }

    attrs.push([attrName, value])
  }

  return null
}

function skipDroppedContent(html: string, tagName: string, from: number) {
  const closingTag = new RegExp(`</${tagName}(?=[\\t\\n\\f\\r />]|$)`, 'gi')
  closingTag.lastIndex = from
  const match = closingTag.exec(html)
  if (!match) return html.length

  const end = html.indexOf('>', match.index)
  return end === -1 ? html.length : end + 1
}

// Thuộc tính được giữ của một thẻ, theo thứ tự xuất hiện; thuộc tính lặp lại lấy lần đầu như trình
// duyệt. Thuộc tính không có giá trị (`<iframe allowfullscreen>`) được coi là chuỗi rỗng.
function sanitizeAttributes(tagName: string, attrs: ParsedTag['attrs']) {
  const seen = new Set<string>()
  const result = new Map<string, string>()

  for (const [name, rawValue] of attrs) {
    if (seen.has(name)) continue
    seen.add(name)

    const value = sanitizeAttribute(tagName, name, decodeEntities(rawValue ?? ''))
    if (value !== null) result.set(name, value)
  }

  if (tagName === 'a') result.set('rel', SAFE_LINK_REL)

  return result
}

type OpenElement = {
  name: string
  // Vị trí trong output ngay trước và ngay sau thẻ mở, để gỡ cả phần tử nếu nó trở nên rỗng.
  start: number
  contentStart: number
  isFrameWrapper: boolean
  hasRemovedFrame: boolean
}

// Dựng output và giữ HTML luôn cân bằng thẻ, để nội dung lỗi (ví dụ <table> không đóng) không kéo
// phần còn lại của trang vào bên trong nó khi SSR.
class HtmlBuilder {
  private output = ''
  private stack: OpenElement[] = []

  private findOpen(tagName: string, boundaries: Set<string>) {
    for (let index = this.stack.length - 1; index >= 0; index -= 1) {
      const current = this.stack[index]!.name
      if (current === tagName) return index
      if (boundaries.has(current)) return -1
    }
    return -1
  }

  private findOpenAny(tagNames: Set<string>, boundaries: Set<string>) {
    for (let index = this.stack.length - 1; index >= 0; index -= 1) {
      const current = this.stack[index]!.name
      if (tagNames.has(current)) return index
      if (boundaries.has(current)) return -1
    }
    return -1
  }

  private closeFrom(index: number) {
    while (this.stack.length > index) {
      const element = this.stack.pop()!
      // Khung video đã mất iframe (không phải YouTube) và không còn gì bên trong: gỡ cả khung.
      if (
        element.hasRemovedFrame &&
        HTML_BLANK_PATTERN.test(this.output.slice(element.contentStart))
      ) {
        this.output = this.output.slice(0, element.start)
      } else {
        this.output += `</${element.name}>`
      }
    }
  }

  text(value: string) {
    this.output += value
  }

  open(tagName: string, attributes: Map<string, string>) {
    if (CLOSES_PARAGRAPH.has(tagName)) {
      const paragraph = this.findOpen('p', SCOPE_BOUNDARY_TAGS)
      if (paragraph !== -1) this.closeFrom(paragraph)
    }
    if (tagName === 'li') {
      const item = this.findOpen('li', new Set(['ul', 'ol', ...SCOPE_BOUNDARY_TAGS]))
      if (item !== -1) this.closeFrom(item)
    }
    if (tagName === 'td' || tagName === 'th') {
      const cell = this.findOpenAny(new Set(['td', 'th']), new Set(['tr', 'table']))
      if (cell !== -1) this.closeFrom(cell)
    }
    if (tagName === 'tr') {
      const row = this.findOpen('tr', new Set(['table', ...TABLE_SECTION_TAGS]))
      if (row !== -1) this.closeFrom(row)
    }
    if (TABLE_SECTION_TAGS.has(tagName)) {
      const section = this.findOpenAny(TABLE_SECTION_TAGS, new Set(['table']))
      if (section !== -1) this.closeFrom(section)
    }
    if (tagName === 'tr' || tagName === 'colgroup' || TABLE_SECTION_TAGS.has(tagName)) {
      const columns = this.findOpen('colgroup', new Set(['table']))
      if (columns !== -1) this.closeFrom(columns)
    }

    const start = this.output.length
    const serialized = Array.from(
      attributes,
      ([name, value]) => ` ${name}="${escapeAttribute(value)}"`,
    ).join('')
    this.output += `<${tagName}${serialized}>`

    if (tagName === 'iframe') {
      // Nội dung trong <iframe> luôn bị bỏ nên đóng thẻ ngay.
      this.output += '</iframe>'
    } else if (!VOID_TAGS.has(tagName)) {
      this.stack.push({
        name: tagName,
        start,
        contentStart: this.output.length,
        isFrameWrapper: tagName === 'div' && attributes.has('data-youtube-video'),
        hasRemovedFrame: false,
      })
    }
  }

  close(tagName: string) {
    for (let index = this.stack.length - 1; index >= 0; index -= 1) {
      if (this.stack[index]!.name === tagName) {
        this.closeFrom(index)
        return
      }
    }
  }

  // Một iframe không hợp lệ vừa bị bỏ: ghi nhớ trên khung bọc trực tiếp của nó (nếu có).
  markRemovedFrame() {
    const parent = this.stack[this.stack.length - 1]
    if (parent?.isFrameWrapper) parent.hasRemovedFrame = true
  }

  finish() {
    this.closeFrom(0)
    return this.output
  }
}

function sanitizeServerHtml(input: string) {
  const html = input.replace(/\0/g, '')
  const builder = new HtmlBuilder()
  let index = 0

  while (index < html.length) {
    const tagStart = html.indexOf('<', index)
    if (tagStart === -1) {
      builder.text(escapeText(html.slice(index)))
      break
    }

    builder.text(escapeText(html.slice(index, tagStart)))

    if (html.startsWith('<!--', tagStart)) {
      const commentEnd = html.indexOf('-->', tagStart + 4)
      index = commentEnd === -1 ? html.length : commentEnd + 3
      continue
    }

    const nextChar = html[tagStart + 1]
    if (nextChar === '!' || nextChar === '?') {
      const end = html.indexOf('>', tagStart + 2)
      index = end === -1 ? html.length : end + 1
      continue
    }

    const tag = parseTag(html, tagStart)
    if (!tag) {
      builder.text('&lt;')
      index = tagStart + 1
      continue
    }

    index = tag.end
    if (!tag.closing && tag.name === 'iframe') {
      // Trình duyệt đọc nội dung trong <iframe> như raw text và không hiển thị: luôn bỏ.
      index = skipDroppedContent(html, tag.name, index)
      const attributes = sanitizeAttributes(tag.name, tag.attrs)
      if (attributes.has('src')) builder.open(tag.name, attributes)
      else builder.markRemovedFrame()
      continue
    }
    if (!tag.closing && DROP_CONTENT_TAGS.has(tag.name)) {
      index = skipDroppedContent(html, tag.name, index)
      continue
    }
    if (!ALLOWED_TAG_SET.has(tag.name) || tag.name === 'iframe') continue

    if (tag.closing) builder.close(tag.name)
    else builder.open(tag.name, sanitizeAttributes(tag.name, tag.attrs))
  }

  return builder.finish()
}

export function sanitizeHtml(html?: string | null) {
  const dirtyHtml = html || ''

  if (typeof DOMPurify.sanitize !== 'function') {
    return sanitizeServerHtml(dirtyHtml)
  }

  configureDomPurify()
  hasRemovedFrame = false

  const cleanHtml = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: DOMPURIFY_ALLOWED_ATTR,
    // Mặc định DOMPurify nhận mọi `data-*`/`aria-*`; ở đây chỉ nhận những thuộc tính có quy tắc.
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ADD_URI_SAFE_ATTR: DOMPURIFY_URI_SAFE_ATTR,
    FORBID_TAGS: ['script', 'style', 'object', 'embed'],
    // Bỏ cả nội dung của các thẻ này, giống `DROP_CONTENT_TAGS` của tokenizer SSR.
    ADD_FORBID_CONTENTS: ['object', 'textarea'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/i,
  })

  return hasRemovedFrame ? removeEmptiedFrameWrappers(cleanHtml) : cleanHtml
}
