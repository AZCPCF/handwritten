import { layoutText } from './layout'
import type { Glyph, PageConfig } from './types'

export type GlyphMap = ReadonlyMap<string, Glyph<ImageBitmap>>

export function renderPage(
  ctx: CanvasRenderingContext2D,
  text: string,
  page: PageConfig,
  glyphs: GlyphMap,
) {
  const { width, height, margin, fontSize, lineHeight, direction } = page
  // Prefer the first available handwritten sample until seeded selection is added.
  const selected = new Map<string, Glyph<ImageBitmap>>()
  for (const glyph of glyphs.values()) {
    if (glyph.form !== 'isolated') continue
    const previous = selected.get(glyph.character)
    if (!previous || (glyph.source === 'sheet' && previous.source !== 'sheet') ||
        (previous.source === glyph.source && glyph.variant < previous.variant)) {
      selected.set(glyph.character, glyph)
    }
  }
  // Layout and drawing must use the same word space, including on mixed pages.
  if ([...selected.values()].some(glyph => glyph.source === 'sheet')) {
    const space = selected.get(' ')
    if (space) selected.set(' ', { ...space, advanceWidth: fontSize * .5 })
  }
  const lookup = (character: string) => selected.get(character)
  const fallback = lookup('?')
  const resolve = (char: string) => lookup(char) ?? fallback
  const measure = (value: string) => {
    let width = 0
    for (const char of value) width += resolve(char)?.advanceWidth ?? 0
    return width
  }

  const lines = layoutText(text.replace(/\t/g, '    '), page, measure)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  const rtl = direction === 'rtl'
  lines.forEach((line, index) => {
    let x = rtl ? width - margin : margin
    const baseline = margin + index * lineHeight + fontSize
    for (const char of line) {
      const glyph = resolve(char)
      if (!glyph) continue
      if (rtl) x -= glyph.advanceWidth
      ctx.drawImage(glyph.image, x + glyph.offsetX, baseline - glyph.baseline, glyph.width, glyph.height)
      if (!rtl) x += glyph.advanceWidth
    }
  })
  ctx.restore()
}
