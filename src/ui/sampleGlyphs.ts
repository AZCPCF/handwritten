import { glyphKey, type Glyph, type GlyphId, type PageConfig } from '../engine/types'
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

export async function loadGlyphs(page: PageConfig) {
  const store = await openGlyphStore()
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
    const glyphs = new Map<string, Glyph<ImageBitmap>>()
    await Promise.all(records.map(async record => {
      glyphs.set(glyphKey(record), { ...record, image: await createImageBitmap(record.image) })
    }))
    return glyphs
  } finally {
    store.close()
  }
}
