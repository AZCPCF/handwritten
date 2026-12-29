import { inks, paintPaper, type PaperConfig } from './paper'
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
  inkLayer = false,
) {
  const { width, height, margin, fontSize, lineHeight, direction } = page
  const shape = createWriter(glyphs.values(), fontSize, config)
  const lines = layoutUnits(text.replace(/\t/g, '    '), page, shape)
  const nextLine = lineMotion(page, config)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (inkLayer) ctx.clearRect(0, 0, width, height)
  else {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
  }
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
        if (inkLayer) {
          // A faint second impression widens high-pressure strokes.
          ctx.globalAlpha *= .09 + Math.max(0, mark.opacity - .9) * 1.6
          ctx.drawImage(glyph.image, -mark.width / 2 - .35, -mark.height / 2 - .25,
            mark.width + .7, mark.height + .5)
        }
        ctx.restore()
      }
      if (!rtl) x += advance
    }
  })
  ctx.restore()
}

// Reuse two caller-owned canvases. Only the most recent paper stays cached.
export function createPageRenderer(background: CanvasRenderingContext2D, ink: CanvasRenderingContext2D) {
  let cached = ''
  return (ctx: CanvasRenderingContext2D, text: string, page: PageConfig, glyphs: GlyphMap,
    config: NaturalizeConfig, paper: PaperConfig) => {
    const { width, height } = page
    const { style, texture, light, lineHeight } = paper
    const layout = { ...page, lineHeight }
    const key = JSON.stringify([layout, style, texture, light, config.seed])
    if (key !== cached) {
      for (const layer of [background, ink]) {
        if (layer.canvas.width !== width) layer.canvas.width = width
        if (layer.canvas.height !== height) layer.canvas.height = height
      }
      paintPaper(background, layout, style, texture, light, config.seed)
      cached = key
    }

    renderPage(ink, text, layout, glyphs, config, true)
    ink.save()
    ink.globalCompositeOperation = 'source-in'
    ink.fillStyle = inks[paper.ink]
    ink.fillRect(0, 0, width, height)
    ink.restore()

    ctx.save()
    ctx.drawImage(background.canvas, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(ink.canvas, 0, 0)
    ctx.restore()
  }
}
