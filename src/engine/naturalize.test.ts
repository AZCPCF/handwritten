import { expect, test } from 'vitest'
import { createWriter, defaults, limits, lineMotion } from './naturalize'
import { renderPage } from './render'
import type { Glyph } from './types'

const sample: Glyph<ImageBitmap> = {
  character: 'a', form: 'isolated', variant: 1, image: {} as ImageBitmap,
  source: 'sheet', width: 14, height: 23, baseline: 21, advanceWidth: 18, offsetX: 2,
}
const page = {
  width: 260, height: 224, margin: 22, lineHeight: 36, fontSize: 24,
  fontFamily: 'serif', direction: 'ltr',
} as const
const strong = { ...defaults, ...limits }

test('serialized settings reproduce the same marks and line motion', () => {
  function run(config = defaults) {
    const shape = createWriter([sample], 24, config)
    const line = lineMotion(page, config)
    return [[...'aaaa'].map(shape), line()(30), line()(80)]
  }
  expect(run(JSON.parse(JSON.stringify(defaults)))).toEqual(run())
  expect(run({ ...defaults, seed: 0 })).not.toEqual(run())
})

test('prioritizes handwritten variants regardless of order and skips immediate repeats', () => {
  const samples = [sample, { ...sample, variant: 2 }, { ...sample, source: undefined, variant: 0 }]
  const sequence = () => [...'aaaa'].map(createWriter(samples, 24, defaults)).map(u => u.mark?.glyph.variant)
  const first = sequence()
  samples.reverse()
  expect(sequence()).toEqual(first)
  expect(first).toContain(1)
  expect(first).toContain(2)
  expect(first.every((v, i) => v !== first[i - 1] && v !== 0)).toBe(true)
  expect(createWriter(samples, 24, { ...strong, enabled: false })('a').mark?.glyph).toBe(sample)
})

test('one sample varies within the configured ranges', () => {
  const shape = createWriter([sample, { ...sample, character: ' ' }], 24, strong)
  for (let i = 0; i < 80; i++) {
    const { mark, advance } = shape('a')
    expect(mark?.glyph).toBe(sample)
    if (!mark) throw Error('missing mark')
    expect(Math.abs(mark.jitter)).toBeLessThanOrEqual(2)
    expect(Math.abs(mark.angle)).toBeLessThanOrEqual(4 * Math.PI / 180)
    expect(Math.abs(mark.width / sample.width - 1)).toBeLessThanOrEqual(.06)
    expect(mark.opacity).toBeGreaterThanOrEqual(.88 / 1.12)
    expect(mark.opacity).toBeLessThanOrEqual(1)
    expect(Math.abs(advance / (18 * mark.width / 14) - 1)).toBeLessThanOrEqual(.15)
    expect(Math.abs(shape(' ').advance / 12 - 1)).toBeLessThanOrEqual(.2)
  }
})

test.each(['ltr', 'rtl'] as const)('rotated marks stay inside margins and apart in %s', direction => {
  let x = 0, y = 0, angle = 0
  const boxes: {left: number, right: number, top: number, bottom: number}[] = []
  const ctx = {
    save() {}, restore() {}, fillRect() {},
    translate(cx: number, cy: number) { x = cx; y = cy },
    rotate(value: number) { angle = value },
    drawImage(_: unknown, dx: number, dy: number) {
      const c = Math.cos(angle), s = Math.abs(Math.sin(angle))
      const w = -dx * c - dy * s, h = -dy * c - dx * s
      boxes.push({ left: x - w, right: x + w, top: y - h, bottom: y + h })
    },
  } as unknown as CanvasRenderingContext2D
  renderPage(ctx, 'a'.repeat(500), { ...page, direction }, new Map([['a', sample]]), strong)
  expect(boxes.length).toBeGreaterThan(45)
  for (const [i, box] of boxes.entries()) {
    expect(box.left).toBeGreaterThanOrEqual(page.margin)
    expect(box.right).toBeLessThanOrEqual(page.width - page.margin)
    expect(box.top).toBeGreaterThanOrEqual(page.margin)
    expect(box.bottom).toBeLessThanOrEqual(page.height - page.margin)
    expect(boxes.slice(0, i).every(other => other.bottom <= box.top ||
      other.right <= box.left || box.right <= other.left)).toBe(true)
  }
})
