import type { PageConfig } from './types'

interface Unit { char: string, advance: number }

// Shape each character once. A word moved to a new line retains its sample,
// scale and spacing, even when it must split across multiple lines.
export function layoutUnits<T extends Unit>(text: string, page: PageConfig, shape: (char: string) => T, allPages = false) {
  const width = page.width - 2 * page.margin
  const capacity = allPages ? Infinity : Math.floor((page.height - 2 * page.margin) / page.lineHeight)
  const lines: T[][] = []
  if (width <= 0 || capacity < 1) return lines

  for (const paragraph of text.split(/\r\n?|\n/)) {
    let line: T[] = []
    let used = 0
    for (const [word] of paragraph.matchAll(/\s+|\S+/g)) {
      let token: T[] = []
      let tokenWidth = 0
      for (const char of word) {
        const unit = shape(char)
        if (used + tokenWidth + unit.advance > width && line.some(item => item.char.trim())) {
          while (line.length && !line[line.length - 1].char.trim()) line.pop()
          lines.push(line)
          if (lines.length === capacity) return lines
          line = []
          used = 0
          if (!char.trim()) {
            token = []
            tokenWidth = 0
            break
          }
        }
        if (used + tokenWidth + unit.advance > width && (line.length || token.length)) {
          lines.push(line.concat(token))
          if (lines.length === capacity) return lines
          line = []
          token = []
          used = tokenWidth = 0
        }
        token.push(unit)
        tokenWidth += unit.advance
      }
      for (const unit of token) line.push(unit)
      used += tokenWidth
    }
    lines.push(line)
    if (lines.length === capacity) break
  }
  return lines
}
