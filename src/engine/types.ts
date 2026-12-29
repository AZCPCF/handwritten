export interface PageConfig {
  width: number
  height: number
  margin: number
  fontFamily: string
  fontSize: number
  lineHeight: number
  direction: 'ltr' | 'rtl'
}

export interface GlyphId {
  character: string
  form: 'isolated' | 'initial' | 'medial' | 'final'
  variant: number
}

export interface Glyph<Image = Blob> extends GlyphId {
  source?: 'sheet'
  image: Image
  width: number
  height: number
  baseline: number
  advanceWidth: number
  offsetX: number
}

export function glyphKey({ character, form, variant }: GlyphId) {
  return JSON.stringify([character, form, variant])
}
