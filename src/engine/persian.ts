import bidiFactory from 'bidi-js'
import type { GlyphId, PageConfig } from './types'

const bidi = bidiFactory()
const graphemes = new Intl.Segmenter('fa', { granularity: 'grapheme' })
const dual = new Set('بپتثجچحخسشصضطظعغفقکگلمنهیكيئـ\u200d')
const right = new Set('اآأإدذرزژوؤةۀ')
const transparent = /\p{M}/u

// Keep the logical identifiers separate from the font's presentation glyphs.
export function contextualForms(text: string) {
  const letters = Array.from(text).filter(char => !transparent.test(char))
  const joins = (i: number) => dual.has(letters[i]) &&
    (dual.has(letters[i + 1]) || right.has(letters[i + 1]))
  return letters.flatMap((character, i) => {
    if (!/\p{Script=Arabic}/u.test(character) || !/\p{L}/u.test(character)) return []
    const form: GlyphId['form'] = joins(i - 1)
      ? joins(i) ? 'medial' : 'final'
      : joins(i) ? 'initial' : 'isolated'
    return [{ character, form }]
  })
}

export const hasPersian = (text: string) => /[\p{Script=Arabic}\u060c\u061b\u061f\u200c\u200d\u200f]/u.test(text)
export const temporaryFont = (size: number) =>
  size + 'px "Noto Naskh Arabic", Tahoma, Arial, sans-serif'

type Direction = PageConfig['direction']
export type Measure = (text: string, direction: Direction) => number

export function canvasMeasure(ctx: CanvasRenderingContext2D, size: number): Measure {
  return (text, direction) => {
    ctx.save()
    ctx.font = temporaryFont(size)
    ctx.direction = direction
    const width = ctx.measureText(text).width
    ctx.restore()
    return width
  }
}

export interface TextRun {
  char: string
  advance: number
  direction: Direction
  forms: ReturnType<typeof contextualForms>
  start: number
}

// Resolve levels before wrapping. Only reorder whole runs on each finished
// line. Canvas shapes the logical string within a run, including marks.
export function layoutParagraph(text: string, width: number, measure: Measure) {
  const resolved = bidi.getEmbeddingLevels(text)
  const direction = resolved.paragraphs[0]?.level % 2 ? 'rtl' : 'ltr'
  const lines: TextRun[][] = []
  let line: TextRun[] = []
  let used = 0

  function runs(start: number, end: number) {
    const result: TextRun[] = []
    while (start < end) {
      const level = resolved.levels[start]
      const dir = level % 2 ? 'rtl' : 'ltr'
      let next = start + 1
      while (next < end && resolved.levels[next] === level) next++
      const char = text.slice(start, next)
      result.push({ char, start, direction: dir, advance: measure(char, dir), forms: contextualForms(char) })
      start = next
    }
    return result
  }

  function flush() {
    const first = line[0], last = line.at(-1)
    if (first && last) {
      const end = last.start + last.char.length - 1
      for (const [a, b] of bidi.getReorderSegments(text, resolved, first.start, end)) {
        const indices = line.flatMap((run, i) => run.start >= a && run.start <= b ? [i] : [])
        if (indices.length > 1) {
          const start = indices[0]
          line.splice(start, indices.length, ...line.slice(start, start + indices.length).reverse())
        }
      }
    }
    lines.push(line)
    line = []
    used = 0
  }

  const total = (list: TextRun[]) => list.reduce((sum, item) => sum + item.advance, 0)
  let spaces: TextRun[] = []
  for (const { 0: word, index = 0 } of text.matchAll(/\s+|\S+/gu)) {
    if (!word.trim()) {
      spaces = runs(index, index + word.length)
      continue
    }
    let token = runs(index, index + word.length)
    const gap = total(spaces)
    if (used + gap + total(token) <= width) {
      line.push(...spaces)
      used += gap
    } else if (line.length) flush()
    spaces = []
    if (total(token) > width) {
      // Split oversized words only at grapheme boundaries and re-shape
      // both fragments so a vowel mark never starts the following line.
      let start = index
      for (const part of graphemes.segment(word)) {
        const at = index + part.index
        const candidate = runs(start, at + part.segment.length)
        if (at > start && total(candidate) > width) {
          line = runs(start, at)
          flush()
          start = at
        }
      }
      token = runs(start, index + word.length)
    }
    line.push(...token)
    used += total(token)
  }
  flush()
  return { direction, lines } as const
}
