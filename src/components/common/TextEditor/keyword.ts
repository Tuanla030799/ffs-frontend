export interface KeywordMatch {
  /** Offset of the first character of the match in the original text. */
  start: number
  /** Offset just past the match in the original text. */
  end: number
}

/** A character with its combining marks: "ậ" typed as "a" + two accents is one cluster. */
const CLUSTER = /\p{M}+|\P{M}\p{M}*/gu

const fold = (text: string) => text.normalize('NFC').toLocaleLowerCase('vi')

/**
 * Where `term` occurs in `text`, ignoring case and whether the accents are precomposed (NFC, as
 * typed by most keyboards) or combining (NFD, as pasted from some documents). Offsets are in the
 * original text, so they can mark it as it is.
 */
export function findKeywordMatches(text: string, term: string): KeywordMatch[] {
  const needle = fold(term.trim())
  if (!needle || !text) {
    return []
  }
  // The folded text, and for each of its characters the cluster of `text` it comes from.
  let folded = ''
  const clusterStart: number[] = []
  const clusterEnd: number[] = []
  for (const { 0: cluster, index } of text.matchAll(CLUSTER)) {
    const piece = fold(cluster)
    folded += piece
    for (let i = 0; i < piece.length; i += 1) {
      clusterStart.push(index)
      clusterEnd.push(index + cluster.length)
    }
  }
  const matches: KeywordMatch[] = []
  for (let at = folded.indexOf(needle); at >= 0; at = folded.indexOf(needle, at + needle.length)) {
    matches.push({ start: clusterStart[at]!, end: clusterEnd[at + needle.length - 1]! })
  }
  return matches
}

/** Whether `term` occurs in `text`, with the same rules as {@link findKeywordMatches}. */
export function containsKeyword(text: string, term: string): boolean {
  const needle = fold(term.trim())
  return Boolean(needle) && fold(text).includes(needle)
}

/** `text` cut into runs that are, or are not, the keyword, to mark the matches. */
export function splitByKeyword(text: string, term: string): Array<{ text: string; hit: boolean }> {
  const parts: Array<{ text: string; hit: boolean }> = []
  let from = 0
  for (const { start, end } of findKeywordMatches(text, term)) {
    if (start > from) {
      parts.push({ text: text.slice(from, start), hit: false })
    }
    parts.push({ text: text.slice(start, end), hit: true })
    from = end
  }
  if (from < text.length) {
    parts.push({ text: text.slice(from), hit: false })
  }
  return parts
}
