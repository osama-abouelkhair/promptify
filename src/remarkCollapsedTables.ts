import type { Root } from 'mdast'
import type { Plugin } from 'unified'

// A closing header pipe, a complete alignment row, and the opening body pipe.
const joinedDivider = /\|[ \t]+(\|(?:[ \t]*:?-{3,}:?[ \t]*\|)+)[ \t]+(?=\|)/

function pipeOffsets(row: string) {
  return Array.from(row.matchAll(/\\.|\|/g))
    .filter(([token]) => token === '|')
    .map(match => match.index)
}

function expandRows(line: string, divider: RegExpExecArray) {
  const header = line.slice(0, divider.index + 1).replace(/^( *)\\\|/, '$1|')
  const pipesPerRow = pipeOffsets(divider[1]).length
  if (pipeOffsets(header).length !== pipesPerRow) return line

  const rows = [header, divider[1]]
  const body = line.slice(divider.index + divider[0].length)
  const pipes = pipeOffsets(body)
  if (pipes.length % pipesPerRow === 0 && body.slice(pipes[pipes.length - 1] + 1).trim()) return line
  let start = 0
  // Count columns so an empty cell ("| |") stays inside its row.
  for (let i = pipesPerRow; i < pipes.length; i += pipesPerRow) {
    const end = pipes[i - 1] + 1
    if (!/^[ \t]+$/.test(body.slice(end, pipes[i]))) return line
    rows.push(body.slice(start, end))
    start = pipes[i]
  }
  rows.push(body.slice(start))
  return rows.join('\n')
}

export const remarkCollapsedTables: Plugin<[], Root> = function () {
  return (tree, file) => {
    const source = String(file)
    if (!joinedDivider.test(source)) return

    const repaired = source.replace(/^ {0,3}\\?\|[^\r\n]*/gm, (line, offset: number) => {
      const divider = joinedDivider.exec(line)
      if (!divider) return line

      // Only repair dividers in paragraph text, leaving code examples and valid tables intact.
      const dividerStart = offset + divider.index
      const inParagraphText = tree.children.some(block => block.type === 'paragraph' &&
        block.children.some(child => child.type === 'text' && child.position &&
          child.position.start.offset! <= dividerStart &&
          child.position.end.offset! >= dividerStart + divider[0].length))
      if (!inParagraphText) return line
      const expanded = expandRows(line, divider)
      // GFM can consume the next prose line as another row unless the table ends with a blank line.
      const nextLineIsProse = /^(?:\r\n|\n|\r)[ \t]*[^\s|]/.test(source.slice(offset + line.length))
      return expanded !== line && nextLineIsProse ? expanded + '\n' : expanded
    })

    if (repaired !== source) return this.parse(repaired) as Root
  }
}
