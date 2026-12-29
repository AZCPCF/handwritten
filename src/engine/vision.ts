import { assignBoxes, type Box, type PlainPage } from './plain'
import { projection, type Pixels, type Point } from './sheet'

type CV = typeof import('@techstark/opencv-js')

// Release WebAssembly allocations even when OpenCV rejects an image.
function usingMats<T>(work: (keep: <M extends { delete(): void }>(mat: M) => M) => T) {
  const allocations: { delete(): void }[] = []
  try {
    return work(mat => {
      allocations.push(mat)
      return mat
    })
  } finally {
    allocations.reverse().forEach(mat => mat.delete())
  }
}

export function detectPaper(cv: CV, photo: Pixels) {
  return usingMats(keep => {
    const src = keep(cv.matFromArray(photo.height, photo.width, cv.CV_8UC4, photo.data))
    const gray = keep(new cv.Mat())
    const factor = Math.min(1, 900 / Math.max(photo.width, photo.height))
    cv.resize(src, gray, new cv.Size(0, 0), factor, factor, cv.INTER_AREA)
    cv.cvtColor(gray, gray, cv.COLOR_RGBA2GRAY)
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0)
    cv.threshold(gray, gray, 0, 255, cv.THRESH_BINARY | cv.THRESH_OTSU)
    const contours = keep(new cv.MatVector())
    const hierarchy = keep(new cv.Mat())
    cv.findContours(gray, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    const poly = keep(new cv.Mat())
    let largest = gray.rows * gray.cols * .18
    let best: Point[] | undefined
    for (let i = 0; i < contours.size(); i++) {
      const curve = contours.get(i)
      try {
        const area = cv.contourArea(curve)
        if (area <= largest) continue
        cv.approxPolyDP(curve, poly, .025 * cv.arcLength(curve, true), true)
        if (poly.rows !== 4 || !cv.isContourConvex(poly)) continue
        const points = Array.from({ length: 4 }, (_, j) => ({
          x: Math.min(photo.width - 1, poly.data32S[2*j] / factor),
          y: Math.min(photo.height - 1, poly.data32S[2*j+1] / factor),
        })).sort((a, b) => a.y - b.y)
        const byX = (a: Point, b: Point) => a.x - b.x
        best = [...points.slice(0, 2).sort(byX), ...points.slice(2).sort(byX).reverse()]
        largest = area
      } finally {
        curve.delete()
      }
    }
    return best
  })
}

export function scanPaper(cv: CV, photo: Pixels, points: Point[]): PlainPage {
  projection(points) // Reject crossed or degenerate corners before warping.
  return usingMats(keep => {
    const width = 1400, height = 1980
    const src = keep(cv.matFromArray(photo.height, photo.width, cv.CV_8UC4, photo.data))
    const from = keep(cv.matFromArray(4, 1, cv.CV_32FC2, points.flatMap(p => [p.x, p.y])))
    const to = keep(cv.matFromArray(4, 1, cv.CV_32FC2, [0,0,width-1,0,width-1,height-1,0,height-1]))
    const transform = keep(cv.getPerspectiveTransform(from, to))
    const paper = keep(new cv.Mat())
    cv.warpPerspective(src, paper, transform, new cv.Size(width, height))
    const mask = keep(new cv.Mat())
    cv.cvtColor(paper, mask, cv.COLOR_RGBA2GRAY)
    cv.GaussianBlur(mask, mask, new cv.Size(3, 3), 0)
    cv.adaptiveThreshold(mask, mask, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 51, 24)
    const labels = keep(new cv.Mat()), stats = keep(new cv.Mat()), centers = keep(new cv.Mat())
    const count = cv.connectedComponentsWithStats(mask, labels, stats, centers)
    const valid = new Uint8Array(count)
    const parts: Box[] = []
    const values = stats.data32S
    for (let i = 1; i < count; i++) {
      const [x,y,w,h,area] = values.subarray(i*5, i*5+5)
      if (area < 12 || x < 10 || y < 10 || x+w > width-10 || y+h > height-10) continue
      if (w > width * .45 || h > height * .32) continue
      valid[i] = 1
      parts.push({ x, y, width: w, height: h })
    }
    if (!parts.length) throw new Error('No ink found. Check the corners and use darker ink.')
    if (parts.length > 3000) throw new Error('Too much noise. Use plain paper in even light.')
    const data = new Uint8ClampedArray(paper.data)
    const ids = labels.data32S
    for (let i = 0; i < ids.length; i++) data[i*4+3] = valid[ids[i]] ? 255 : 0
    return { width, height, data, ...assignBoxes(parts, width, height) }
  })
}
