import { inks, paintPaper, type PaperConfig } from './paper'
import { canvasMeasure, hasPersian, layoutParagraph, temporaryFont, type Measure, type TextRun } from './persian'
import { layoutUnits } from './layout'
import { createWriter, defaults, lineMotion } from './naturalize'
import type { Glyph, NaturalizeConfig, PageConfig } from './types'

export type GlyphMap = ReadonlyMap<string, Glyph<ImageBitmap>>

type Unit = ReturnType<ReturnType<typeof createWriter>> | TextRun
export type Sheet = { lines: Unit[][], directions: PageConfig['direction'][], motion: ((x: number) => number)[] }

export function paginate(text: string, page: PageConfig, glyphs: GlyphMap, config: NaturalizeConfig, measure?: Measure) {
  const capacity = Math.floor((page.height - 2 * page.margin) / page.lineHeight)
  if (capacity < 1 || !Number.isFinite(capacity)) throw new RangeError('Invalid line spacing')
  const shape = createWriter(glyphs.values(), page.fontSize, config)
  const lines: Unit[][] = []
  const directions: PageConfig['direction'][] = []
  const mixed = hasPersian(text)
  for (const paragraph of text.replace(/\t/g, '    ').split(/\r\n?|\n/)) {
    if (hasPersian(paragraph)) {
      if (!measure) throw Error('A font measurement function is required for Persian text')
      const block = layoutParagraph(paragraph, page.width - 2 * page.margin, measure)
      for (const line of block.lines) {
        lines.push(line)
        directions.push(block.direction)
      }
    } else {
      for (const line of layoutUnits(paragraph, page, shape, true)) {
        lines.push(line)
        directions.push(mixed ? 'ltr' : page.direction)
      }
    }
  }
  const nextLine = lineMotion(page, config)
  const pages: Sheet[] = []
  for (let i = 0; i < lines.length; i += capacity) {
    const chunk = lines.slice(i, i + capacity)
    pages.push({ lines: chunk, directions: directions.slice(i, i + capacity), motion: chunk.map(() => nextLine()) })
  }
  return pages
}

export function renderPage(ctx: CanvasRenderingContext2D, text: string, page: PageConfig,
  glyphs: GlyphMap, config: NaturalizeConfig = { ...defaults, enabled: false }) {
  drawSheet(ctx, paginate(text, page, glyphs, config, canvasMeasure(ctx, page.fontSize))[0], page, config, false)
}

function drawSheet(ctx: CanvasRenderingContext2D, sheet: Sheet, page: PageConfig,
  config: NaturalizeConfig, inkLayer: boolean) {
  const { width, height, margin, fontSize, lineHeight } = page
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (inkLayer) ctx.clearRect(0, 0, width, height)
  else {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
  }
  sheet.lines.forEach((line, index) => {
    const rtl = sheet.directions[index] === 'rtl'
    const motion = sheet.motion[index]
    let x = rtl ? width - margin : margin
    const top = margin + index * lineHeight
    const baseline = top + fontSize
    if (line.length && 'direction' in line[0]) {
      // Text runs are already in visual left-to-right order.
      if (rtl) x -= line.reduce((sum, item) => sum + item.advance, 0)
      ctx.font = temporaryFont(fontSize)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = '#111'
    }
    for (const unit of line) {
      if ('direction' in unit) {
        ctx.direction = unit.direction
        ctx.fillText(unit.char, x, baseline)
        x += unit.advance
        continue
      }
      const { mark, advance, char } = unit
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
  return (ctx: CanvasRenderingContext2D, sheet: Sheet, page: PageConfig,
    config: NaturalizeConfig, paper: PaperConfig, output: Pick<PageConfig, 'width' | 'height'> = page) => {
    const { width, height } = output
    const { style, texture, light, lineHeight } = paper
    const first = sheet.lines.findIndex(line => line.length > 0)
    const layout = { ...page, lineHeight, direction: sheet.directions[first] ?? page.direction }
    const key = JSON.stringify([layout, width, height, style, texture, light, config.seed])
    if (key !== cached) {
      for (const layer of [background, ink]) {
        if (layer.canvas.width !== width) layer.canvas.width = width
        if (layer.canvas.height !== height) layer.canvas.height = height
        layer.setTransform(width / page.width, 0, 0, height / page.height, 0, 0)
      }
      paintPaper(background, layout, style, texture, light, config.seed, output)
      cached = key
    }

    drawSheet(ink, sheet, layout, config, true)
    ink.save()
    ink.globalCompositeOperation = 'source-in'
    ink.fillStyle = inks[paper.ink]
    ink.fillRect(0, 0, page.width, page.height)
    ink.restore()

    ctx.save()
    ctx.drawImage(background.canvas, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(ink.canvas, 0, 0)
    ctx.restore()
  }
}
