export type Point = { x: number, y: number }
export type Pixels = { width: number, height: number, data: Uint8ClampedArray }

// All paper coordinates are in millimetres. Marker centres run clockwise from top left.
export const markers = [{ x: 12, y: 12 }, { x: 198, y: 12 }, { x: 198, y: 285 }, { x: 12, y: 285 }]
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const punctuation = Array.from({ length: 94 }, (_, i) => String.fromCharCode(i + 33))
  .filter(char => !alphabet.includes(char)).join('')
export const cells = [...alphabet + punctuation + '‘’“”–—…'].map((character, i) => ({
  character, x: 15 + i % 10 * 18, y: 23 + Math.floor(i / 10) * 23,
}))
export const crop = { x: 1.5, y: 5.5, width: 15, height: 16, baseline: 11.5 }
export const density = 10

// Project a unit square onto a convex quadrilateral, then convert mm to unit coordinates.
export function projection(points: Point[]) {
  if (points.length !== 4 || points.some((p, i) => {
    const q = points[(i + 1) % 4]
    const r = points[(i + 2) % 4]
    return !((q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) > 1)
  })) throw new Error('Place the four points clockwise, starting at the top left.')

  const [a, b, c, d] = points
  const dx = a.x - b.x + c.x - d.x
  const dy = a.y - b.y + c.y - d.y
  const det = (b.x - c.x) * (d.y - c.y) - (d.x - c.x) * (b.y - c.y)
  const g = (dx * (d.y - c.y) - dy * (d.x - c.x)) / det
  const h = (dy * (b.x - c.x) - dx * (b.y - c.y)) / det
  return (x: number, y: number) => {
    const u = (x - markers[0].x) / (markers[1].x - markers[0].x)
    const v = (y - markers[0].y) / (markers[3].y - markers[0].y)
    const w = 1 + g * u + h * v
    return {
      x: (a.x * (1 - u - v) + b.x * (1 + g) * u + d.x * (1 + h) * v) / w,
      y: (a.y * (1 - u - v) + b.y * (1 + g) * u + d.y * (1 + h) * v) / w,
    }
  }
}

export function readCell(photo: Pixels, project: ReturnType<typeof projection>, cell: Point) {
  const width = crop.width * density
  const height = crop.height * density
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = project(cell.x + crop.x + (x + .5) / density, cell.y + crop.y + (y + .5) / density)
      const src = (Math.floor(p.y) * photo.width + Math.floor(p.x)) * 4
      const dst = (y * width + x) * 4
      for (let k = 0; k < 3; k++) data[dst + k] = photo.data[src + k]
    }
  }
  return isolateInk({ width, height, data })
}

// Estimate local paper brightness with a summed-area table. The light dashed
// guides fall below the contrast threshold even under gradual shadows.
export function isolateInk({ data, width, height }: Pixels) {
  const stride = width + 1
  const sums = new Float64Array(stride * (height + 1))
  const light = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      light[i] = (data[4*i] + 2 * data[4*i+1] + data[4*i+2]) / 4
      row += light[i]
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row
    }
  }
  let left = width, right = -1, count = 0
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - 18) * stride
    const bottom = Math.min(height, y + 19) * stride
    for (let x = 0; x < width; x++) {
      const l = Math.max(0, x - 18), r = Math.min(width, x + 19)
      const total = sums[bottom+r] - sums[bottom+l] - sums[top+r] + sums[top+l]
      const paper = total * stride / ((bottom - top) * (r - l))
      const i = y * width + x
      const contrast = 1 - light[i] / Math.max(1, paper)
      data[4*i+3] = (contrast - .22) * 900
      if (data[4*i+3] > 40) {
        count++
        left = Math.min(left, x)
        right = Math.max(right, x)
      }
    }
  }
  if (count < 10) return null
  const trimmed = right - left + 1
  const ink = new Uint8ClampedArray(trimmed * height * 4)
  for (let y = 0; y < height; y++) {
    const start = (y * width + left) * 4
    ink.set(data.subarray(start, start + trimmed * 4), y * trimmed * 4)
  }
  return { data: ink, width: trimmed, height }
}
