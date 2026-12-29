import { expect, test, vi } from 'vitest'
import { drawRules, paintPaper, paperDefaults } from './paper'
import { createPageRenderer, paginate } from './render'
import { defaults } from './naturalize'

const page = {
  width: 140, height: 190, margin: 20, fontFamily: 'serif',
  fontSize: 24, lineHeight: 36, direction: 'ltr',
} as const

function layer() {
  const mock = {
    canvas: { width: page.width, height: page.height },
    setTransform() {}, save() {}, restore() {}, clearRect() {}, drawImage() {},
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(), fillRect: vi.fn(),
  }
  return { mock, ctx: mock as unknown as CanvasRenderingContext2D }
}

test.each([32, 36, 52])('rules coincide with baselines at %i px', lineHeight => {
  for (const style of ['Lined', 'Grid'] as const) {
    const { ctx, mock } = layer()
    drawRules(ctx, { ...page, lineHeight }, style)
    for (let y = page.margin + page.fontSize; y < page.height; y += lineHeight) {
      expect(mock.fillRect).toHaveBeenCalledWith(0, y, page.width, 1)
    }
    if (style === 'Grid') expect(mock.fillRect).toHaveBeenCalledWith(20, 0, 1, page.height)
  }
})

test('places the margin on the starting side', () => {
  const { ctx, mock } = layer()
  drawRules(ctx, { ...page, direction: 'rtl' }, 'Lined')
  expect(mock.fillRect).toHaveBeenLastCalledWith(134, 0, 1.5, 190)
})

test('reproduces grain and supports clean white paper', () => {
  const pixels = (seed: number, amount = 70) => {
    const { ctx, mock } = layer()
    paintPaper(ctx, page, 'Plain', amount, amount, seed)
    return mock.putImageData.mock.calls[0][0].data as Uint8ClampedArray
  }
  const first = pixels(2026)
  expect(first.every(v => v === 255)).toBe(false)
  expect(pixels(2026).every((v, i) => v === first[i])).toBe(true)
  expect(pixels(42).some((v, i) => v !== first[i])).toBe(true)
  expect(pixels(42, 0).every(v => v === 255)).toBe(true)
})

test('caches the background across edits and ink changes but invalidates changed paper', () => {
  const background = layer()
  const render = createPageRenderer(background.ctx, layer().ctx)
  const { ctx } = layer()
  const glyphs = new Map()
  render(ctx, paginate('a', page, glyphs, defaults)[0], page, defaults, paperDefaults)
  render(ctx, paginate('ab', page, glyphs, defaults)[0], page, defaults, { ...paperDefaults, ink: 'Blue' })
  expect(background.mock.putImageData).toHaveBeenCalledTimes(1)
  render(ctx, paginate('ab', page, glyphs, defaults)[0], page, defaults, { ...paperDefaults, lineHeight: 42 })
  render(ctx, paginate('ab', page, glyphs, defaults)[0], page, { ...defaults, seed: 1 }, { ...paperDefaults, lineHeight: 42 })
  expect(background.mock.putImageData).toHaveBeenCalledTimes(3)
})
