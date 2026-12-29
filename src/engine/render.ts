import { layoutText } from './layout'
import { glyphKey, type Glyph, type PageConfig } from './types'

export type GlyphMap = ReadonlyMap<string, Glyph<ImageBitmap>>

export function renderPage(
  ctx: CanvasRenderingContext2D,
  text: string,
  page: PageConfig,
  glyphs: GlyphMap,
) {
  const { width, height, margin, fontSize, lineHeight, direction } = page
  const lookup = (character: string) =>
    glyphs.get(glyphKey({ character, form: 'isolated', variant: 0 }))
  const fallback = lookup('?')
  const resolve = (char: string) => lookup(char) ?? fallback
  const measure = (value: string) => {
    let width = 0
    for (const char of value) width += resolve(char)?.advanceWidth ?? 0
    return width
  }

  const lines = layoutText(text.replace(/\t/g, '    '), page, measure)
  ctx.save()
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
      ctx.drawImage(glyph.image, x + glyph.offsetX, baseline - glyph.baseline)
      if (!rtl) x += glyph.advanceWidth
    }
  })
  ctx.restore()
}
