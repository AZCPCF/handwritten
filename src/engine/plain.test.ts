import { expect, test } from 'vitest'
// The UMD package exports an initialization promise in Node.
declare const require: (name: '@techstark/opencv-js') => Promise<typeof import('@techstark/opencv-js')>
import { assignBoxes, characters, cutInk, rows, type Box } from './plain'
import { detectPaper, scanPaper } from './vision'

const parts: Box[] = rows.flatMap((row, i) => [...row].map((_, j) =>
  ({ x: 80 + 130*j, y: 120 + 220*i, width: 40, height: 70 })))

test('maps rows independently and joins separated dots and strokes', () => {
  const extra = [{ x: 80, y: 99, width: 9, height: 9 }, { x: 135, y: 143, width: 6, height: 8 }]
  const result = assignBoxes([...parts.slice(0, 9), ...parts.slice(10), ...extra], 1400, 1980)
  expect(result.counts).toEqual([9,10,6,10,10,6,10,10])
  expect(result.boxes[0]).toEqual({ x: 80, y: 99, width: 61, height: 91 })
  expect(result.boxes[9]).toBeNull()
  expect(result.boxes[characters.indexOf('K')]).toEqual(parts[10])
})

test('manual selection removes empty margins and preserves ink color', () => {
  const page = { width: 5, height: 5, data: new Uint8ClampedArray(100) }
  const box = { x: 0, y: 0, width: 5, height: 5 }
  expect(cutInk(page, box)).toBeNull()
  page.data.set([12,30,84,255], 48)
  expect(cutInk(page, box)).toEqual({ x: 2, y: 2, width: 1, height: 1, data: new Uint8ClampedArray([12,30,84,255]) })
})

test('OpenCV detects a tilted page, rectifies it and isolates all eight rows in a gradient', async () => {
  const cv = await require('@techstark/opencv-js')
  const width = 840, height = 1100
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < 990; y++) {
    for (let x = 0; x < 700; x++) {
      const index = ((y+45)*width + 35+x+Math.floor(y/15))*4
      const shade = 180 + Math.floor(x/10)
      data.set([shade,shade,shade,255],index)
    }
  }
  for (const box of parts) {
    for (let y = box.y/2; y < (box.y + box.height)/2; y++) {
      for (let x = box.x/2; x < box.x/2 + 5; x++) {
        data.set([20,30,90,255],((y+45)*width + 35+x+Math.floor(y/15))*4)
      }
    }
  }
  const photo = { width, height, data }
  const points = detectPaper(cv, photo)!
  expect(points).toHaveLength(4)
  expect(Math.abs(points[0].x-35)).toBeLessThan(6)
  const page = scanPaper(cv, photo, points)
  expect(page.counts).toEqual(rows.map(row => row.length))
  expect(page.boxes.filter(Boolean)).toHaveLength(72)
  expect(page.data[3]).toBe(0)
  expect(() => scanPaper(cv, { ...photo, data: data.fill(255) }, points)).toThrow('No ink')
})
