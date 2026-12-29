import type { Pixels } from './sheet'

export const rows = ['ABCDEFGHIJ', 'KLMNOPQRST', 'UVWXYZ', 'abcdefghij', 'klmnopqrst', 'uvwxyz', '0123456789', `.,!?:;'"-+`]
export const characters = rows.join('')
export interface Box { x: number, y: number, width: number, height: number }
export interface PlainPage extends Pixels {
  data: Uint8ClampedArray<ArrayBuffer>
  boxes: (Box | null)[]
  counts: number[]
}

function bounds(parts: Box[]): Box {
  const x = Math.min(...parts.map(p => p.x))
  const y = Math.min(...parts.map(p => p.y))
  return {
    x, y,
    width: Math.max(...parts.map(p => p.x + p.width)) - x,
    height: Math.max(...parts.map(p => p.y + p.height)) - y,
  }
}

// Group overlapping projections, then join nearby fragments (dots, crossbars,
// quotation marks). Never split a continuous stroke to force an expected count.
function groups(parts: Box[], axis: 'x' | 'y', expected: number, gap: number) {
  const size = axis === 'x' ? 'width' : 'height'
  const sorted = [...parts].sort((a, b) => a[axis] - b[axis])
  let edge = -Infinity
  const gaps = sorted.map((box, i) => {
    const distance = box[axis] - edge
    edge = Math.max(edge, box[axis] + box[size])
    return { i, distance }
  })
  const breaks = gaps.filter(g => g.distance > gap).sort((a, b) => b.distance - a.distance)
  const typical = breaks[Math.floor(expected / 2)]?.distance ?? 0
  const cutoff = Math.max(gap, typical * .28)
  const result: Box[][] = []
  for (const { i, distance } of gaps) {
    if (distance > cutoff) result.push([])
    result[result.length - 1].push(sorted[i])
  }
  return result
}

export function assignBoxes(parts: Box[], width: number, height: number) {
  const lines = groups(parts, 'y', rows.length, height * .009)
  const detected = lines.map((line, i) =>
    groups(line, 'x', rows[i]?.length ?? 10, width * .006).map(bounds))
  const boxes = rows.flatMap((row, i) => [...row].map((_, j) => detected[i]?.[j] ?? null))
  return { boxes, counts: detected.map(line => line.length) }
}

// A corrected rectangle may include white space. Trim it to the actual mask.
export function cutInk(page: Pixels, region: Box) {
  let left = page.width, right = -1, top = page.height, bottom = -1
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      if (!page.data[(y * page.width + x) * 4 + 3]) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left) return null
  const width = right - left + 1, height = bottom - top + 1
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const start = ((y + top) * page.width + left) * 4
    data.set(page.data.subarray(start, start + width * 4), y * width * 4)
  }
  return { x: left, y: top, data, width, height }
}
