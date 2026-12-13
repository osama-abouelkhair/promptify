import { useEffect, useState } from 'react'
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { BundledLanguage, ThemedToken } from 'shiki'
import { remarkCollapsedTables } from './remarkCollapsedTables'

function CodeBlock({ node }: ExtraProps) {
  const element = node?.children[0]
  const code = element?.type === 'element' ? element : undefined
  const language = String(code?.properties.className ?? '').match(/language-([^,\s]+)/)?.[1] ?? ''
  const source = (code?.children.map(child => child.type === 'text' ? child.value : '').join('') ?? '').replace(/\n$/, '')
  const [result, setResult] = useState<{ source: string, language: string, lines: ThemedToken[][] }>()
  const [status, setStatus] = useState('Copy')

  useEffect(() => {
    if (!language) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const { codeToTokens, bundledLanguages } = await import('shiki')
        const lang = language.toLowerCase()
        if (!Object.hasOwn(bundledLanguages, lang)) return
        const { tokens } = await codeToTokens(source, { lang: lang as BundledLanguage, theme: 'github-dark' })
        if (active) setResult({ source, language, lines: tokens })
      } catch {
        // Keep plain text available if the grammar cannot load.
      }
    }, 120)
    return () => { active = false; clearTimeout(timer) }
  }, [source, language])

  useEffect(() => {
    if (status === 'Copy') return
    const timer = setTimeout(() => setStatus('Copy'), 1800)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(source)
      setStatus('Copied')
    } catch {
      setStatus('Copy failed')
    }
  }

  const lines = result?.source === source && result.language === language ? result.lines : undefined
  return <div className="my-4 overflow-hidden rounded-xl bg-slate-900">
    <div className="flex items-center justify-between gap-3 bg-slate-800 px-4 py-2 text-xs text-slate-200">
      <span className="truncate font-mono">{language || 'Code'}</span>
      <button type="button" className="cursor-pointer hover:text-teal-200" aria-live="polite" onClick={copy}>{status}</button>
    </div>
    <pre className="!my-0"><code>{lines ? lines.map((line, i) =>
      <span key={i}>{i > 0 && '\n'}{line.map((token, j) =>
        <span key={j} style={{ color: token.color }}>{token.content}</span>
      )}</span>
    ) : source}</code></pre>
  </div>
}

const components: Components = {
  pre: CodeBlock,
  table: ({ children }) => (
    <div className="markdown-table-scroll"><table>{children}</table></div>
  ),
}

const remarkPlugins = [remarkGfm, remarkCollapsedTables]

export default function AiMarkdown({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>{children}</ReactMarkdown>
}

