import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript'

let promise: Promise<HighlighterCore> | null = null

export function getHighlighter(): Promise<HighlighterCore> {
  promise ??= createHighlighterCore({
    themes: [
      import('@shikijs/themes/github-light'),
      import('@shikijs/themes/github-dark'),
    ],
    langs: [import('@shikijs/langs/typescript'), import('@shikijs/langs/bash')],
    engine: createJavaScriptRegexEngine(),
  })
  return promise
}
