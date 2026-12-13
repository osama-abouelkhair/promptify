import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let AiMarkdown

before(async () => {
  server = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  AiMarkdown = (await server.ssrLoadModule('/src/AiMarkdown.tsx')).default
})

after(async () => { await server?.close() })

function render(source) {
  return renderToStaticMarkup(createElement(AiMarkdown, null, source))
}

test('renders the flattened anti-pattern table, including its partial final row', () => {
  const rows = [
    '\\| Anti-Pattern | Reason to Avoid | Production Standard Solution |',
    '| :--- | :--- | :--- |',
    '| **Using `FetchType.EAGER`** | Eager joins apply to all queries, including lightweight counts or ID lookups, degrading performance globally. | Always use `FetchType.LAZY`; declare `@NamedEntityGraph` or repository `@EntityGraph` for precise read paths. |',
    '| **Joining multiple `@OneToMany` collections** | Causes exponential duplicate data transfer (cartesian explosion) and memory stress. | Join only one collection; use `@BatchSize` for secondary collections. |',
    '| **Paging over collection joins** | Triggers in-memory sorting/pagination (`HHH000104`), leading to',
  ]
  const html = render('Potential Pitfalls & Anti-Patterns to Avoid\n' + rows.join(' '))
  assert.match(html, /Potential Pitfalls &amp; Anti-Patterns to Avoid/)
  assert.equal((html.match(/<th\b/g) ?? []).length, 3)
  assert.equal((html.match(/<tr\b/g) ?? []).length, 4)
  assert.match(html, /<strong>Using <code>FetchType\.EAGER<\/code><\/strong>/)
  assert.match(html, /<code>HHH000104<\/code>\), leading to/)
})

test('keeps empty cells and escaped pipes inside a multiline table', () => {
  const html = render([
    '| Name | Alias | Notes |',
    '| --- | :---: | ---: |',
    '| A \\| B | | **ready** |',
  ].join('\n'))
  assert.equal((html.match(/<td\b/g) ?? []).length, 3)
  assert.match(html, /<td\b[^>]*>A \| B<\/td>\s*<td\b[^>]*><\/td>\s*<td\b[^>]*><strong>ready<\/strong><\/td>/)
})

test('preserves table syntax shown as an example inside a code fence', () => {
  const source = '\\| A | B | | --- | --- | | one | two |'
  const html = render(['~~~markdown', source, '~~~'].join('\n'))
  assert.doesNotMatch(html, /<table\b/)
  assert.ok(html.includes('<code>' + source + '</code>'))
})

test('preserves empty cells, escaped pipes, and the paragraph after a flattened table', () => {
  const html = render('| Name | Notes | | --- | --- | | A \\| B | | | C | D |\nEnd of table.')
  assert.match(html, /<td>A \| B<\/td>\s*<td><\/td>/)
  assert.match(html, /<td>C<\/td>\s*<td>D<\/td>/)
  assert.match(html, /<p>End of table\.<\/p>/)
})

test('preserves literal table markup in a multiline inline code span', () => {
  const html = render('`Example\n| A | B | | --- | --- | | one | two |`')
  assert.doesNotMatch(html, /<table\b/)
  assert.match(html, /<code>Example \| A \| B \| \| --- \| --- \| \| one \| two \|<\/code>/)
})
