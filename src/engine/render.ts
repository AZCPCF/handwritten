import { layoutText } from './layout'
import type { PageConfig } from './types'

export function renderPage(ctx: CanvasRenderingContext2D, text: string, page: PageConfig) {
  const { width, height, margin, fontFamily, fontSize, lineHeight, direction } = page
  ctx.save()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.font = `${fontSize}px ${fontFamily}`
  ctx.direction = direction
  ctx.textAlign = 'start'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#000'

  const lines = layoutText(text, page, (value) => ctx.measureText(value).width)
  const start = direction === 'ltr' ? margin : width - margin
  lines.forEach((line, index) => {
    ctx.fillText(line, start, margin + (index + 0.5) * lineHeight)
  })
  ctx.restore()
}
