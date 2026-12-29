import type { Pixels } from './sheet'

// Heights are relative to the requested font size. The baseline is the
// distance from the ink's top edge to the writing line, including for quotes.
function verticalMetrics(char: string): [height: number, baseline: number] {
  if (/[A-Z0-9!?]/.test(char)) return [.9, .9]
  if (/[bdfhkl]/.test(char)) return [.9, .9]
  if (char === 'i') return [.84, .84]
  if (char === 'j') return [1.08, .84]
  if (char === 't') return [.78, .78]
  if (/[gpqy]/.test(char)) return [.93, .66]
  if (/[a-z]/.test(char)) return [.66, .66]
  if (/['"‘’“”`]/.test(char)) return [.26, .92]
  if (/[.…]/.test(char)) return [.14, .14]
  if (char === ',') return [.27, .14]
  if (char === ':') return [.61, .61]
  if (char === ';') return [.74, .61]
  if (/[-–—]/.test(char)) return [.1, .41]
  if (char === '_') return [.08, -.04]
  if (/[+=~]/.test(char)) return [.52, .62]
  if ('(){}[]|'.includes(char)) return [1.05, .88]
  return [.85, .85]
}

function inkBounds({ width, height, data }: Pixels) {
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 32) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left) return null
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

export function normalizeGlyph(char: string, pixels: Pixels, size: number) {
  const box = inkBounds(pixels)
  if (!box) return null
  const [heightEm, baselineEm] = verticalMetrics(char)
  const scale = Math.min(size * heightEm / box.height, size * 1.25 / box.width)
  const inkWidth = box.width * scale
  const inkHeight = box.height * scale
  const gap = size * (/[.,:;!?'"]/.test(char) ? .08 : .12)

  // Spread a small fraction of each stroke into its neighbours before
  // downsampling. Keep a transparent border so edge strokes can grow too.
  const width = box.width + 2, height = box.height + 2
  const data = new Uint8ClampedArray(width * height * 4)
  const spread = Math.min(1, .36 / scale)
  const neighbours = [0, -4, 4, -4 * width, 4 * width]
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const src = ((box.top + y) * pixels.width + box.left + x) * 4
      const alpha = pixels.data[src + 3]
      if (!alpha) continue
      const center = ((y + 1) * width + x + 1) * 4
      for (const delta of neighbours) {
        const dst = center + delta
        const coverage = alpha * (delta === 0 ? 1 : spread)
        if (coverage < data[dst + 3] || (coverage === data[dst + 3] && delta !== 0)) continue
        for (let channel = 0; channel < 3; channel++) {
          data[dst + channel] = pixels.data[src + channel] * .46
        }
        data[dst + 3] = coverage
      }
    }
  }

  return {
    pixels: { data, width, height },
    metrics: {
      width: width * scale,
      height: height * scale,
      baseline: inkHeight + (baselineEm - heightEm) * size + scale,
      offsetX: gap / 2 - scale,
      advanceWidth: inkWidth + gap,
    },
  }
}
