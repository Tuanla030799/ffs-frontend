import { Extension, Mark, Node, mergeAttributes, type Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Youtube from '@tiptap/extension-youtube'
import { TableKit, TableView } from '@tiptap/extension-table'
import type { DOMOutputSpec, Mark as PMMark, Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, Plugin, PluginKey, type Transaction } from '@tiptap/pm/state'
import { TableMap } from '@tiptap/pm/tables'
import { findWrapping } from '@tiptap/pm/transform'
import { cssLengthsToPx, cssLengthToPx, normalizeCssColor } from './css-values'

export const FONT_FAMILIES = [
  { label: 'Mặc định', value: '' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Roboto', value: 'Roboto, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
]

export const FONT_SIZES = [
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px (Chuẩn)', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
  { label: '28px', value: '28px' },
  { label: '32px', value: '32px' },
  { label: '36px', value: '36px' },
]

export const LINE_HEIGHTS = [
  { label: 'Mặc định', value: '' },
  { label: '1.0', value: '1' },
  { label: '1.2', value: '1.2' },
  { label: '1.4', value: '1.4' },
  { label: '1.5', value: '1.5' },
  { label: '1.7', value: '1.7' },
  { label: '2.0', value: '2' },
  { label: '2.5', value: '2.5' },
]

export const LETTER_SPACINGS = [
  { label: 'Mặc định', value: '' },
  { label: '0px', value: '0px' },
  { label: '0.5px', value: '0.5px' },
  { label: '1px', value: '1px' },
  { label: '1.5px', value: '1.5px' },
  { label: '2px', value: '2px' },
  { label: '3px', value: '3px' },
]

export const COMMON_EMOJIS = [
  '😀',
  '😊',
  '😂',
  '❤️',
  '👍',
  '👎',
  '👏',
  '🎉',
  '🔥',
  '⭐',
  '✅',
  '❌',
  '⚠️',
  'ℹ️',
  '📌',
  '📍',
  '📞',
  '📧',
  '🌐',
  '📄',
  '💡',
  '🚀',
  '📦',
  '🚚',
]

export const SPECIAL_CHARS = [
  '©',
  '®',
  '™',
  '§',
  '¶',
  '•',
  '…',
  '–',
  '—',
  '«',
  '»',
  '“',
  '”',
  '‘',
  '’',
  '€',
  '£',
  '¥',
  '₫',
  '°',
  '±',
  '×',
  '÷',
  '≠',
  '≤',
  '≥',
  '∞',
  'Ω',
  'π',
  'μ',
  '→',
  '←',
  '↑',
  '↓',
  '↔',
  '✓',
]

export const TEXT_COLORS = [
  '#000000',
  '#434343',
  '#666666',
  '#999999',
  '#005aaa',
  '#1890ff',
  '#52c41a',
  '#faad14',
  '#f5222d',
  '#722ed1',
  '#eb2f96',
]

const LINK_SCHEMES = /^(https?|mailto|tel):/i

/** A typed address, with https:// added to a bare "vnpost.vn/...". */
export function normalizeLinkUrl(url: string): string {
  const value = url.trim()
  return /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(value) ? `https://${value}` : value
}

/** A web, mail or phone address, or an anchor of the same page ("#muc-1"). */
export function isValidLinkUrl(url: string): boolean {
  const value = url.trim()
  return LINK_SCHEMES.test(value) || /^#[^\s#]+$/.test(value)
}

export const TABLE_BORDER_COLORS = ['#d9d9d9', '#8c8c8c', '#000000', '#005aaa', '#f5222d']

export const TABLE_BG_COLORS = [
  '#ffffff',
  '#eeeeee',
  '#fff3cd',
  '#d9ecff',
  '#e1f7d5',
  '#fde2e2',
  '#ffd54f',
  '#f5222d',
  '#52c41a',
  '#005aaa',
  '#722ed1',
  '#434343',
]

export type BorderPresetKey = 'none' | 'thin' | 'medium' | 'thick' | 'dashed' | 'dashed-thick'

export const BORDER_PRESETS: ReadonlyArray<{
  key: BorderPresetKey
  label: string
  borderWidth: string
  borderStyle: string
}> = [
  { key: 'none', label: 'Không viền (0px)', borderWidth: '0px', borderStyle: 'none' },
  { key: 'thin', label: 'Mảnh (1px)', borderWidth: '1px', borderStyle: 'solid' },
  { key: 'medium', label: 'Trung bình (2px)', borderWidth: '2px', borderStyle: 'solid' },
  { key: 'thick', label: 'Đậm (3px)', borderWidth: '3px', borderStyle: 'solid' },
  { key: 'dashed', label: 'Nét đứt mảnh (1px)', borderWidth: '1px', borderStyle: 'dashed' },
  { key: 'dashed-thick', label: 'Nét đứt đậm (2px)', borderWidth: '2px', borderStyle: 'dashed' },
]

export function resolveBorderPreset(
  preset: string,
  color: string | null,
): { borderWidth: string; borderStyle: string; borderColor: string } | null {
  const found = BORDER_PRESETS.find((item) => item.key === preset)
  if (!found) {
    return null
  }
  const visibleColor = color && color !== 'transparent' ? color : '#d9d9d9'
  return {
    borderWidth: found.borderWidth,
    borderStyle: found.borderStyle,
    borderColor: found.key === 'none' ? 'transparent' : visibleColor,
  }
}

export function detectBorderPreset(
  borderWidth: string | null | undefined,
  borderStyle: string | null | undefined,
): BorderPresetKey | null {
  if (!borderWidth && !borderStyle) {
    return null
  }
  const normalizedWidth = (borderWidth || '').trim().toLowerCase()
  const normalizedStyle = (borderStyle || '').trim().toLowerCase()
  if (normalizedStyle === 'none' || normalizedWidth === '0px' || normalizedWidth === '0') {
    return 'none'
  }
  const found = BORDER_PRESETS.find(
    (item) => item.borderWidth === normalizedWidth && item.borderStyle === normalizedStyle,
  )
  return found?.key ?? null
}

/**
 * Shared helper for Tiptap attributes backed by a single inline CSS property. `normalize` turns a
 * value read from HTML (pasted from Word, Excel, a web page) into one the API keeps, or null.
 */
function cssStyleAttribute(
  attrName: string,
  styleProp: keyof CSSStyleDeclaration,
  cssName: string,
  normalize: (value: string) => string | null = (value) => value,
) {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const value = element.style[styleProp] as string
      return value ? normalize(value) : null
    },
    renderHTML: (attributes: Record<string, any>) =>
      attributes[attrName] ? { style: `${cssName}: ${attributes[attrName]}` } : {},
  }
}

/**
 * Custom TextStyle Mark hỗ trợ inline styles:
 * - font-family
 * - font-size
 * - color
 * - background-color
 *
 * Render vào duy nhất một thẻ <span style="...">
 */
/** Fonts of the website, kept though the font list does not offer them; and a family on its own. */
const KEPT_FONTS = ['manrope', 'google sans flex', 'serif', 'sans-serif', 'monospace']

/** A font of the editor's list as the list writes it; null for a font the API would drop on save. */
function parseFontFamily(value: string): string | null {
  const first = value
    .split(',')[0]!
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .toLowerCase()
  const listed = FONT_FAMILIES.find((font) => font.value && font.label.toLowerCase() === first)
  if (listed) {
    return listed.value
  }
  return KEPT_FONTS.includes(first) ? value.replace(/['"]/g, '"') : null
}

/** Reads each text style from HTML as the API keeps it: px, hex or rgb(), a font of the list. */
const TEXT_STYLE_PARSERS = {
  fontFamily: (element: HTMLElement) => parseFontFamily(element.style.fontFamily ?? ''),
  fontSize: (element: HTMLElement) => cssLengthToPx(element.style.fontSize, 0),
  color: (element: HTMLElement) => normalizeCssColor(element.style.color),
  backgroundColor: (element: HTMLElement) => normalizeCssColor(element.style.backgroundColor),
  letterSpacing: (element: HTMLElement) => cssLengthToPx(element.style.letterSpacing),
}

export const TextStyle = Mark.create({
  name: 'textStyle',

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      fontFamily: {
        default: null,
        parseHTML: TEXT_STYLE_PARSERS.fontFamily,
        renderHTML: (attributes) => {
          if (!attributes.fontFamily) {
            return {}
          }
          return { style: `font-family: ${attributes.fontFamily}` }
        },
      },
      fontSize: {
        ...cssStyleAttribute('fontSize', 'fontSize', 'font-size'),
        parseHTML: TEXT_STYLE_PARSERS.fontSize,
      },
      color: {
        ...cssStyleAttribute('color', 'color', 'color'),
        parseHTML: TEXT_STYLE_PARSERS.color,
      },
      backgroundColor: {
        ...cssStyleAttribute('backgroundColor', 'backgroundColor', 'background-color'),
        parseHTML: TEXT_STYLE_PARSERS.backgroundColor,
      },
      letterSpacing: {
        ...cssStyleAttribute('letterSpacing', 'letterSpacing', 'letter-spacing'),
        parseHTML: TEXT_STYLE_PARSERS.letterSpacing,
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => {
          const el = element as HTMLElement
          // A span with nothing the editor keeps (a font of Word, `color: windowtext`) is no style.
          return Object.values(TEXT_STYLE_PARSERS).some((parse) => parse(el)) ? {} : false
        },
      },
      {
        tag: 'mark',
        getAttrs: () => ({ backgroundColor: '#fff59d' }),
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
})

/**
 * Subscript Mark (<sub>)
 */
export const Subscript = Mark.create({
  name: 'subscript',

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  parseHTML() {
    return [{ tag: 'sub' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['sub', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
})

/**
 * Superscript Mark (<sup>)
 */
export const Superscript = Mark.create({
  name: 'superscript',

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  parseHTML() {
    return [{ tag: 'sup' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
})

// ─── FigureImage Node (<figure><img/><figcaption>) ──────────────────────────────
export interface FigureImageAttrs {
  src: string
  alt: string | null
  title: string | null
  caption: string | null
  width: number | null
  height: number | null
  /** The height was chosen apart from the width: the image is cropped to it, not stretched. */
  fixedHeight: boolean
  alignment: ImageAlign
  /** Rounded corners and border, in px; null for none. */
  borderRadius: number | null
  borderWidth: number | null
  borderColor: string | null
  /** Space around the image, in px; null for the usual one. */
  hspace: number | null
  vspace: number | null
  /** Where a click on the image goes; null for nowhere. */
  href: string | null
  /** Opens that page in a new tab. */
  newTab: boolean
}

/** Largest values (px) of an image's corners, border and space above and below. */
export const IMAGE_MAX_RADIUS = 500
export const IMAGE_MAX_BORDER = 20
export const IMAGE_MAX_VSPACE = 200
export const IMAGE_BORDER_DEFAULT_COLOR = '#d9d9d9'

/** Place of an image: on its own line, or at one side with the text that follows beside it. */
export type ImageAlign = 'left' | 'center' | 'right' | 'wrap-left' | 'wrap-right'

/** Smallest size (px) of an image. */
export const IMAGE_MIN_WIDTH = 60
export const IMAGE_MIN_HEIGHT = 40

/** Widest part of the text column an image with text beside it takes (same limit on the website). */
export const IMAGE_WRAP_MAX_SHARE = 0.6

/** Whether the text runs beside an image placed this way. */
export function isWrapAlign(align: unknown): align is 'wrap-left' | 'wrap-right' {
  return align === 'wrap-left' || align === 'wrap-right'
}

/** Widest (px) an image placed this way can be in a space `parentPx` wide; no limit if unknown. */
export function imageMaxWidth(parentPx: number, align: unknown): number {
  if (!(parentPx > 0)) {
    return Infinity
  }
  return Math.floor(isWrapAlign(align) ? parentPx * IMAGE_WRAP_MAX_SHARE : parentPx)
}

/** Widest (px) space at the side of an image: beside text there must be room left for the text. */
export function imageMaxHspace(align: unknown): number {
  return isWrapAlign(align) ? 100 : 300
}

/** Scales a size down to `maxWidth`, keeping its proportions. */
export function fitImageSize(width: number, height: number, maxWidth: number) {
  const scale = width > maxWidth ? maxWidth / width : 1
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** `rgb(...)` as browsers report a color, or a hex one, as #rrggbb; null for anything else. */
export function colorToHex(color: string | null | undefined): string | null {
  if (/^#[0-9a-f]{6}$/i.test(color ?? '')) {
    return color!.toLowerCase()
  }
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color ?? '')
  return rgb
    ? `#${rgb
        .slice(1, 4)
        .map((part) => Number(part).toString(16).padStart(2, '0'))
        .join('')}`
    : null
}

type ImageFrame = Pick<FigureImageAttrs, 'borderRadius' | 'borderWidth' | 'borderColor'>

/** Inline CSS of an image's corners and border ('' for a plain image). */
export function imageFrameStyle(attrs: Partial<ImageFrame>): string {
  const rules: string[] = []
  if (attrs.borderRadius) {
    rules.push(`border-radius: ${attrs.borderRadius}px`)
  }
  if (attrs.borderWidth) {
    rules.push(
      `border: ${attrs.borderWidth}px solid ${attrs.borderColor || IMAGE_BORDER_DEFAULT_COLOR}`,
    )
  }
  return rules.join('; ')
}

function parseImageFrame(img: HTMLElement): ImageFrame {
  const px = (value: string) => Math.round(Number(/^(\d+(?:\.\d+)?)px$/.exec(value)?.[1])) || null
  const { style } = img
  const borderWidth = style.borderTopStyle === 'solid' ? px(style.borderTopWidth) : null
  return {
    borderRadius: px(style.borderTopLeftRadius || style.borderRadius),
    borderWidth,
    borderColor: borderWidth ? colorToHex(style.borderTopColor) : null,
  }
}

type ImageSpace = Pick<FigureImageAttrs, 'hspace' | 'vspace'>

/**
 * The space around an image is kept as CSS variables on its figure: the pages showing it decide which
 * margins they go to, as on a phone the image is laid out differently.
 */
function imageSpaceStyle({ hspace, vspace }: Partial<ImageSpace>): string {
  const rules: string[] = []
  if (typeof hspace === 'number') {
    rules.push(`--image-hspace: ${hspace}px`)
  }
  if (typeof vspace === 'number') {
    rules.push(`--image-vspace: ${vspace}px`)
  }
  return rules.join('; ')
}

function imageSpaceAttribute(name: keyof ImageSpace) {
  return {
    default: null,
    parseHTML: (el: HTMLElement) => {
      const px = /^(\d{1,3})px$/.exec(el.style.getPropertyValue(`--image-${name}`).trim())?.[1]
      return px ? Number(px) : null
    },
    renderHTML: () => ({}),
  }
}

/** The link around an image, inside or outside its figure. */
function parseImageLink(el: HTMLElement): Pick<FigureImageAttrs, 'href' | 'newTab'> {
  const link = (el.matches('img') ? el : el.querySelector('img'))?.closest('a')
  const href = link?.getAttribute('href')?.trim() ?? ''
  return isValidLinkUrl(href) || /^\/(?!\/)/.test(href)
    ? { href, newTab: link?.getAttribute('target') === '_blank' }
    : { href: null, newTab: false }
}

function parseImageAlign(el: HTMLElement): ImageAlign {
  const align = el.getAttribute('data-align')
  if (isWrapAlign(align)) {
    return align
  }
  return (el.style?.textAlign || align || 'left') as ImageAlign
}

/** Size (px) of an image in HTML: `auto` or a percentage in the style leaves it to the attribute. */
function parseImageSize(img: HTMLElement, side: 'width' | 'height'): number | null {
  const styled = /^(\d+(?:\.\d+)?)px$/.exec(img.style?.[side] ?? '')?.[1]
  const size = Math.round(
    Number(styled ?? /^\d+(?:\.\d+)?(?=(?:px)?$)/.exec(img.getAttribute(side) ?? '')?.[0]),
  )
  return size > 0 ? size : null
}

function imageFrameAttribute(name: keyof ImageFrame) {
  return (el: HTMLElement) => {
    const img = el.tagName?.toLowerCase() === 'img' ? el : el.querySelector('img')
    return img ? parseImageFrame(img)[name] : null
  }
}

/** Both sizes in px in the style: the editor writes `height: auto` for a height that follows. */
function hasFixedHeight(img: HTMLElement) {
  return /px$/.test(img.style?.width ?? '') && /px$/.test(img.style?.height ?? '')
}

export const FigureImage = Node.create({
  name: 'figureImage',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      caption: { default: null },
      width: {
        default: null,
        parseHTML: (el) => {
          const img =
            el.tagName?.toLowerCase() === 'img' ? (el as HTMLElement) : el.querySelector('img')
          if (!img) {
            return null
          }
          return parseImageSize(img as HTMLElement, 'width')
        },
      },
      height: {
        default: null,
        parseHTML: (el) => {
          const img =
            el.tagName?.toLowerCase() === 'img' ? (el as HTMLElement) : el.querySelector('img')
          if (!img) {
            return null
          }
          return parseImageSize(img as HTMLElement, 'height')
        },
      },
      fixedHeight: {
        default: false,
        parseHTML: (el) => {
          const img = el.tagName?.toLowerCase() === 'img' ? el : el.querySelector('img')
          return img ? hasFixedHeight(img as HTMLElement) : false
        },
        renderHTML: () => ({}),
      },
      borderRadius: { default: null, parseHTML: imageFrameAttribute('borderRadius') },
      borderWidth: { default: null, parseHTML: imageFrameAttribute('borderWidth') },
      borderColor: { default: null, parseHTML: imageFrameAttribute('borderColor') },
      hspace: imageSpaceAttribute('hspace'),
      vspace: imageSpaceAttribute('vspace'),
      href: {
        default: null,
        parseHTML: (el) => parseImageLink(el).href,
        renderHTML: () => ({}),
      },
      newTab: {
        default: false,
        parseHTML: (el) => parseImageLink(el).newTab,
        renderHTML: () => ({}),
      },
      alignment: {
        default: 'left',
        parseHTML: (el) => parseImageAlign(el as HTMLElement),
        renderHTML: () => ({}),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'figure',
        getAttrs: (el) => {
          const fig = el as HTMLElement
          const img = fig.querySelector('img')
          if (!img) {
            return false
          }
          const figcaption = fig.querySelector('figcaption')
          return {
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt'),
            title: img.getAttribute('title'),
            caption: figcaption?.textContent?.trim() || null,
            width: parseImageSize(img, 'width'),
            height: parseImageSize(img, 'height'),
            fixedHeight: hasFixedHeight(img),
            alignment: parseImageAlign(fig),
          }
        },
      },
      {
        tag: 'img[src]',
        getAttrs: (el) => {
          const img = el as HTMLImageElement
          return {
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt'),
            title: img.getAttribute('title'),
            caption: null,
            width: parseImageSize(img, 'width'),
            height: parseImageSize(img, 'height'),
            fixedHeight: hasFixedHeight(img),
            alignment: parseImageAlign(img),
          }
        },
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    const width = node?.attrs?.width ?? HTMLAttributes?.width
    const height = node?.attrs?.height ?? HTMLAttributes?.height
    const alignment = node?.attrs?.alignment ?? HTMLAttributes?.alignment ?? 'left'
    const caption = node?.attrs?.caption ?? HTMLAttributes?.caption
    const src = node?.attrs?.src ?? HTMLAttributes?.src
    const alt = node?.attrs?.alt ?? HTMLAttributes?.alt
    const title = node?.attrs?.title ?? HTMLAttributes?.title

    const space = imageSpaceStyle(node?.attrs ?? {})
    const figAttrs: Record<string, string> = {
      'data-align': alignment,
      // Text beside the image comes from data-align: mails and other readers get a plain left/right.
      style: `text-align: ${String(alignment).replace('wrap-', '')}${space ? `; ${space}` : ''}`,
    }

    const imgStyleList: string[] = []
    if (width) {
      imgStyleList.push(`width: ${width}px`)
      imgStyleList.push('max-width: 100%')
      imgStyleList.push(node?.attrs?.fixedHeight && height ? `height: ${height}px` : 'height: auto')
    } else if (height) {
      imgStyleList.push(`height: ${height}px`)
    }
    const frame = imageFrameStyle(node?.attrs ?? {})
    if (frame) {
      imgStyleList.push(frame)
    }

    const imgAttrs: Record<string, string> = {
      src: src || '',
      ...(alt ? { alt } : {}),
      ...(title ? { title } : {}),
      ...(width ? { width: String(width) } : {}),
      ...(height ? { height: String(height) } : {}),
      ...(imgStyleList.length ? { style: imgStyleList.join('; ') } : {}),
    }

    const { href, newTab } = node.attrs
    const linkAttrs = { href, ...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}) }
    const image: DOMOutputSpec = href ? ['a', linkAttrs, ['img', imgAttrs]] : ['img', imgAttrs]
    if (caption) {
      return ['figure', figAttrs, image, ['figcaption', {}, caption]]
    }
    return ['figure', figAttrs, image]
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      const imgEl = document.createElement('img')
      imgEl.draggable = false

      const syncImg = (n: typeof node) => {
        if (n.attrs.src) {
          imgEl.src = n.attrs.src
        } else {
          imgEl.removeAttribute('src')
        }
        if (n.attrs.alt) {
          imgEl.alt = n.attrs.alt
        } else {
          imgEl.removeAttribute('alt')
        }
        if (n.attrs.title) {
          imgEl.title = n.attrs.title
        } else {
          imgEl.removeAttribute('title')
        }
        imgEl.style.width = n.attrs.width ? `${n.attrs.width}px` : ''
        // The height follows the width unless it was chosen on its own, so an image wider than its
        // place shrinks in proportion.
        if (n.attrs.width && !n.attrs.fixedHeight) {
          imgEl.style.height = 'auto'
        } else {
          imgEl.style.height = n.attrs.height ? `${n.attrs.height}px` : ''
        }
        imgEl.style.borderRadius = n.attrs.borderRadius ? `${n.attrs.borderRadius}px` : ''
        imgEl.style.border = n.attrs.borderWidth
          ? `${n.attrs.borderWidth}px solid ${n.attrs.borderColor || IMAGE_BORDER_DEFAULT_COLOR}`
          : ''
      }
      syncImg(node)

      imgEl.addEventListener('click', (e) => {
        e.stopPropagation()
        const pos = getPos()
        if (pos !== undefined) {
          editor.commands.setNodeSelection(pos)
        }
      })

      const captionEl = document.createElement('figcaption')
      captionEl.className = 'rte-figcaption'
      captionEl.textContent = node.attrs.caption || ''
      captionEl.style.display = node.attrs.caption ? '' : 'none'

      const wrapper = document.createElement('div')
      wrapper.dataset.align = node.attrs.alignment || 'left'
      wrapper.style.cssText = imageSpaceStyle(node.attrs)
      wrapper.className = 'rte-figure-wrap'
      const inner = document.createElement('div')
      inner.className = 'rte-figure-inner'
      inner.append(imgEl, captionEl)
      wrapper.appendChild(inner)

      return {
        dom: wrapper,
        update(updatedNode) {
          if (updatedNode.type.name !== 'figureImage') {
            return false
          }
          syncImg(updatedNode)
          wrapper.dataset.align = updatedNode.attrs.alignment || 'left'
          wrapper.style.cssText = imageSpaceStyle(updatedNode.attrs)
          captionEl.textContent = updatedNode.attrs.caption || ''
          captionEl.style.display = updatedNode.attrs.caption ? '' : 'none'
          return true
        },
      }
    }
  },
})

/**
 * Saves the details of the image at `pos` (`src` tells it apart if the text moved). An image placed
 * with text beside it is followed by a paragraph, and the cursor goes there to write that text.
 */
export function updateImage(
  editor: Editor,
  pos: number,
  src: string,
  attrs: Partial<FigureImageAttrs>,
): boolean {
  const { doc } = editor.state
  const isImage = (node: PMNode | null) =>
    node?.type.name === 'figureImage' && (node.attrs.src || '') === src
  let target = pos >= 0 && pos < doc.content.size && isImage(doc.nodeAt(pos)) ? pos : -1
  doc.descendants((node, nodePos) => {
    if (target < 0 && isImage(node)) {
      target = nodePos
    }
    return target < 0
  })
  const image = target < 0 ? null : doc.nodeAt(target)
  if (!image) {
    return false
  }
  const startsWrap = isWrapAlign(attrs.alignment) && !isWrapAlign(image.attrs.alignment)
  const chain = editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setNodeMarkup(target, undefined, { ...image.attrs, ...attrs })
      return true
    })
  if (!startsWrap) {
    return chain.setNodeSelection(target).run()
  }
  const after = target + image.nodeSize
  if (!doc.resolve(after).nodeAfter?.isTextblock) {
    chain.insertContentAt(after, { type: 'paragraph' })
  }
  return chain.setTextSelection(after + 1).run()
}

/** An anchor names one place: a block split or pasted from an anchored one does not keep its id. */
const uniqueAnchorIds = new Plugin({
  key: new PluginKey('uniqueAnchorIds'),
  appendTransaction(transactions, _oldState, newState) {
    if (!transactions.some((tr) => tr.docChanged)) {
      return null
    }
    const seen = new Set<string>()
    const tr = newState.tr
    newState.doc.descendants((node, pos) => {
      const id = node.attrs.id
      if (!id) {
        return
      }
      if (seen.has(id)) {
        tr.setNodeAttribute(pos, 'id', null)
      }
      seen.add(id)
    })
    return tr.docChanged ? tr : null
  },
})

/**
 * Shade of a paragraph or heading. White and see-through ones, which pasted text often carries, are
 * the same as no shade.
 */
function textBlockShade(color: string | null): string | null {
  const hex = color?.startsWith('rgba') ? null : colorToHex(normalizeCssColor(color))
  return hex === '#ffffff' ? null : hex
}

/**
 * Global block attributes for paragraphs and headings:
 * - lineHeight
 * - indent (margin-left step of 24px)
 * - dir (ltr | rtl)
 * - id (anchor target)
 */
export const BlockAttributes = Extension.create({
  name: 'blockAttributes',

  addGlobalAttributes() {
    return [
      {
        // Nội dung soạn bằng TinyMCE căn lề ngay trên <ul>/<ol>/<li>. Giữ lại khi mở và lưu lại; nút
        // căn lề chỉ tác động lên đoạn văn (TextAlign) và luôn thắng giá trị kế thừa này.
        types: ['bulletList', 'orderedList', 'listItem'],
        attributes: {
          listAlign: {
            default: null,
            parseHTML: (element) =>
              /^(left|right|center|justify)$/.test(element.style.textAlign)
                ? element.style.textAlign
                : null,
            renderHTML: (attributes) =>
              attributes.listAlign ? { style: `text-align: ${attributes.listAlign}` } : {},
          },
        },
      },
      {
        types: ['paragraph', 'heading'],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => cssLengthToPx(element.style.lineHeight),
            renderHTML: (attributes) =>
              attributes.lineHeight ? { style: `line-height: ${attributes.lineHeight}` } : {},
          },
          indent: {
            default: 0,
            parseHTML: (element) => {
              const raw = element.style.marginLeft || element.style.paddingLeft || ''
              const px = parseInt(cssLengthToPx(raw) ?? '', 10)
              return Number.isFinite(px) && px > 0 ? Math.min(8, Math.round(px / 24)) : 0
            },
            renderHTML: (attributes) => {
              const level = Number(attributes.indent) || 0
              return level > 0 ? { style: `margin-left: ${level * 24}px` } : {}
            },
          },
          dir: {
            default: null,
            parseHTML: (element) => {
              const dir = element.getAttribute('dir')
              return dir === 'rtl' || dir === 'ltr' ? dir : null
            },
            renderHTML: (attributes) => (attributes.dir ? { dir: attributes.dir } : {}),
          },
          id: {
            default: null,
            parseHTML: (element) => element.getAttribute('id') || null,
            renderHTML: (attributes) => (attributes.id ? { id: attributes.id } : {}),
          },
          backgroundColor: {
            default: null,
            parseHTML: (element) => textBlockShade(element.style.backgroundColor),
            renderHTML: (attributes) =>
              attributes.backgroundColor
                ? { style: `background-color: ${attributes.backgroundColor}` }
                : {},
          },
        },
      },
    ]
  },

  addProseMirrorPlugins() {
    return [uniqueAnchorIds]
  },
})

export type TextStylePresetKey =
  | 'italicTitle'
  | 'subtitle'
  | 'specialContainer'
  | 'marker'
  | 'big'
  | 'small'
  | 'typewriter'
  | 'computerCode'
  | 'keyboardPhrase'
  | 'sampleText'
  | 'variable'
  | 'deletedText'
  | 'insertedText'
  | 'citedWork'
  | 'inlineQuotation'
  | 'langRtl'
  | 'langLtr'

export interface TextStylePreset {
  key: TextStylePresetKey
  label: string
  group: 'block' | 'inline'
  previewStyle?: string
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    key: 'italicTitle',
    label: 'Italic Title',
    group: 'block',
    previewStyle: 'font-style: italic; font-size: 16px',
  },
  {
    key: 'subtitle',
    label: 'Subtitle',
    group: 'block',
    previewStyle: 'font-style: italic; color: #8c8c8c; font-size: 14px',
  },
  {
    key: 'specialContainer',
    label: 'Special Container',
    group: 'block',
    previewStyle:
      'background: #eee; border: 1px solid #ccc; padding: 2px 8px; display: inline-block; width: 100%',
  },
  {
    key: 'marker',
    label: 'Marker',
    group: 'inline',
    previewStyle: 'background: #ffff00; padding: 0 2px',
  },
  { key: 'big', label: 'Big', group: 'inline', previewStyle: 'font-size: 17px' },
  { key: 'small', label: 'Small', group: 'inline', previewStyle: 'font-size: 11px' },
  {
    key: 'typewriter',
    label: 'Typewriter',
    group: 'inline',
    previewStyle: 'font-family: "Courier New", monospace',
  },
  {
    key: 'computerCode',
    label: 'Computer Code',
    group: 'inline',
    previewStyle: 'font-family: monospace',
  },
  {
    key: 'keyboardPhrase',
    label: 'Keyboard Phrase',
    group: 'inline',
    previewStyle: 'font-family: monospace',
  },
  {
    key: 'sampleText',
    label: 'Sample Text',
    group: 'inline',
    previewStyle: 'font-family: monospace',
  },
  { key: 'variable', label: 'Variable', group: 'inline', previewStyle: 'font-style: italic' },
  {
    key: 'deletedText',
    label: 'Deleted Text',
    group: 'inline',
    previewStyle: 'text-decoration: line-through',
  },
  {
    key: 'insertedText',
    label: 'Inserted Text',
    group: 'inline',
    previewStyle: 'text-decoration: underline',
  },
  { key: 'citedWork', label: 'Cited Work', group: 'inline', previewStyle: 'font-style: italic' },
  { key: 'inlineQuotation', label: '“Inline Quotation”', group: 'inline' },
  { key: 'langRtl', label: 'Language: RTL', group: 'inline' },
  { key: 'langLtr', label: 'Language: LTR', group: 'inline' },
]

/** Puts the selected blocks, as they are, in a Special Container; false when there is nothing to wrap. */
function wrapInSpecialContainer(editor: Editor): boolean {
  const { state } = editor
  const { $from, $to, empty } = state.selection
  if (empty) {
    return false
  }
  const type = state.schema.nodes.specialContainer!
  // The innermost blocks that may sit in a container: a selection inside a list wraps the list.
  const range = $from.blockRange($to, (node) => Boolean(node.type.contentMatch.matchType(type)))
  const wrapping = range && findWrapping(range, type)
  if (!range || !wrapping) {
    return false
  }
  editor.view.dispatch(state.tr.wrap(range, wrapping).scrollIntoView())
  editor.commands.focus()
  return true
}

/** Puts quotation marks around the selected text, which keeps its formatting. */
function quoteSelection(editor: Editor) {
  const { state } = editor
  const { from, to, empty } = state.selection
  if (empty) {
    editor.chain().focus().insertContent('“”').run()
    return
  }
  let start: number | null = null
  let end = from
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText) {
      start ??= Math.max(from, pos)
      end = Math.min(to, pos + node.nodeSize)
    }
  })
  if (start === null) {
    return
  }
  editor.view.dispatch(state.tr.insertText('”', end).insertText('“', start))
  editor.commands.focus()
}

export function applyTextStylePreset(editor: Editor | undefined, key: TextStylePresetKey) {
  if (!editor) {
    return
  }
  switch (key) {
    case 'italicTitle':
      editor.chain().focus().setHeading({ level: 2 }).setItalic().run()
      break
    case 'subtitle':
      editor.chain().focus().setHeading({ level: 3 }).setItalic().run()
      setTextStyleAttr(editor, 'color', '#8c8c8c')
      break
    case 'specialContainer':
      if (!wrapInSpecialContainer(editor)) {
        editor
          .chain()
          .focus()
          .insertContent({ type: 'specialContainer', content: [{ type: 'paragraph' }] })
          .run()
      }
      break
    case 'marker':
      setTextStyleAttr(editor, 'backgroundColor', '#ffff00')
      break
    case 'big':
      setTextStyleAttr(editor, 'fontSize', '20px')
      break
    case 'small':
      setTextStyleAttr(editor, 'fontSize', '12px')
      break
    case 'typewriter':
      setTextStyleAttr(editor, 'fontFamily', '"Courier New", monospace')
      break
    case 'computerCode':
    case 'keyboardPhrase':
      editor.chain().focus().toggleCode().run()
      break
    case 'sampleText':
      setTextStyleAttr(editor, 'fontFamily', 'monospace')
      break
    case 'variable':
    case 'citedWork':
      editor.chain().focus().toggleItalic().run()
      break
    case 'deletedText':
      editor.chain().focus().toggleStrike().run()
      break
    case 'insertedText':
      editor.chain().focus().toggleUnderline().run()
      break
    case 'inlineQuotation':
      quoteSelection(editor)
      break
    case 'langRtl':
      setBlockAttr(editor, 'dir', 'rtl')
      break
    case 'langLtr':
      setBlockAttr(editor, 'dir', 'ltr')
      break
  }
}

export type BlockAlign = 'left' | 'center' | 'right'

/** Blocks that can be narrower than the text, and so be placed at its left, centre or right. */
const ALIGNABLE_BLOCKS = ['table', 'specialContainer']

/** Place of a block in the text column, saved as `data-align` (as for images); left is the default. */
function blockAlignAttribute(render: boolean) {
  return {
    default: 'left' as BlockAlign,
    parseHTML: (el: HTMLElement): BlockAlign => {
      const align = el.getAttribute('data-align')
      return align === 'center' || align === 'right' ? align : 'left'
    },
    renderHTML: (attrs: Record<string, any>) =>
      render ? blockAlignHtmlAttrs(attrs.blockAlign) : {},
  }
}

function blockAlignHtmlAttrs(align: unknown): Record<string, string> {
  return align === 'center' || align === 'right' ? { 'data-align': align } : {}
}

/** The innermost table or Special Container around the selection (or selected itself). */
function findAlignableBlock(editor: Editor) {
  const { selection } = editor.state
  if (selection instanceof NodeSelection && ALIGNABLE_BLOCKS.includes(selection.node.type.name)) {
    return { node: selection.node, pos: selection.from }
  }
  const { $from } = selection
  // The common ancestor: a selection running over several blocks is in none of them.
  for (let depth = $from.sharedDepth(selection.to); depth > 0; depth--) {
    const node = $from.node(depth)
    if (ALIGNABLE_BLOCKS.includes(node.type.name)) {
      return { node, pos: $from.before(depth) }
    }
  }
  return null
}

/** Place of the block the cursor is in, or null outside a table and a Special Container. */
export function getActiveBlockAlign(editor: Editor | undefined): BlockAlign | null {
  const block = editor && findAlignableBlock(editor)
  return block ? block.node.attrs.blockAlign || 'left' : null
}

const SHADED_BOXES = ['tableCell', 'tableHeader', 'specialContainer']

/**
 * The blocks a shade goes to: the innermost table cell or Special Container around the selection,
 * otherwise every selected paragraph, heading, cell and container.
 */
function findShadingTargets(editor: Editor): Array<{ node: PMNode; pos: number }> {
  const { doc, selection } = editor.state
  if (selection instanceof NodeSelection && SHADED_BOXES.includes(selection.node.type.name)) {
    return [{ node: selection.node, pos: selection.from }]
  }
  const targets: Array<{ node: PMNode; pos: number }> = []
  // Selected cells come as one range each.
  selection.ranges.forEach(({ $from, $to }) => {
    for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
      const node = $from.node(depth)
      if (SHADED_BOXES.includes(node.type.name)) {
        targets.push({ node, pos: $from.before(depth) })
        return
      }
    }
    doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (SHADED_BOXES.includes(node.type.name)) {
        targets.push({ node, pos })
        return false
      }
      // A selection that only reaches the start of a paragraph has none of its text.
      const untouched = $from.pos < $to.pos && $to.pos === pos + 1
      if ((node.type.name === 'paragraph' || node.type.name === 'heading') && !untouched) {
        targets.push({ node, pos })
      }
      return true
    })
  })
  return targets
}

/** Whether the selection has a block to shade, and the shade of the first one. */
export function getActiveShading(editor: Editor | undefined): {
  available: boolean
  color: string | null
} {
  const target = editor && findShadingTargets(editor)[0]
  return {
    available: Boolean(target),
    color: colorToHex(target?.node.attrs.backgroundColor),
  }
}

/** Shades the blocks at the selection; null takes the shade away. */
export function setShading(editor: Editor | undefined, color: string | null): boolean {
  const targets = editor ? findShadingTargets(editor) : []
  if (!editor || !targets.length) {
    return false
  }
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      targets.forEach(({ node, pos }) => {
        let value = color
        if (node.type.name === 'specialContainer') {
          // Without a color a container goes back to its default grey.
          value = color ?? '#ffffff'
        } else if (node.isTextblock) {
          value = textBlockShade(color)
        }
        tr.setNodeAttribute(pos, 'backgroundColor', value)
      })
      return true
    })
    .run()
}

/** Places the block the cursor is in; the text inside keeps its own alignment. */
export function setBlockAlign(editor: Editor | undefined, blockAlign: BlockAlign): boolean {
  const block = editor && findAlignableBlock(editor)
  if (!block) {
    return false
  }
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setNodeAttribute(block.pos, 'blockAlign', blockAlign)
      return true
    })
    .run()
}

/** Narrowest a Special Container can be dragged to, in percent of the space it sits in. */
export const SPECIAL_CONTAINER_MIN_WIDTH = 20

/**
 * Width of a Special Container dragged to `widthPx` in a space `parentPx` wide, as a whole
 * percentage (so it follows the reader's screen): never under the minimum, and null at full width,
 * the default.
 */
export function specialContainerWidth(widthPx: number, parentPx: number): string | null {
  if (!(parentPx > 0) || !Number.isFinite(widthPx)) {
    return null
  }
  const percent = Math.round((widthPx / parentPx) * 100)
  if (percent >= 100) {
    return null
  }
  return `${Math.max(SPECIAL_CONTAINER_MIN_WIDTH, percent)}%`
}

function specialContainerStyle(attrs: Record<string, any>) {
  const bg = attrs.backgroundColor || '#eeeeee'
  const border = attrs.borderColor || '#cccccc'
  const width = attrs.width ? ` width: ${attrs.width};` : ''
  return `background-color: ${bg}; border: 1px solid ${border}; padding: 5px 10px;${width}`
}

/** Width of the content box of an element: the space a block inside it can fill. */
export function contentBoxWidth(el: HTMLElement) {
  const style = getComputedStyle(el)
  return (
    el.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0)
  )
}

/**
 * Special Container block (<div data-special-container="true" style="background-color:#eee;border:1px solid #ccc;padding:5px 10px">).
 * Its free edge can be dragged to make it narrower (the left one when it sits at the right): the
 * width is kept as a percentage.
 */
export const SpecialContainer = Node.create({
  name: 'specialContainer',
  group: 'block',
  content: 'block+',

  addAttributes() {
    return {
      backgroundColor: {
        default: '#eeeeee',
        parseHTML: (el) =>
          (el as HTMLElement).style.backgroundColor ||
          (el as HTMLElement).style.background ||
          '#eeeeee',
        renderHTML: () => ({}),
      },
      borderColor: {
        default: '#cccccc',
        parseHTML: (el) => (el as HTMLElement).style.borderColor || '#cccccc',
        renderHTML: () => ({}),
      },
      width: {
        default: null,
        parseHTML: (el) => {
          const width = (el as HTMLElement).style.width
          return /^\d+(?:\.\d+)?%$/.test(width) ? width : null
        },
        renderHTML: () => ({}),
      },
      blockAlign: blockAlignAttribute(false),
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-special-container]' }]
  },

  renderHTML({ node }) {
    return [
      'div',
      {
        'data-special-container': 'true',
        ...blockAlignHtmlAttrs(node.attrs.blockAlign),
        style: specialContainerStyle(node.attrs),
      },
      0,
    ]
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      let current = node
      const dom = document.createElement('div')
      dom.setAttribute('data-special-container', 'true')
      dom.className = 'rte-special-container'
      const contentDOM = document.createElement('div')
      const handle = document.createElement('div')
      handle.className = 'rte-special-container__handle'
      handle.contentEditable = 'false'
      handle.title = 'Kéo để đổi độ rộng'
      dom.append(contentDOM, handle)

      const sync = () => {
        dom.style.cssText = specialContainerStyle(current.attrs)
        dom.dataset.align = current.attrs.blockAlign
      }
      sync()

      let stopDrag: (() => void) | null = null

      handle.addEventListener('pointerdown', (event) => {
        const parent = dom.parentElement
        if (!editor.isEditable || !parent || event.button !== 0) {
          return
        }
        event.preventDefault()
        const startX = event.clientX
        const startWidth = dom.getBoundingClientRect().width
        const parentWidth = contentBoxWidth(parent)
        let width = current.attrs.width as string | null
        // The dragged edge stays under the pointer: a centred block grows on both sides, and one at
        // the right is dragged by its left edge.
        const align = current.attrs.blockAlign as BlockAlign
        const perPixel = align === 'center' ? 2 : align === 'right' ? -1 : 1
        dom.classList.add('is-resizing')

        const onMove = (e: PointerEvent) => {
          width = specialContainerWidth(startWidth + (e.clientX - startX) * perPixel, parentWidth)
          dom.style.width = width ?? ''
          dom.dataset.width = width ?? '100%'
        }
        const onUp = () => {
          stopDrag?.()
          const pos = typeof getPos === 'function' ? getPos() : undefined
          if (pos === undefined || width === current.attrs.width) {
            sync()
            return
          }
          editor.view.dispatch(
            editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, width }),
          )
        }
        stopDrag = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          dom.classList.remove('is-resizing')
          delete dom.dataset.width
          stopDrag = null
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      })

      return {
        dom,
        contentDOM,
        update(updated) {
          if (updated.type !== current.type) {
            return false
          }
          current = updated
          sync()
          return true
        },
        stopEvent: (event) => handle.contains(event.target as globalThis.Node),
        ignoreMutation: (mutation) =>
          mutation.type !== 'selection' && !contentDOM.contains(mutation.target),
        destroy: () => stopDrag?.(),
      }
    }
  },
})

/** Set on the transactions of the table dialogs, whose column widths are already consistent. */
export const TABLE_FORMAT_META = 'rteTableFormat'

/** Sum of a cell's `colwidth` (one entry per spanned column), or null unless every entry is set. */
function colwidthSum(colwidth: unknown): number | null {
  if (!Array.isArray(colwidth) || !colwidth.length) {
    return null
  }
  let sum = 0
  for (const width of colwidth) {
    if (typeof width !== 'number' || !(width > 0)) {
      return null
    }
    sum += width
  }
  return sum
}

/** Width of each column of a table (from its first row), null for a column without one. */
export function tableColumnWidths(table: PMNode): (number | null)[] {
  const widths: (number | null)[] = []
  const row = table.firstChild
  row?.forEach((cell) => {
    const span = Number(cell.attrs.colspan) || 1
    const colwidth = Array.isArray(cell.attrs.colwidth) ? cell.attrs.colwidth : []
    for (let i = 0; i < span; i++) {
      const width = colwidth[i]
      widths.push(typeof width === 'number' && width > 0 ? width : null)
    }
  })
  return widths
}

/**
 * Whether the first row of a parsed table gives every column a width: Tiptap then sizes the table
 * to their sum itself, and writes that sum as `style="width"`.
 */
function htmlTableColumnsFixed(table: HTMLElement) {
  const row = table.querySelector('tr')
  if (!row || !row.children.length) {
    return false
  }
  return Array.from(row.children).every((cell) =>
    (cell.getAttribute('colwidth') || '').split(',').every((width) => Number(width) > 0),
  )
}

/**
 * Width chosen for a table, read from saved HTML. A pixel width on a table whose columns all have a
 * width is not one: Tiptap writes it from the columns (and earlier versions kept it after a column
 * was dragged), and the editor always shows such a table as wide as its columns.
 */
export function parseTableWidth(table: HTMLElement): string | null {
  const width = table.style.width || table.getAttribute('width') || null
  if (width && !width.endsWith('%') && htmlTableColumnsFixed(table)) {
    return null
  }
  return width
}

/**
 * Width of a cell set in the table dialog, read from saved HTML: kept only while it matches the
 * column width (`colwidth`), which a dragged column changes alone.
 */
function parseCellWidth(cell: HTMLElement): string | null {
  const width = cssLengthToPx(cell.style.width)
  const colwidth = cell.getAttribute('colwidth')
  if (!width || !colwidth) {
    return width
  }
  const sum = colwidthSum(colwidth.split(',').map(Number))
  return sum !== null && width === `${sum}px` ? width : null
}

function collectTables(doc: PMNode) {
  const tables: { node: PMNode; pos: number }[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'table') {
      tables.push({ node, pos })
    }
    return !node.isTextblock
  })
  return tables
}

function columnWidthsChanged(before: (number | null)[], after: (number | null)[]) {
  return before.length === after.length && before.some((width, i) => width !== after[i])
}

/**
 * A column dragged in the editor changes only the `colwidth` of its cells. The width the table
 * dialog set on the table and on those cells would then win over it once saved, so the drag is
 * dropped from the saved HTML: they are cleared, and the table is as wide as its columns again.
 */
const tableColumnResizeSync = new Plugin({
  key: new PluginKey('tableColumnResizeSync'),
  appendTransaction(transactions, oldState, newState) {
    if (
      !transactions.some((tr) => tr.docChanged) ||
      // Undo and redo bring back the widths that went with those columns.
      transactions.some((tr) => tr.getMeta(TABLE_FORMAT_META) || tr.getMeta('history$'))
    ) {
      return null
    }
    const before = collectTables(oldState.doc)
    const after = collectTables(newState.doc)
    if (before.length !== after.length) {
      return null
    }
    let tr: Transaction | null = null
    after.forEach(({ node, pos }, index) => {
      const old = before[index]!.node
      if (old === node || !columnWidthsChanged(tableColumnWidths(old), tableColumnWidths(node))) {
        return
      }
      const next = tr ?? newState.tr
      tr = next
      if (node.attrs.tableWidth) {
        next.setNodeMarkup(pos, undefined, { ...node.attrs, tableWidth: null })
      }
      node.descendants((cell, offset) => {
        if (cell.type.name !== 'tableCell' && cell.type.name !== 'tableHeader') {
          return true
        }
        const sum = colwidthSum(cell.attrs.colwidth)
        if (cell.attrs.cellWidth && (sum === null || cell.attrs.cellWidth !== `${sum}px`)) {
          next.setNodeMarkup(pos + 1 + offset, undefined, { ...cell.attrs, cellWidth: null })
        }
        return false
      })
    })
    return tr
  },
})

export const TableStyleAttributes = Extension.create({
  name: 'tableStyleAttributes',

  addGlobalAttributes() {
    return [
      {
        types: ['table'],
        attributes: {
          tableWidth: {
            default: null,
            parseHTML: (el) => parseTableWidth(el as HTMLElement),
            renderHTML: (attrs) => {
              const styles: string[] = []
              if (attrs.tableWidth) {
                styles.push(`width: ${attrs.tableWidth}`)
              }
              return styles.length ? { style: styles.join('; ') } : {}
            },
          },
          borderless: {
            default: false,
            parseHTML: (el) =>
              el.getAttribute('data-borderless') === 'true' ||
              (el as HTMLElement).style.borderStyle === 'none' ||
              (el as HTMLElement).style.borderWidth === '0px',
            renderHTML: (attrs) => (attrs.borderless ? { 'data-borderless': 'true' } : {}),
          },
          blockAlign: blockAlignAttribute(true),
        },
      },
      {
        types: ['tableRow'],
        attributes: {
          rowHeight: cssStyleAttribute('rowHeight', 'height', 'height', cssLengthToPx),
        },
      },
      {
        types: ['tableCell', 'tableHeader'],
        attributes: {
          cellWidth: {
            ...cssStyleAttribute('cellWidth', 'width', 'width'),
            parseHTML: (el: HTMLElement) => parseCellWidth(el),
          },
          backgroundColor: cssStyleAttribute(
            'backgroundColor',
            'backgroundColor',
            'background-color',
            normalizeCssColor,
          ),
          borderWidth: cssStyleAttribute(
            'borderWidth',
            'borderWidth',
            'border-width',
            cssLengthsToPx,
          ),
          borderStyle: cssStyleAttribute('borderStyle', 'borderStyle', 'border-style', (value) =>
            /^(none|solid|dashed|dotted|double)$/.test(value) ? value : null,
          ),
          // `transparent` is the color of the "no border" preset.
          borderColor: cssStyleAttribute('borderColor', 'borderColor', 'border-color', (value) =>
            value === 'transparent' ? value : normalizeCssColor(value),
          ),
          padding: cssStyleAttribute('padding', 'padding', 'padding', cssLengthsToPx),
          verticalAlign: cssStyleAttribute('verticalAlign', 'verticalAlign', 'vertical-align'),
        },
      },
    ]
  },

  addProseMirrorPlugins() {
    return [tableColumnResizeSync]
  },
})

/**
 * Table node view of the editor. Tiptap's own view keeps only the column widths, so the table width
 * chosen in the dialog, the borderless flag and the table's place are shown as they will be saved.
 */
class StyledTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) {
    super(...args)
    this.syncTableAttributes()
  }

  override update(node: PMNode) {
    if (!super.update(node)) {
      return false
    }
    this.syncTableAttributes()
    return true
  }

  private syncTableAttributes() {
    const { tableWidth, borderless, blockAlign } = this.node.attrs
    this.table.dataset.align = blockAlign
    if (tableWidth) {
      this.table.style.width = tableWidth
    }
    if (borderless) {
      this.table.setAttribute('data-borderless', 'true')
    } else {
      this.table.removeAttribute('data-borderless')
    }
  }
}

/**
 * Page break block for printing (<div data-page-break="true" style="page-break-after: always">).
 */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,

  parseHTML() {
    return [{ tag: 'div[data-page-break]' }]
  },

  renderHTML() {
    return [
      'div',
      {
        'data-page-break': 'true',
        style: 'page-break-after: always',
        class: 'rte-page-break',
      },
    ]
  },
})

// ─── Factory khởi tạo toàn bộ Extensions cho Editor ─────────────────────────────

export function createEditorExtensions() {
  return [
    StarterKit.configure({
      heading: {
        levels: [1, 2, 3, 4, 5, 6],
      },
    }),
    Subscript,
    Superscript,
    TextStyle,
    BlockAttributes,
    SpecialContainer,
    TableStyleAttributes,
    PageBreak,
    FigureImage,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    // Render <div data-youtube-video><iframe src="https://www.youtube.com/embed/..."></div>;
    // the API sanitizer only keeps iframes from YouTube hosts.
    Youtube.configure({
      width: 640,
      height: 360,
      addPasteHandler: false,
    }),
    TableKit.configure({
      table: {
        View: StyledTableView,
        resizable: true,
        lastColumnResizable: true,
        cellMinWidth: 40,
      },
    }),
  ]
}

export type TableAction =
  | 'insertTable'
  | 'insertCustomTable'
  | 'tableProperties'
  | 'addRowBefore'
  | 'addRowAfter'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteRow'
  | 'deleteColumn'
  | 'toggleHeaderRow'
  | 'mergeCells'
  | 'splitCell'
  | 'deleteTable'

export const TABLE_ACTIONS: { key: TableAction; label: string; danger?: boolean }[] = [
  { key: 'insertTable', label: 'Chèn nhanh bảng 3 × 3' },
  { key: 'insertCustomTable', label: 'Chèn bảng tùy chỉnh...' },
  { key: 'tableProperties', label: 'Tùy chỉnh bảng / hàng / cột / ô...' },
  { key: 'addRowBefore', label: 'Thêm hàng phía trên' },
  { key: 'addRowAfter', label: 'Thêm hàng phía dưới' },
  { key: 'addColumnBefore', label: 'Thêm cột bên trái' },
  { key: 'addColumnAfter', label: 'Thêm cột bên phải' },
  { key: 'toggleHeaderRow', label: 'Bật / tắt hàng tiêu đề' },
  { key: 'mergeCells', label: 'Gộp ô' },
  { key: 'splitCell', label: 'Tách ô' },
  { key: 'deleteRow', label: 'Xóa hàng', danger: true },
  { key: 'deleteColumn', label: 'Xóa cột', danger: true },
  { key: 'deleteTable', label: 'Xóa bảng', danger: true },
]

/** Runs a table command; with dryRun it only reports whether the command applies here. */
export function runTableAction(
  editor: Editor | undefined,
  action: TableAction,
  dryRun = false,
): boolean {
  if (!editor) {
    return false
  }
  if (action === 'insertCustomTable') {
    return true
  }
  if (action === 'tableProperties') {
    return editor.isActive('table')
  }
  const chain = dryRun ? editor.can().chain() : editor.chain().focus()
  const command =
    action === 'insertTable'
      ? chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true })
      : chain[action]()
  return command.run()
}

export type TableFormatScope = 'cell' | 'row' | 'column' | 'table'

export interface CustomTableInsertOptions {
  rows: number
  cols: number
  withHeaderRow: boolean
  tableWidth: string | null
  borderWidth: string
  borderStyle: string
  borderColor: string
}

export interface TableFormatOptions {
  scope: TableFormatScope
  colWidthPx?: number | null
  rowHeightPx?: number | null
  tableWidth?: string | null
  borderWidth?: string | null
  borderStyle?: string | null
  borderColor?: string | null
  backgroundColor?: string | null
  padding?: string | null
  verticalAlign?: string | null
}

function findEnclosingTable(editor: Editor) {
  const { $from } = editor.state.selection
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d)
    if (node.type.name === 'table') {
      return { node, pos: $from.before(d), depth: d }
    }
  }
  return null
}

function findEnclosingCell(editor: Editor) {
  const { $from } = editor.state.selection
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d)
    if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
      return { node, pos: $from.before(d), depth: d }
    }
  }
  return null
}

export function getActiveTableContext(editor: Editor | undefined) {
  if (!editor || !editor.isActive('table')) {
    return null
  }
  const tableInfo = findEnclosingTable(editor)
  const cellInfo = findEnclosingCell(editor)
  if (!tableInfo || !cellInfo) {
    return null
  }
  const map = TableMap.get(tableInfo.node)
  const cellOffset = cellInfo.pos - tableInfo.pos - 1
  const rect = map.findCell(cellOffset)
  const rowNode = tableInfo.node.child(rect.top)
  const cellAttrs = cellInfo.node.attrs || {}
  const cellWidthStr = (cellAttrs.cellWidth as string | null) || null
  const colWidthPx = cellWidthStr
    ? parseInt(cellWidthStr, 10) || null
    : Array.isArray(cellAttrs.colwidth) && typeof cellAttrs.colwidth[0] === 'number'
      ? cellAttrs.colwidth[0]
      : null
  const rowHeightStr = (rowNode.attrs?.rowHeight as string | null) || null
  const rowHeightPx = rowHeightStr ? parseInt(rowHeightStr, 10) || null : null

  return {
    rows: map.height,
    cols: map.width,
    rowIndex: rect.top,
    colIndex: rect.left,
    tableWidth: (tableInfo.node.attrs?.tableWidth as string | null) ?? null,
    borderless: Boolean(tableInfo.node.attrs?.borderless),
    colWidthPx,
    rowHeightPx,
    borderWidth: (cellAttrs.borderWidth as string | null) ?? null,
    borderStyle: (cellAttrs.borderStyle as string | null) ?? null,
    borderColor: (cellAttrs.borderColor as string | null) ?? null,
    backgroundColor: (cellAttrs.backgroundColor as string | null) ?? null,
    padding: (cellAttrs.padding as string | null) ?? null,
    verticalAlign: (cellAttrs.verticalAlign as string | null) ?? null,
  }
}

export function applyTableFormat(editor: Editor | undefined, options: TableFormatOptions): boolean {
  if (!editor || !editor.isActive('table')) {
    return false
  }
  const tableInfo = findEnclosingTable(editor)
  const cellInfo = findEnclosingCell(editor)
  if (!tableInfo || !cellInfo) {
    return false
  }

  const map = TableMap.get(tableInfo.node)
  const tableStart = tableInfo.pos + 1
  const rect = map.findCell(cellInfo.pos - tableStart)
  const { tr } = editor.state

  // Chọn tập ô cần áp dụng theo phạm vi
  const targetCellOffsets = new Set<number>()
  if (options.scope === 'cell') {
    targetCellOffsets.add(cellInfo.pos - tableStart)
  } else if (options.scope === 'row') {
    for (let c = 0; c < map.width; c++) {
      targetCellOffsets.add(map.map[rect.top * map.width + c]!)
    }
  } else if (options.scope === 'column') {
    for (let r = 0; r < map.height; r++) {
      targetCellOffsets.add(map.map[r * map.width + rect.left]!)
    }
  } else {
    for (const offset of map.map) {
      targetCellOffsets.add(offset)
    }
  }

  const colWidthUpdatedOffsets = new Set<number>()
  if (options.colWidthPx !== undefined) {
    if (options.scope === 'table') {
      for (const offset of map.map) {
        colWidthUpdatedOffsets.add(offset)
      }
    } else {
      for (let r = 0; r < map.height; r++) {
        colWidthUpdatedOffsets.add(map.map[r * map.width + rect.left]!)
      }
    }
  }

  // Cập nhật thuộc tính của table (khi scope = table hoặc có chỉnh tableWidth)
  if (options.scope === 'table' || options.tableWidth !== undefined) {
    const nextBorderless =
      options.borderStyle === 'none' || options.borderWidth === '0px'
        ? true
        : options.borderStyle || options.borderWidth
          ? false
          : tableInfo.node.attrs.borderless
    tr.setNodeMarkup(tableInfo.pos, undefined, {
      ...tableInfo.node.attrs,
      ...(options.tableWidth !== undefined ? { tableWidth: options.tableWidth } : {}),
      ...(options.scope === 'table' ? { borderless: nextBorderless } : {}),
    })
  }

  // Cập nhật chiều cao hàng (tableRow)
  if (options.rowHeightPx !== undefined) {
    const rowHeightVal =
      options.rowHeightPx && options.rowHeightPx > 0 ? `${options.rowHeightPx}px` : null
    let rowPos = tableStart
    for (let r = 0; r < tableInfo.node.childCount; r++) {
      const rowNode = tableInfo.node.child(r)
      if (options.scope === 'table' || r === rect.top) {
        tr.setNodeMarkup(rowPos, undefined, {
          ...rowNode.attrs,
          rowHeight: rowHeightVal,
        })
      }
      rowPos += rowNode.nodeSize
    }
  }

  // Cập nhật các ô (border, background, padding, verticalAlign, colwidth)
  const allOffsets = new Set([...targetCellOffsets, ...colWidthUpdatedOffsets])
  for (const offset of allOffsets) {
    const cellPos = tableStart + offset
    const cellNode = tr.doc.nodeAt(cellPos)
    if (!cellNode) {
      continue
    }
    const nextAttrs: Record<string, any> = { ...cellNode.attrs }
    if (targetCellOffsets.has(offset)) {
      if (options.borderWidth !== undefined) {
        nextAttrs.borderWidth = options.borderWidth
      }
      if (options.borderStyle !== undefined) {
        nextAttrs.borderStyle = options.borderStyle
      }
      if (options.borderColor !== undefined) {
        nextAttrs.borderColor = options.borderColor
      }
      if (options.backgroundColor !== undefined) {
        nextAttrs.backgroundColor = options.backgroundColor
      }
      if (options.padding !== undefined) {
        nextAttrs.padding = options.padding
      }
      if (options.verticalAlign !== undefined) {
        nextAttrs.verticalAlign = options.verticalAlign
      }
    }
    if (colWidthUpdatedOffsets.has(offset) && options.colWidthPx !== undefined) {
      const span = Number(cellNode.attrs.colspan) || 1
      const widthValue =
        options.colWidthPx && options.colWidthPx > 0 ? `${options.colWidthPx}px` : null
      nextAttrs.cellWidth = widthValue
      nextAttrs.colwidth =
        options.colWidthPx && options.colWidthPx > 0
          ? Array.from({ length: span }, () => options.colWidthPx!)
          : null
    }
    tr.setNodeMarkup(cellPos, undefined, nextAttrs)
  }

  fitColumnsToTableWidth(tr, tableInfo.pos)
  tr.setMeta(TABLE_FORMAT_META, true)
  editor.view.dispatch(tr)
  editor.commands.focus()
  return true
}

/**
 * A pixel table width on a table whose columns all have a width cannot both hold: the editor shows
 * the table as wide as its columns. The columns are scaled to that width instead, keeping their
 * proportions, and the table width is dropped.
 */
function fitColumnsToTableWidth(tr: Transaction, tablePos: number) {
  const table = tr.doc.nodeAt(tablePos)
  const target = /^(\d+(?:\.\d+)?)px$/.exec(String(table?.attrs.tableWidth ?? ''))
  if (!table || !target) {
    return
  }
  const widths = tableColumnWidths(table)
  if (!widths.length || widths.some((width) => width === null)) {
    return
  }
  const total = (widths as number[]).reduce((sum, width) => sum + width, 0)
  const scale = Number(target[1]) / total
  table.descendants((cell, offset) => {
    if (cell.type.name !== 'tableCell' && cell.type.name !== 'tableHeader') {
      return true
    }
    if (Array.isArray(cell.attrs.colwidth)) {
      const colwidth = cell.attrs.colwidth.map((width: number) =>
        Math.max(1, Math.round(width * scale)),
      )
      const sum = colwidthSum(colwidth)
      tr.setNodeMarkup(tablePos + 1 + offset, undefined, {
        ...cell.attrs,
        colwidth,
        cellWidth: cell.attrs.cellWidth && sum !== null ? `${sum}px` : cell.attrs.cellWidth,
      })
    }
    return false
  })
  tr.setNodeMarkup(tablePos, undefined, { ...table.attrs, tableWidth: null })
}

export function insertConfiguredTable(
  editor: Editor | undefined,
  options: CustomTableInsertOptions,
): boolean {
  if (!editor) {
    return false
  }
  const rows = Math.max(1, Math.min(30, Math.round(options.rows)))
  const cols = Math.max(1, Math.min(15, Math.round(options.cols)))
  const inserted = editor
    .chain()
    .focus()
    .insertTable({ rows, cols, withHeaderRow: options.withHeaderRow })
    .run()
  if (!inserted) {
    return false
  }
  return applyTableFormat(editor, {
    scope: 'table',
    tableWidth: options.tableWidth,
    borderWidth: options.borderWidth,
    borderStyle: options.borderStyle,
    borderColor: options.borderColor,
  })
}

/** Inserts a YouTube video; returns false when the URL is not a YouTube link. */
export function insertYoutubeVideo(editor: Editor | undefined, url: string): boolean {
  if (!editor) {
    return false
  }
  return editor.chain().focus().setYoutubeVideo({ src: url.trim() }).run()
}

// ─── Helper Functions điều khiển Editor ─────────────────────────────────────────

export type TextStyleAttr =
  'fontFamily' | 'fontSize' | 'color' | 'backgroundColor' | 'letterSpacing'

export function setTextStyleAttr(
  editor: Editor | undefined,
  attr: TextStyleAttr,
  value: string | null,
) {
  if (!editor) {
    return
  }
  editor
    .chain()
    .focus()
    // Only this attribute: each piece of the selection keeps its own colour, size, font...
    .setMark('textStyle', { [attr]: value || null })
    .command(({ tr, state }) => {
      const type = state.schema.marks.textStyle!
      const isBlank = (mark: PMMark) =>
        mark.type === type && Object.values(mark.attrs).every((v) => !v)
      tr.selection.ranges.forEach(({ $from, $to }) => {
        tr.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
          const blank = node.isText && node.marks.find(isBlank)
          if (blank) {
            tr.removeMark(pos, pos + node.nodeSize, blank)
          }
        })
      })
      if (tr.storedMarks?.some(isBlank)) {
        tr.removeStoredMark(type)
      }
      return true
    })
    .run()
}

export function setHeading(editor: Editor | undefined, value: string) {
  if (!editor) {
    return
  }
  if (value === 'paragraph') {
    editor.chain().focus().setParagraph().run()
  } else {
    const level = parseInt(value.replace('h', '')) as 1 | 2 | 3 | 4 | 5 | 6
    editor.chain().focus().toggleHeading({ level }).run()
  }
}

export function getActiveHeading(editor: Editor | undefined): string {
  if (!editor) {
    return 'paragraph'
  }
  for (let level = 1; level <= 6; level++) {
    if (editor.isActive('heading', { level })) {
      return `h${level}`
    }
  }
  return 'paragraph'
}

export function getActiveTextStyle(editor: Editor | undefined) {
  if (!editor) {
    return { fontFamily: '', fontSize: '', color: '', backgroundColor: '', letterSpacing: '' }
  }
  const attrs = editor.getAttributes('textStyle') || {}
  return {
    fontFamily: attrs.fontFamily || '',
    fontSize: attrs.fontSize || '',
    color: attrs.color || '',
    backgroundColor: attrs.backgroundColor || '',
    letterSpacing: attrs.letterSpacing || '',
  }
}

export function getActiveBlockAttrs(editor: Editor | undefined): {
  lineHeight: string
  indent: number
  dir: 'ltr' | 'rtl'
  anchorId: string
} {
  if (!editor) {
    return { lineHeight: '', indent: 0, dir: 'ltr', anchorId: '' }
  }
  const nodeType = editor.isActive('heading') ? 'heading' : 'paragraph'
  const attrs = editor.getAttributes(nodeType) || {}
  return {
    lineHeight: attrs.lineHeight || '',
    indent: Number(attrs.indent) || 0,
    dir: attrs.dir === 'rtl' ? 'rtl' : 'ltr',
    anchorId: attrs.id || '',
  }
}

export function setBlockAttr(
  editor: Editor | undefined,
  attr: 'lineHeight' | 'dir' | 'id',
  value: string | null,
) {
  if (!editor) {
    return
  }
  let done = false
  updateTextBlocks(editor, () => {
    // An anchor names one place: only the first selected block takes it.
    if (attr === 'id' && done) {
      return null
    }
    done = true
    return { [attr]: value || null }
  })
}

/** Changes attributes of every selected paragraph and heading; null leaves a block as it is. */
function updateTextBlocks(
  editor: Editor,
  attrsOf: (node: PMNode) => Record<string, unknown> | null,
) {
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.selection.ranges.forEach(({ $from, $to }) => {
        tr.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
          if (node.type.name !== 'paragraph' && node.type.name !== 'heading') {
            return
          }
          const attrs = attrsOf(node)
          if (attrs) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs })
          }
        })
      })
      return true
    })
    .run()
}

export function adjustIndent(editor: Editor | undefined, delta: 1 | -1) {
  if (!editor) {
    return
  }
  if (editor.isActive('listItem')) {
    if (delta === 1) {
      editor.chain().focus().sinkListItem('listItem').run()
    } else {
      editor.chain().focus().liftListItem('listItem').run()
    }
    return
  }
  updateTextBlocks(editor, (node) => ({
    indent: Math.max(0, Math.min(8, (Number(node.attrs.indent) || 0) + delta)),
  }))
}

/** Replaces all plain-text occurrences inside text nodes while preserving HTML structure. */
export function replaceAllText(editor: Editor | undefined, findText: string, replaceText: string) {
  if (!editor || !findText) {
    return 0
  }
  let count = 0
  const { tr, doc } = editor.state
  const lowerQuery = findText.toLowerCase()
  const replacements: { from: number; to: number }[] = []

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) {
      return
    }
    const lowerText = node.text.toLowerCase()
    let idx = lowerText.indexOf(lowerQuery)
    while (idx !== -1) {
      replacements.push({ from: pos + idx, to: pos + idx + findText.length })
      idx = lowerText.indexOf(lowerQuery, idx + findText.length)
    }
  })

  for (let i = replacements.length - 1; i >= 0; i--) {
    const { from, to } = replacements[i]!
    tr.insertText(replaceText, from, to)
    count += 1
  }

  if (count > 0) {
    editor.view.dispatch(tr)
  }
  return count
}

export function toggleSubscript(editor: Editor | undefined) {
  if (!editor) {
    return
  }
  if (editor.isActive('superscript')) {
    editor.chain().focus().unsetMark('superscript').toggleMark('subscript').run()
  } else {
    editor.chain().focus().toggleMark('subscript').run()
  }
}

export function toggleSuperscript(editor: Editor | undefined) {
  if (!editor) {
    return
  }
  if (editor.isActive('subscript')) {
    editor.chain().focus().unsetMark('subscript').toggleMark('superscript').run()
  } else {
    editor.chain().focus().toggleMark('superscript').run()
  }
}

export function clearFormatting(editor: Editor | undefined) {
  editor?.chain().focus().clearNodes().unsetAllMarks().run()
}
