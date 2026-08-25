import { useEffect, useState } from 'react'
import type { CodeExcerpt } from '../content/types'
import { CodeChip } from './CodeChip'
import { getHighlighter } from './highlight'

function langFromFile(file: string): 'typescript' | 'bash' {
  if (/\.(sh|bash)$/.test(file)) return 'bash'
  return 'typescript'
}

interface CodeBlockProps {
  code: CodeExcerpt
}

export function CodeBlock({ code }: CodeBlockProps) {
  const [expanded, setExpanded] = useState(false)
  const [html, setHtml] = useState<string | null>(null)

  const source = expanded && code.context ? code.context : code.snippet

  useEffect(() => {
    let cancelled = false
    setHtml(null)
    getHighlighter()
      .then((h) =>
        h.codeToHtml(source, {
          lang: langFromFile(code.file),
          themes: { light: 'github-light', dark: 'github-dark' },
        }),
      )
      .then((result) => {
        if (!cancelled) setHtml(result)
      })
      .catch(() => {
        if (!cancelled) setHtml(null)
      })
    return () => {
      cancelled = true
    }
  }, [source, code.file])

  return (
    <figure className="code-block">
      <figcaption className="code-block-header">
        <CodeChip file={code.file} lines={code.lines} />
      </figcaption>
      {html ? (
        <div
          className="code-block-code"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="code-block-code">
          <code>{source}</code>
        </pre>
      )}
      {code.context && (
        <button
          type="button"
          className="code-block-toggle"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? '收起' : '展开上下文'}
        </button>
      )}
    </figure>
  )
}
