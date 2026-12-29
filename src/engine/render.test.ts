import { defaults } from './naturalize'
import { expect, test, vi } from 'vitest'
import { paginate, renderPage } from './render'
import { glyphKey, type Glyph } from './types'

const page = {
  width: 30, height: 70, margin: 5, fontSize: 14, lineHeight: 20,
  direction: 'ltr', fontFamily: 'serif',
} as const

function sample(character: string, advanceWidth: number): Glyph<ImageBitmap> {
  return {
    character, advanceWidth, form: 'isolated', variant: 0,
    width: 9, height: 12, baseline: 10, offsetX: -1,
    image: { character } as unknown as ImageBitmap,
  }
}

function render(text: string, records: Glyph<ImageBitmap>[], direction: 'ltr' | 'rtl' = 'ltr') {
  const glyphs = new Map(records.map(glyph => [glyphKey(glyph), glyph]))
  const drawImage = vi.fn()
  const ctx = { save() {}, restore() {}, fillRect() {}, drawImage }
  renderPage(ctx as unknown as CanvasRenderingContext2D, text, { ...page, direction }, glyphs)
  return drawImage.mock.calls.map(call => call.slice(0, 3))
}

test('wraps by advance width and aligns different image baselines', () => {
  const w = sample('W', 14)
  const i = { ...sample('i', 6), baseline: 8 }
  expect(render('Wii', [w, i])).toEqual([
    [w.image, 4, 9], [i.image, 18, 11], [i.image, 4, 31],
  ])
})

test('uses isolated variant zero and one fallback per unknown code point', () => {
  const a = sample('a', 8)
  const fallback = sample('?', 10)
  const records = [a, fallback, { ...sample('b', 5), character: 'a', variant: 1 },
    { ...sample('c', 5), character: 'a', form: 'final' as const }]
  expect(render('a🙂', records)).toEqual([[a.image, 4, 9], [fallback.image, 12, 9]])
})

test('advances from the configured start edge and respects empty lines', () => {
  const a = sample('a', 8)
  expect(render('aa\n\na', [a], 'rtl')).toEqual([
    [a.image, 16, 9], [a.image, 8, 9], [a.image, 16, 49],
  ])
})

test('prefers the lowest handwritten variant over temporary glyphs in any order', () => {
  const first = { ...sample('A', 9), source: 'sheet' as const, variant: 1 }
  const second = { ...first, variant: 2, advanceWidth: 11 }
  const dummy = sample('A', 5)
  for (const records of [[first, dummy, second], [second, first, dummy]]) {
    expect(render('AA', records)[1][1]).toBe(13)
  }
})

test('handwriting uses the wider word space for wrapping and positioning', () => {
  const a = { ...sample('a', 6), source: 'sheet' as const }
  const space = sample(' ', 2)
  expect(render('a a', [a, space])[2][1]).toBe(17)
  expect(render('a a', [{ ...a, advanceWidth: 7 }, space])[1]).toEqual([a.image, 4, 29])
  expect(space.advanceWidth).toBe(2)
})

test('paginates without losing oversized words, explicit breaks or trailing blank lines', () => {
  const glyphs = new Map([['a', sample('a', 10)]])
  const config = { ...defaults, enabled: false }
  const pages = (text: string) => paginate(text, page, glyphs, config)
    .map(sheet => sheet.lines.map(line => line.map(unit => unit.char).join('')))
  expect(pages('')).toEqual([['']])
  expect(pages('aaaaaa')).toEqual([['aa', 'aa', 'aa']])
  expect(pages('aaaaaaa\r\n\na\n')).toEqual([['aa', 'aa', 'aa'], ['a', '', 'a'], ['']])
})

test('moving a page break preserves the seed sequence for glyphs and baselines', () => {
  const glyphs = new Map([['a', sample('a', 10)]])
  const run = (height: number) => paginate('a\na\na\na\na\na', { ...page, height }, glyphs, defaults)
    .flatMap(sheet => sheet.lines.map((line, i) => [line, sheet.motion[i](9)]))
  expect(run(70)).toEqual(run(130))
  expect(run(70)[0]).not.toEqual(run(70)[3])
})
