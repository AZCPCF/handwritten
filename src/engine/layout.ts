import type { PageConfig } from './types'

export function layoutText(
  text: string,
  page: PageConfig,
  measure: (text: string) => number,
): string[] {
  const width = page.width - 2 * page.margin
  const capacity = Math.floor((page.height - 2 * page.margin) / page.lineHeight)
  if (width <= 0 || capacity < 1) return []

  const lines: string[] = []
  for (const paragraph of text.split(/\r\n?|\n/)) {
    let line = ''
    for (const token of paragraph.matchAll(/\s+|\S+/g)) {
      const word = token[0]
      if (measure(line + word) <= width) {
        line += word
        continue
      }

      if (line.trim()) {
        lines.push(line.trimEnd())
        if (lines.length === capacity) return lines
        line = ''
        if (!word.trim()) continue
      }

      // Split oversized words by code point, keeping the final fragment open.
      for (const char of word) {
        if (line && measure(line + char) > width) {
          lines.push(line)
          if (lines.length === capacity) return lines
          line = ''
        }
        line += char
      }
    }
    lines.push(line)
    if (lines.length === capacity) break
  }
  return lines
}
