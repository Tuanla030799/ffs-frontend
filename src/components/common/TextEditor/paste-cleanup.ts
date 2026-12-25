import { cssLengthToPx } from './css-values'

/**
 * HTML copied from Word (or Outlook) holds what the editor cannot read as it is: lists written as
 * paragraphs with a typed bullet, tables with borders in pt, images that are files of the writer's
 * computer, and Word's own page styles. `cleanWordHtml` turns it into plain HTML.
 */

/** Whether pasted HTML was written by Word. */
export function isWordHtml(html: string): boolean {
  return /urn:schemas-microsoft-com:office:word|content="?Word\.Document|class="?Mso|mso-list:/i.test(
    html,
  )
}

export interface CleanWordResult {
  html: string
  /** Images left out: Word gives the path of a file on the writer's computer, not the image. */
  droppedImages: number
}

/** A list as Word numbers it: `mso-list: l0 level1 lfo1` on each of its paragraphs. */
const LIST_PARAGRAPH = /mso-list:\s*(l\d+)\s+level(\d+)/i
/** The bullet or number Word types at the start of such a paragraph. */
const LIST_MARKER = /mso-list:\s*ignore/i
const NUMBER_MARKER = /^[([]?(\d+|[a-z]|[ivxlcdm]+)[.)\]]/i
const VISIBLE_BORDER =
  /border(-(top|right|bottom|left))?\s*:(?![^;]*\bnone\b)[^;]*\b(solid|dashed|dotted|double)\b/i

/**
 * Rewrites the inline style of an element one declaration at a time, from its text: the browser
 * forgets the `mso-` properties. `edit` gives the declaration to keep, or null to drop it.
 */
function editStyle(
  element: Element,
  edit: (property: string, value: string) => [string, string] | null,
) {
  const style = element.getAttribute('style')
  if (style === null) {
    return
  }
  const kept = style.split(';').flatMap((declaration) => {
    const at = declaration.indexOf(':')
    if (at < 0) {
      return []
    }
    const property = declaration.slice(0, at).trim().toLowerCase()
    const value = declaration
      .slice(at + 1)
      .trim()
      .replace(/\s+/g, ' ')
    const next = edit(property, value)
    return next ? [`${next[0]}: ${next[1]}`] : []
  })
  if (kept.length) {
    element.setAttribute('style', kept.join('; '))
  } else {
    element.removeAttribute('style')
  }
}

/** Removes an element, then the elements around it that it leaves with nothing to show. */
function removeWithEmptyParents(element: Element, stopAt: Element) {
  let parent = element.parentElement
  element.remove()
  while (
    parent &&
    parent !== stopAt &&
    !parent.textContent?.trim() &&
    !parent.querySelector('img, br, hr, table')
  ) {
    const next = parent.parentElement
    parent.remove()
    parent = next
  }
}

/** Which levels of which lists are numbered, from the `@list l0:level1 {...}` rules of Word. */
function readListKinds(html: string) {
  const ordered = new Map<string, boolean>()
  for (const [, id, level, rules] of html.matchAll(/@list\s+(l\d+):level(\d+)\s*\{([^}]*)\}/gi)) {
    ordered.set(`${id}:${level}`, !/mso-level-number-format:\s*bullet/i.test(rules!))
  }
  return ordered
}

/** Takes the typed bullet or number out of a list paragraph and returns its text. */
function takeListMarker(paragraph: Element) {
  const markers = [...paragraph.querySelectorAll('[style]')].filter((element) =>
    LIST_MARKER.test(element.getAttribute('style') ?? ''),
  )
  const text = markers
    .map((marker) => marker.textContent ?? '')
    .join('')
    .replace(/\u00a0/g, ' ')
    .trim()
  markers.forEach((marker) => removeWithEmptyParents(marker, paragraph))
  return text
}

/** Paragraphs that follow one another as items of a Word list become real lists, nested by level. */
function convertLists(body: HTMLElement, ordered: Map<string, boolean>) {
  const doc = body.ownerDocument
  let open: { level: number; list: HTMLElement; item: HTMLElement | null }[] = []
  for (const paragraph of [...body.querySelectorAll('p')]) {
    const info = LIST_PARAGRAPH.exec(paragraph.getAttribute('style') ?? '')
    if (!info) {
      continue
    }
    // The paragraphs before it are in the list by now, which then is right before this one.
    if (open.length && paragraph.previousElementSibling !== open[0]!.list) {
      open = []
    }
    const level = Number(info[2])
    const marker = takeListMarker(paragraph)
    const tag = (ordered.get(`${info[1]}:${level}`) ?? NUMBER_MARKER.test(marker)) ? 'ol' : 'ul'
    while (open.length && open[open.length - 1]!.level > level) {
      open.pop()
    }
    let current = open[open.length - 1]
    if (current && current.level === level && current.list.tagName.toLowerCase() !== tag) {
      open.pop()
      current = open[open.length - 1]
    }
    if (!current || current.level < level) {
      const list = doc.createElement(tag)
      if (current?.item) {
        current.item.append(list)
      } else {
        paragraph.before(list)
        // A numbered list that goes on after other text keeps its number.
        const start = tag === 'ol' ? parseInt(marker.replace(/^[([]/, ''), 10) : NaN
        if (start > 1) {
          list.setAttribute('start', String(start))
        }
      }
      current = { level, list, item: null }
      open.push(current)
    }
    const item = doc.createElement('li')
    // The indent of the paragraph was that of the list.
    editStyle(paragraph, (property, value) =>
      property === 'text-align' ? [property, value] : null,
    )
    paragraph.removeAttribute('class')
    item.append(paragraph)
    current.list.append(item)
    current.item = item
  }
}

/** Width (px) Word gives a cell: its `width` attribute, or the width of its style. */
function cellWidthPx(cell: Element) {
  const attribute = cell.getAttribute('width') ?? ''
  if (/^\d+$/.test(attribute)) {
    return Number(attribute)
  }
  const width = /(?:^|;)\s*width:\s*([^;]+)/i.exec(cell.getAttribute('style') ?? '')?.[1]
  const px = /^(\d*\.?\d+)px$/.exec(cssLengthToPx(width) ?? '')?.[1]
  return px ? Math.round(Number(px)) : null
}

/**
 * A table takes the look of the website's tables: Word's borders (in pt, `windowtext`) and paddings
 * would be lost on save. It keeps its column widths, scaled down to `maxWidth`, its cell colors, and
 * having no borders at all.
 */
function cleanTables(body: HTMLElement, maxWidth: number | undefined) {
  for (const table of [...body.querySelectorAll('table')]) {
    const rows = [...table.querySelectorAll('tr')].filter((row) => row.closest('table') === table)
    const cells = rows.flatMap((row) => [...row.children])
    const styled = [table, ...cells]
    if (styled.some((element) => VISIBLE_BORDER.test(element.getAttribute('style') ?? ''))) {
      table.removeAttribute('data-borderless')
    } else {
      table.setAttribute('data-borderless', 'true')
    }

    const widths = cells.map(cellWidthPx)
    const sized = cells.length > 0 && widths.every((width) => width !== null && width > 0)
    const widest = Math.max(
      ...rows.map((row) =>
        [...row.children].reduce((sum, cell) => sum + (widths[cells.indexOf(cell)] ?? 0), 0),
      ),
    )
    const scale = sized && maxWidth && widest > maxWidth ? maxWidth / widest : 1
    cells.forEach((cell, index) => {
      const span = Number(cell.getAttribute('colspan')) || 1
      if (sized) {
        const column = Math.max(1, Math.round(((widths[index] ?? 0) * scale) / span))
        cell.setAttribute('colwidth', Array.from({ length: span }, () => column).join(','))
      }
      cell.removeAttribute('width')
    })
    if (sized) {
      table.removeAttribute('width')
    }
    table.removeAttribute('border')
    styled.forEach((element) =>
      editStyle(element, (property, value) =>
        /^(border|padding)/.test(property) || (sized && property === 'width')
          ? null
          : [property, value],
      ),
    )
  }
}

/** Turns HTML copied from Word into HTML the editor reads; `maxTableWidth` is in px. */
export function cleanWordHtml(html: string, maxTableWidth?: number): CleanWordResult {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const { body } = doc
  // Word's page styles (Calibri 11pt, line height 107%...) are not the website's.
  body.querySelectorAll('style, meta, link, title, script, xml').forEach((el) => el.remove())

  convertLists(body, readListKinds(html))

  // <o:p> ends each paragraph of Word; smart tags (<st1:...>) only wrap text.
  for (const element of [...body.querySelectorAll('*')]) {
    if (!element.tagName.includes(':')) {
      continue
    }
    if (element.textContent?.replace(/\u00a0/g, ' ').trim()) {
      element.replaceWith(...element.childNodes)
    } else {
      element.remove()
    }
  }

  let droppedImages = 0
  for (const image of [...body.querySelectorAll('img')]) {
    if (!/^https?:/i.test(image.getAttribute('src') ?? '')) {
      droppedImages += 1
      removeWithEmptyParents(image, body)
    }
  }

  for (const lineBreak of [...body.querySelectorAll('br[style*="page-break-before"]')]) {
    let holder: Element = lineBreak
    while (
      holder.parentElement &&
      holder.parentElement !== body &&
      !holder.parentElement.textContent?.trim()
    ) {
      holder = holder.parentElement
    }
    const pageBreak = doc.createElement('div')
    pageBreak.setAttribute('data-page-break', 'true')
    holder.replaceWith(pageBreak)
  }

  cleanTables(body, maxTableWidth)

  for (const element of [...body.querySelectorAll('[style]')]) {
    editStyle(element, (property, value) => {
      // Line heights of Word are not those of CSS: 150% there is tighter than the website's text.
      if (property.startsWith('mso-') || property === 'line-height') {
        return null
      }
      // The fill of a paragraph, a cell or marked text: `background` alone.
      return property === 'background' && !/url\(|\s/i.test(value)
        ? ['background-color', value]
        : [property, value]
    })
  }
  return { html: body.innerHTML, droppedImages }
}
