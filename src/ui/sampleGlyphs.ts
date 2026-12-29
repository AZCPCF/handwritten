import { glyphKey, type Glyph, type GlyphId, type PageConfig } from '../engine/types'
import { normalizeGlyph } from '../engine/normalize'
import { openGlyphStore } from '../store/glyphs'

const characters = Array.from({ length: 95 }, (_, i) => String.fromCharCode(i + 32))
characters.push(...'‘’“”–—…')

async function generate(id: GlyphId, page: PageConfig): Promise<Glyph> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  const font = `${page.fontSize}px ${page.fontFamily}`
  ctx.font = font
  const metrics = ctx.measureText(id.character)
  // Include overhanging ink without changing the horizontal advance.
  const offsetX = -Math.ceil(Math.max(0, metrics.actualBoundingBoxLeft)) - 1
  const baseline = Math.ceil(Math.max(0, metrics.actualBoundingBoxAscent)) + 1
  canvas.width = Math.ceil(Math.max(metrics.width, metrics.actualBoundingBoxRight)) - offsetX + 1
  canvas.height = baseline + Math.ceil(Math.max(0, metrics.actualBoundingBoxDescent)) + 1
  ctx.font = font
  ctx.fillText(id.character, -offsetX, baseline)
  const image = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')))
  })
  return {
    ...id, image, offsetX, baseline, advanceWidth: metrics.width,
    width: canvas.width, height: canvas.height,
  }
}

// Only prepare the in-memory rendering copy. The stored PNG stays at capture resolution.
async function prepare(record: Glyph, size: number, ctx: CanvasRenderingContext2D) {
  const image = await createImageBitmap(record.image)
  if (record.source !== 'sheet') return { ...record, image }
  try {
    ctx.canvas.width = image.width
    ctx.canvas.height = image.height
    ctx.drawImage(image, 0, 0)
    const source = ctx.getImageData(0, 0, image.width, image.height)
    const result = normalizeGlyph(record.character, source, size)
    if (!result) return null
    const { data, width, height } = result.pixels
    return { ...record, ...result.metrics, image: await createImageBitmap(new ImageData(data, width, height)) }
  } finally {
    image.close()
  }
}

export async function loadGlyphs(page: PageConfig) {
  const store = await openGlyphStore()
  const glyphs = new Map<string, Glyph<ImageBitmap>>()
  try {
    let records = await store.all()
    const keys = new Set(records.map(glyphKey))
    const missing = characters
      .map((character): GlyphId => ({ character, form: 'isolated', variant: 0 }))
      .filter(id => !keys.has(glyphKey(id)))
    if (missing.length) {
      await store.addMissing(await Promise.all(missing.map(id => generate(id, page))))
      records = await store.all()
    }
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Canvas 2D unavailable')
    for (const record of records) {
      const glyph = await prepare(record, page.fontSize, ctx)
      if (glyph) glyphs.set(glyphKey(record), glyph)
    }
    return glyphs
  } catch (error) {
    glyphs.forEach(glyph => glyph.image.close())
    throw error
  } finally {
    store.close()
  }
}
