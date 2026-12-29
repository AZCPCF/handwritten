import { sequence } from './naturalize'
import type { PageConfig } from './types'

export const papers = ['Plain', 'Lined', 'Grid', 'Cream', 'Notebook'] as const
export const inks = { Blue: '#193fa4', Black: '#17191e', Navy: '#182b59' }
export interface PaperConfig {
  style: typeof papers[number]
  ink: keyof typeof inks
  texture: number
  light: number
  lineHeight: number
}
export const paperDefaults: PaperConfig = {
  style: 'Plain', ink: 'Black', texture: 35, light: 25, lineHeight: 36,
}

type Context = CanvasRenderingContext2D

// The first rule and all subsequent rules follow the text baseline.
export function drawRules(ctx: Context, page: PageConfig, style: PaperConfig['style']) {
  if (style !== 'Lined' && style !== 'Grid') return
  const { width, height, margin, fontSize, lineHeight, direction } = page
  const grid = style === 'Grid'
  const step = grid ? lineHeight / 2 : lineHeight
  const first = margin + fontSize
  ctx.fillStyle = grid ? '#719fb64d' : '#528fcc78'
  for (let y = grid ? first % step : first; y < height; y += step) {
    ctx.fillRect(0, y, width, 1)
  }
  const start = direction === 'ltr' ? margin : width - margin
  if (grid) {
    for (let x = start % step; x < width; x += step) ctx.fillRect(x, 0, 1, height)
  } else {
    ctx.fillStyle = '#d7656599'
    ctx.fillRect(start + (direction === 'ltr' ? -14 : 14), 0, 1.5, height)
  }
}

function binding(ctx: Context, width: number) {
  ctx.save()
  const spacing = width / 13
  for (let i = 0; i < 13; i++) {
    const x = (i + .5) * spacing
    const hole = ctx.createLinearGradient(x - 11, 0, x + 11, 0)
    hole.addColorStop(0, '#b69f86')
    hole.addColorStop(.4, '#584435')
    hole.addColorStop(1, '#947a60')
    ctx.fillStyle = hole
    ctx.beginPath()
    ctx.roundRect(x - 11, 25, 22, 18, 4)
    ctx.fill()
    ctx.strokeStyle = '#fff9e2'
    ctx.lineWidth = 1.6
    ctx.stroke()
    for (const offset of [-5, 5]) {
      const left = x + offset
      const wire = ctx.createLinearGradient(left - 3, 0, left + 4, 0)
      wire.addColorStop(0, '#877c72')
      wire.addColorStop(.35, '#fffefa')
      wire.addColorStop(.7, '#ecedea')
      wire.addColorStop(1, '#9d958d')
      ctx.save()
      ctx.shadowOffsetX = 4
      ctx.shadowOffsetY = 2
      ctx.shadowBlur = 5
      ctx.shadowColor = '#432f2099'
      ctx.strokeStyle = wire
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(left - 3, -4)
      ctx.quadraticCurveTo(left + 3, 9, left, 37)
      ctx.stroke()
      ctx.restore()
    }
  }
  ctx.restore()
}

export function paintPaper(ctx: Context, page: PageConfig, style: PaperConfig['style'],
  texture: number, light: number, seed: number,
  output: Pick<PageConfig, 'width' | 'height'> = page) {
  const { width, height } = output
  const random = sequence(seed ^ 0x734ec)
  const base = style === 'Cream' ? [253, 242, 211] :
    style === 'Notebook' ? [247, 239, 227] : [255, 255, 255]
  const image = ctx.createImageData(width, height)
  const pixels = image.data
  const grain = texture / 100
  const strength = light / 100
  // Correlate neighbouring grains along short fibres, with finer camera noise.
  for (let y = 0; y < height; y++) {
    let fibre = 0
    const v = y / height
    for (let x = 0; x < width; x++) {
      const u = x / width
      const edge = Math.min(x, width - x, y, height - y)
      const shade = strength * (23 * u + 14 * v + 20 / (1 + edge * page.width / width / 10) - 7)
      fibre = .75 * fibre + (random() - .5) * 7
      const delta = grain * (fibre + (random() - .5) * 15 - 2) - shade
      const index = (y * width + x) * 4
      for (let c = 0; c < 3; c++) pixels[index + c] = base[c] + delta
      pixels[index + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  drawRules(ctx, page, style)
  ctx.restore()
  if (style === 'Notebook') binding(ctx, page.width)
}
