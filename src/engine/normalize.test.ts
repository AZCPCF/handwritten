import { expect, test } from 'vitest'
import { normalizeGlyph } from './normalize'

function stroke(width = 10, height = 20, padding = 0) {
  const stride = width + 2 * padding
  const rows = height + 2 * padding
  const data = new Uint8ClampedArray(stride * rows * 4)
  for (let y = padding; y < height + padding; y++) {
    for (let x = padding; x < width + padding; x++) {
      data.set([90, 100, 160, 255], (y * stride + x) * 4)
    }
  }
  return { width: stride, height: rows, data }
}

test('removes transparent paper margins without distorting ink', () => {
  const result = normalizeGlyph('A', stroke(), 24)!
  expect(normalizeGlyph('A', stroke(10, 20, 7), 24)).toEqual(result)
  expect(result.metrics.width / result.metrics.height).toBeCloseTo(12 / 22)
  expect(result.metrics.advanceWidth).toBeCloseTo(result.metrics.width + 2 * result.metrics.offsetX)
})

test('increases contrast and stroke coverage without changing source pixels', () => {
  const source = stroke(10, 90)
  const original = source.data.slice()
  const result = normalizeGlyph('H', source, 24)!
  const { data, width } = result.pixels
  const center = 4 * (width + 1)
  expect(data[center + 2]).toBeLessThan(160)
  expect(data[center + 2]).toBeGreaterThan(data[center])
  expect(data[center - 1]).toBeGreaterThan(0)
  expect(data[3]).toBe(0)
  expect(normalizeGlyph('H', source, 24)).toEqual(result)
  expect(source.data).toEqual(original)
})

test('keeps the detached dot and transparent gap in a dotted letter', () => {
  const source = stroke(4, 24)
  source.data.fill(0, 4 * 4 * 4, 10 * 4 * 4)
  const { pixels } = normalizeGlyph('i', source, 24)!
  const alpha = (row: number) => pixels.data[(row * pixels.width + 2) * 4 + 3]
  expect(alpha(2)).toBe(255)
  expect(alpha(7)).toBe(0)
  expect(alpha(14)).toBe(255)
  source.data.fill(0)
  expect(normalizeGlyph('i', source, 24)).toBeNull()
})

test('aligns x-height, descenders, capitals, digits and punctuation', () => {
  const metrics = (char: string) => normalizeGlyph(char, stroke(), 24)!.metrics
  const drop = (char: string) => metrics(char).height - metrics(char).baseline
  expect(metrics('A').height).toBeCloseTo(metrics('9').height)
  expect(metrics('h').height).toBeGreaterThan(metrics('a').height)
  expect(drop('g')).toBeGreaterThan(6)
  expect(drop('j')).toBeGreaterThan(5)
  expect(drop(',')).toBeGreaterThan(drop('.'))
  expect(drop('"')).toBeLessThan(-14)
  expect(drop('-')).toBeLessThan(-6)
})
