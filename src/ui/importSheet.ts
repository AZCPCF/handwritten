import { cells, crop, density, projection, readCell, type Pixels, type Point } from '../engine/sheet'
import type { Glyph } from '../engine/types'

export async function readPhoto(file: File) {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 3200 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    bitmap.close()
  }
}

export async function extract(photo: Pixels, points: Point[], variant: number) {
  const project = projection(points)
  const records: Glyph[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  // Keep the full PNG and use one fixed paper scale for every sample.
  const scale = 2 / density
  for (const cell of cells) {
    const ink = readCell(photo, project, cell)
    if (!ink) continue
    canvas.width = ink.width
    canvas.height = ink.height
    ctx.putImageData(new ImageData(ink.data, ink.width, ink.height), 0, 0)
    const image = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not encode the sheet.')))
    })
    records.push({
      character: cell.character, variant, form: 'isolated', source: 'sheet', image,
      width: ink.width * scale, height: ink.height * scale,
      baseline: crop.baseline * density * scale, advanceWidth: ink.width * scale + 2, offsetX: 1,
    })
  }
  return records
}
