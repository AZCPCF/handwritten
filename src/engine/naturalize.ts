import type { Glyph, NaturalizeConfig, PageConfig } from './types'

export const limits = {
  rotation: 4, scale: 6, verticalJitter: 2, baselineDrift: 2,
  letterSpacing: 15, wordSpacing: 20, inkVariation: 12, lineSlant: 1,
}

export const defaults: NaturalizeConfig = {
  enabled: true, seed: 2026,
  rotation: 1.5, scale: 2, verticalJitter: .7, baselineDrift: .7,
  letterSpacing: 5, wordSpacing: 7, inkVariation: 4, lineSlant: .3,
}

// A fresh sequence per render. Line motion uses its own stream so adding a
// character at the end of the page cannot change earlier lines.
export function sequence(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

type Sample = Glyph<ImageBitmap>
const radians = Math.PI / 180

export function createWriter(glyphs: Iterable<Sample>, size: number, config: NaturalizeConfig) {
  const groups = new Map<string, Sample[]>()
  let handwritten = false
  for (const glyph of glyphs) {
    if (glyph.form !== 'isolated') continue
    const group = groups.get(glyph.character) ?? []
    if (glyph.source === 'sheet') handwritten = true
    if (group.length && group[0].source !== glyph.source) {
      if (group[0].source === 'sheet') continue
      group.length = 0
    }
    group.push(glyph)
    groups.set(glyph.character, group)
  }
  for (const group of groups.values()) group.sort((a, b) => a.variant - b.variant)

  const previous = new Map<string, number>()
  const random = sequence(config.seed)
  const vary = (amount: number) => config.enabled ? (random() * 2 - 1) * amount : 0
  return (char: string) => {
    const group = groups.get(char) ?? groups.get('?')
    if (!group) return { char, advance: 0 }
    let index = 0
    if (config.enabled && group.length > 1) {
      const last = previous.get(group[0].character)
      index = Math.floor(random() * (group.length - Number(last !== undefined)))
      if (last !== undefined && index >= last) index++
      previous.set(group[0].character, index)
    }
    const glyph = group[index]
    const space = char === ' '
    const scale = 1 + vary(config.scale) / 100
    const angle = vary(config.rotation) * radians
    const jitter = vary(config.verticalJitter)
    const ink = config.enabled ? config.inkVariation / 100 : 0
    // Center the signed variation below full coverage to avoid clipping darker samples.
    const opacity = (1 + vary(ink)) / (1 + ink)
    const spacing = 1 + vary(space ? config.wordSpacing : config.letterSpacing) / 100
    const width = glyph.width * scale
    const height = glyph.height * scale
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle))
    const halfWidth = (width * cos + height * sin) / 2
    const halfHeight = (height * cos + width * sin) / 2
    const nominal = space && handwritten ? size * .5 : glyph.advanceWidth
    let advance = nominal * (space ? 1 : scale) * spacing
    let center = glyph.offsetX + glyph.width / 2
    if (config.enabled && !space) {
      // Reserve the rotated footprint before wrapping and distributing gaps.
      advance = Math.max(advance, halfWidth * 2 + .25)
      center = advance / 2
    }
    return { char, advance, mark: {
      glyph, angle, jitter, opacity, center, width, height, halfHeight,
      centerY: (glyph.height / 2 - glyph.baseline) * scale,
    } }
  }
}

export function lineMotion(page: PageConfig, config: NaturalizeConfig) {
  const random = sequence(config.seed ^ 0x9e3779b9)
  return () => {
    const slope = Math.tan((random() * 2 - 1) * config.lineSlant * radians)
    const phase = random() * 2 * Math.PI
    return (x: number) => slope * (x - page.width / 2)
      + config.baselineDrift * Math.sin(phase + x / (page.fontSize * 2.5))
  }
}
