import type { Glyph, GlyphId } from '../engine/types'

export function openGlyphStore(name = 'handwritten'): Promise<GlyphStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('glyphs', {
        keyPath: ['character', 'form', 'variant'],
      })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      resolve(new GlyphStore(db))
    }
  })
}

class GlyphStore {
  constructor(private readonly db: IDBDatabase) {}

  private run<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => T): Promise<T> {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('glyphs', mode)
      transaction.onabort = () => reject(transaction.error)
      try {
        const result = operation(transaction.objectStore('glyphs'))
        transaction.oncomplete = () => resolve(result)
      } catch (error) {
        transaction.abort()
        reject(error)
      }
    })
  }

  async all(): Promise<Glyph[]> {
    return (await this.run('readonly', store => store.getAll())).result
  }

  async get({ character, form, variant }: GlyphId): Promise<Glyph | undefined> {
    return (await this.run('readonly', store => store.get([character, form, variant]))).result
  }

  put(glyph: Glyph) {
    return this.run('readwrite', store => { store.put(glyph) })
  }

  putAll(glyphs: Glyph[]) {
    return this.run('readwrite', store => {
      for (const glyph of glyphs) store.put(glyph)
    })
  }

  delete({ character, form, variant }: GlyphId) {
    return this.run('readwrite', store => { store.delete([character, form, variant]) })
  }

  // Another tab may have populated the same keys during image generation.
  addMissing(glyphs: Glyph[]) {
    return this.run('readwrite', store => {
      for (const glyph of glyphs) {
        const request = store.getKey([glyph.character, glyph.form, glyph.variant])
        request.onsuccess = () => {
          if (request.result === undefined) store.add(glyph)
        }
      }
    })
  }

  close() {
    this.db.close()
  }
}
