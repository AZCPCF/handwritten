import { expect, test } from 'vitest'
import { filename, sizes, withDensity } from './export'

test('keeps archive entries flat and normalizes extensions', () => {
  expect(filename(' My letter.PDF ')).toBe('My letter')
  expect(filename('../draft\\page')).not.toMatch(/[\\/]/)
  expect(filename('...')).toBe('Handwriting')
})

test.each([96, 150, 300] as const)('sets a single print density at %i DPI', async dpi => {
  const { width, height } = sizes[dpi]
  expect(Math.abs(width / dpi * 25.4 - 210)).toBeLessThan(.15)
  expect(Math.abs(height / dpi * 25.4 - 297)).toBeLessThan(.15)
  const stub = new Blob([new Uint8Array(33), new Uint8Array(4), 'IDAT'])
  const png = await withDensity(await withDensity(stub, 96), dpi)
  expect(png.size).toBe(stub.size + 21)
  const data = new DataView(await png.arrayBuffer())
  expect(data.getUint32(37)).toBe(0x70485973)
  expect(data.getUint32(41)).toBe(Math.round(dpi / .0254))
  expect(data.getUint32(45)).toBe(data.getUint32(41))
  expect(data.getUint8(49)).toBe(1)
  expect(data.getUint32(58)).toBe(0x49444154)
})
