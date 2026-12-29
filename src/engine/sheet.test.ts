import { expect, test } from 'vitest'
import { cells, crop, isolateInk, markers, projection, readCell } from './sheet'

test('all 101 unique printable labels stay inside the marker rectangle', () => {
  expect(new Set(cells.map(c => c.character)).size).toBe(101)
  for (const cell of cells) {
    expect(cell.x + crop.x + crop.width).toBeLessThan(markers[1].x)
    expect(cell.y + crop.y + crop.height).toBeLessThan(markers[2].y)
  }
})

test('maps all markers and crossing diagonals under perspective', () => {
  const points = [{x: 10,y: 0}, {x: 110,y: 0}, {x: 90,y: 90}, {x: 30,y: 90}]
  const project = projection(points)
  markers.forEach(({x, y}, i) => {
    expect(project(x, y).x).toBeCloseTo(points[i].x)
    expect(project(x, y).y).toBeCloseTo(points[i].y)
  })
  expect(project(105, 148.5).y).toBeCloseTo(56.25)
  expect(() => projection([points[0], points[2], points[1], points[3]])).toThrow()
  expect(() => projection(Array(4).fill(points[0]))).toThrow()
})

test('removes a pale guide and gradient shadow but keeps blue strokes with transparent surroundings', () => {
  const data = new Uint8ClampedArray(80 * 80 * 4)
  for (let i = 0; i < 6400; i++) {
    const paper = 165 + i % 80 - (Math.floor(i / 80) === 60 ? 22 : 0)
    data.set([paper, paper, paper, 255], i * 4)
  }
  expect(isolateInk({ width: 80, height: 80, data })).toBeNull()
  for (let y = 20; y < 62; y++) {
    for (let x = 20; x < 26; x++) data.set([15, 20, 90, 255], (80*y+x)*4)
  }
  const ink = isolateInk({ width: 80, height: 80, data })!
  expect(ink.width).toBe(6)
  expect(ink.data[3]).toBe(0)
  expect([...ink.data.slice(480, 484)]).toEqual([15, 20, 90, 255])
})

test('samples only the writing area, excluding the label and adjacent cells', () => {
  const photo = { width: 420, height: 594, data: new Uint8ClampedArray(420*594*4).fill(255) }
  const project = projection(markers.map(p => ({x: p.x*2, y: p.y*2})))
  for (const y of [51, 72]) {
    const offset = (y*420+44)*4
    photo.data.fill(0, offset, offset+16)
  }
  expect(readCell(photo, project, cells[0])?.width).toBe(20)
  expect(readCell(photo, project, cells[1])).toBeNull()
  photo.data.fill(255, 72*420*4)
  expect(readCell(photo, project, cells[0])).toBeNull()
})
