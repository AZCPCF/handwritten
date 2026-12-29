import { layoutUnits } from './layout'
import { createWriter, defaults, lineMotion } from './naturalize'
import type { Glyph, NaturalizeConfig, PageConfig } from './types'

export type GlyphMap = ReadonlyMap<string, Glyph<ImageBitmap>>

export function renderPage(
  ctx: CanvasRenderingContext2D,
  text: string,
  page: PageConfig,
  glyphs: GlyphMap,
  config: NaturalizeConfig = { ...defaults, enabled: false },
) {
  const { width, height, margin, fontSize, lineHeight, direction } = page
  const shape = createWriter(glyphs.values(), fontSize, config)
  const lines = layoutUnits(text.replace(/\t/g, '    '), page, shape)
  const nextLine = lineMotion(page, config)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  const rtl = direction === 'rtl'
  lines.forEach((line, index) => {
    const motion = nextLine()
    let x = rtl ? width - margin : margin
    const top = margin + index * lineHeight
    const baseline = top + fontSize
    for (const { mark, advance, char } of line) {
      if (!mark) continue
      const { glyph } = mark
      if (rtl) x -= advance
      if (!config.enabled) {
        ctx.drawImage(glyph.image, x + glyph.offsetX, baseline - glyph.baseline, glyph.width, glyph.height)
      } else if (char !== ' ') {
        const cx = x + mark.center
        const cy = baseline + mark.centerY + mark.jitter + motion(cx)
        const safeY = Math.max(top + mark.halfHeight, Math.min(top + lineHeight - mark.halfHeight, cy))
        ctx.save()
        ctx.translate(cx, safeY)
        ctx.rotate(mark.angle)
        ctx.globalAlpha = mark.opacity
        ctx.drawImage(glyph.image, -mark.width / 2, -mark.height / 2, mark.width, mark.height)
        ctx.restore()
      }
      if (!rtl) x += advance
    }
  })
  ctx.restore()
}
