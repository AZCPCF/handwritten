import cvUrl from '@techstark/opencv-js/dist/opencv.js?url'
import { characters, cutInk, type PlainPage } from '../engine/plain'
import type { Glyph } from '../engine/types'

type CV = typeof import('@techstark/opencv-js')
let runtime: Promise<CV> | undefined

// Load the bundled UMD asset only for plain-paper imports.
export function openCV() {
  if (!runtime) {
    runtime = new Promise<CV>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = cvUrl
      script.onload = () => {
        const cv = window.cv
        if (cv) resolve(cv)
        else reject(new Error('OpenCV could not start.'))
      }
      script.onerror = () => reject(new Error('Could not load OpenCV. Please retry.'))
      document.head.appendChild(script)
    }).catch(error => {
      runtime = undefined
      throw error
    })
  }
  return runtime
}

export async function encodePlain(page: PlainPage, variant: number) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const glyphs: Glyph[] = []
  const scale = .3
  for (const [i, box] of page.boxes.entries()) {
    if (!box) continue
    const ink = cutInk(page, box)
    if (!ink) continue
    canvas.width = ink.width
    canvas.height = ink.height
    ctx.putImageData(new ImageData(ink.data, ink.width, ink.height), 0, 0)
    const image = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not encode the letter.')))
    })
    const character = characters[i]
    const height = ink.height * scale
    const baseline = /['"]/.test(character) ? 18 : /[gpqy,;]/.test(character) ? height * .77 : height
    glyphs.push({
      character, form: 'isolated', source: 'sheet', variant, image,
      width: ink.width * scale, height, baseline, advanceWidth: ink.width * scale + 2, offsetX: 1,
    })
  }
  return glyphs
}
