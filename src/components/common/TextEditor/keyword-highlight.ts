import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { findKeywordMatches } from './keyword'

interface KeywordState {
  term: string
  decorations: DecorationSet
}

/** Transaction meta that sets the term to mark; an empty term clears the marks. */
export const keywordHighlightKey = new PluginKey<KeywordState>('keywordHighlight')

/** Ranges of `term` in the text of the document, matched as {@link findKeywordMatches} does. */
export function findKeywordRanges(
  doc: ProseMirrorNode,
  term: string,
): Array<{ from: number; to: number }> {
  const ranges: Array<{ from: number; to: number }> = []
  if (!term.trim()) {
    return ranges
  }
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) {
      return
    }
    for (const { start, end } of findKeywordMatches(node.text, term)) {
      ranges.push({ from: pos + start, to: pos + end })
    }
  })
  return ranges
}

const build = (doc: ProseMirrorNode, term: string) =>
  DecorationSet.create(
    doc,
    findKeywordRanges(doc, term).map(({ from, to }) =>
      Decoration.inline(from, to, { class: 'seo-keyword' }),
    ),
  )

/**
 * Marks the main SEO keyword with a background in the editor. Only a view decoration: the HTML the editor
 * emits is unchanged.
 */
export const KeywordHighlight = Extension.create({
  name: 'keywordHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin<KeywordState>({
        key: keywordHighlightKey,
        state: {
          init: () => ({ term: '', decorations: DecorationSet.empty }),
          apply(tr, previous, _oldState, newState) {
            const meta = tr.getMeta(keywordHighlightKey) as string | undefined
            const term = meta ?? previous.term
            if (meta === undefined && !tr.docChanged) {
              return previous
            }
            return { term, decorations: build(newState.doc, term) }
          },
        },
        props: {
          decorations(state) {
            return keywordHighlightKey.getState(state)?.decorations ?? DecorationSet.empty
          },
        },
      }),
    ]
  },
})
