/** CSS values as the API keeps them: lengths in px, colors as hex or rgb(). */

const PX_PER_UNIT: Record<string, number> = {
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
}

/**
 * A length in a unit of print (pt, cm, in...), as Word and Excel write it, in px. Any other value
 * (px, em, %, `normal`) stays as it is; null for none.
 */
export function cssLengthToPx(value: string | null | undefined, digits = 2): string | null {
  const text = value?.trim()
  if (!text) {
    return null
  }
  const match = /^(-?\d*\.?\d+)(pt|pc|in|cm|mm)$/i.exec(text)
  if (!match) {
    return text
  }
  const factor = 10 ** digits
  const px = Number(match[1]!) * PX_PER_UNIT[match[2]!.toLowerCase()]!
  return `${Math.round(px * factor) / factor}px`
}

/** One to four lengths ("0cm 5.4pt"), each in px; null if one is not a length (`medium`). */
export function cssLengthsToPx(value: string | null | undefined): string | null {
  const lengths = (value?.trim() ?? '').split(/\s+/).map((length) => cssLengthToPx(length))
  const valid = lengths.every((length) => /^(0|\d*\.?\d+(px|rem|em|%))$/.test(length ?? ''))
  return valid ? lengths.join(' ') : null
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  lime: '#00ff00',
  blue: '#0000ff',
  yellow: '#ffff00',
  aqua: '#00ffff',
  cyan: '#00ffff',
  fuchsia: '#ff00ff',
  magenta: '#ff00ff',
  silver: '#c0c0c0',
  gray: '#808080',
  grey: '#808080',
  maroon: '#800000',
  olive: '#808000',
  green: '#008000',
  purple: '#800080',
  teal: '#008080',
  navy: '#000080',
  orange: '#ffa500',
}

const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/
const RGB_COLOR = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)$/

/**
 * A color as hex or rgb(); the names Word writes (`red`, `yellow`...) as hex. Null for any other
 * value (`windowtext`, `transparent`, `inherit`): the API would drop it on save.
 */
export function normalizeCssColor(value: string | null | undefined): string | null {
  const text = value?.trim().toLowerCase()
  if (!text) {
    return null
  }
  return HEX_COLOR.test(text) || RGB_COLOR.test(text) ? text : (NAMED_COLORS[text] ?? null)
}
