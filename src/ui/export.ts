import { Zip, ZipPassThrough } from 'fflate'
import { PDFDocument, PageSizes } from 'pdf-lib'
import { createPageRenderer, type Sheet } from '../engine/render'
import type { PaperConfig } from '../engine/paper'
import type { NaturalizeConfig, PageConfig } from '../engine/types'

export const sizes = {
  96: { width: 794, height: 1123 },
  150: { width: 1240, height: 1754 },
  300: { width: 2480, height: 3508 },
}

export interface Job {
  sheets: Sheet[]
  page: PageConfig
  paper: PaperConfig
  config: NaturalizeConfig
}

export interface Options {
  format: 'png' | 'pdf'
  dpi: keyof typeof sizes
  name: string
  all: boolean
}

export function filename(name: string) {
  return name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim()
    .replace(/\.(png|zip|pdf)$/i, '').replace(/[. ]+$/, '').slice(0, 80) || 'Handwriting'
}

// Canvas encoders default to 96 dpi. Replace or insert PNG's physical pixel size.
export async function withDensity(blob: Blob, dpi: number) {
  const chunk = new Uint8Array(21)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, 9)
  chunk.set([112, 72, 89, 115], 4)
  const ppm = Math.round(dpi / .0254)
  view.setUint32(8, ppm)
  view.setUint32(12, ppm)
  chunk[16] = 1
  let crc = -1
  for (const byte of chunk.subarray(4, 17)) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  view.setUint32(17, ~crc)
  const header = new DataView(await blob.slice(0, 65536).arrayBuffer())
  let offset = 33
  let skip = 0
  while (offset + 8 <= header.byteLength) {
    const type = header.getUint32(offset + 4)
    if (type === 0x70485973) { skip = 21; break }
    if (type === 0x49444154) break
    offset += 12 + header.getUint32(offset)
  }
  return new Blob([blob.slice(0, offset), chunk, blob.slice(offset + skip)], { type: 'image/png' })
}

function encode(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(Error('Encoding failed')), type, .97))
}

export async function exportFile(job: Job, current: number, options: Options,
  progress: (done: number, total: number) => void) {
  const { sheets, page, config, paper } = job
  const selected = options.all ? sheets : [sheets[current]]
  const output = sizes[options.dpi]
  const name = filename(options.name)
  const pdf = options.format === 'pdf' ? await PDFDocument.create() : null
  const parts: Blob[] = []
  const zip = !pdf && selected.length > 1 ? new Zip((error, bytes) => {
    if (error) throw error
    parts.push(new Blob([new Uint8Array(bytes)]))
  }) : null
  const layer = () => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw Error('Canvas unavailable')
    return ctx
  }
  const background = layer(), ink = layer(), target = layer()
  const render = createPageRenderer(background, ink)
  const { canvas } = target
  canvas.width = output.width
  canvas.height = output.height
  try {
    for (const [index, sheet] of selected.entries()) {
      progress(index + 1, selected.length)
      await new Promise(resolve => setTimeout(resolve, 0))
      render(target, sheet, page, config, paper, output)
      if (pdf) {
        const image = await pdf.embedJpg(await (await encode(canvas, 'image/jpeg')).arrayBuffer())
        const leaf = pdf.addPage(PageSizes.A4)
        leaf.drawImage(image, leaf.getSize())
      } else {
        const png = await withDensity(await encode(canvas, 'image/png'), options.dpi)
        if (!zip) return { blob: png, name: name + '.png' }
        const file = new ZipPassThrough(name + '-' + String(index + 1).padStart(3, '0') + '.png')
        zip.add(file)
        file.push(new Uint8Array(await png.arrayBuffer()), true)
      }
    }
    if (pdf) {
      const data = await pdf.save()
      return { blob: new Blob([new Uint8Array(data)], { type: 'application/pdf' }), name: name + '.pdf' }
    }
    zip?.end()
    return { blob: new Blob(parts, { type: 'application/zip' }), name: name + '.zip' }
  } finally {
    for (const layer of [target, ink, background]) layer.canvas.width = 0
  }
}
