import { useEffect, useRef, useState } from 'react'
import { loadGlyphs } from './sampleGlyphs'
import { renderPage, type GlyphMap } from '../engine/render'
import type { PageConfig } from '../engine/types'
import './App.css'
import { defaults } from '../engine/naturalize'
import { NaturalizePanel } from './NaturalizePanel'
import { Importer } from './Importer'

const page: PageConfig = {
  width: 794, height: 1123, margin: 60, fontFamily: 'Georgia, serif',
  fontSize: 24, lineHeight: 36, direction: 'ltr',
}

const sample = `Dear June,

I took the long way home today, past the old bookshop and the little blue house on the corner. The jasmine is blooming again.

I found a postcard of the lake we visited last summer. Do you remember how we stayed on the dock until the very last bit of light disappeared?

Let's go back in September. I'll bring the coffee if you bring that camera of yours.

With love,
Sam`

export function App() {
  const [importing, setImporting] = useState(false)
  const [revision, setRevision] = useState(0)
  const [count, setCount] = useState(0)
  const [config, setConfig] = useState(defaults)
  const [text, setText] = useState(sample)
  const [glyphs, setGlyphs] = useState<GlyphMap>()
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let disposed = false
    let loaded: GlyphMap | undefined
    const release = () => loaded?.forEach(glyph => glyph.image.close())
    setFailed(false)
    loadGlyphs(page).then(result => {
      loaded = result
      if (disposed) release()
      else setGlyphs(result)
    }).catch(() => {
      if (!disposed) setFailed(true)
    })
    return () => {
      disposed = true
      release()
    }
  }, [revision])

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (context && glyphs) renderPage(context, text, page, glyphs, config)
  }, [text, glyphs, config])

  return (
    <>
      <header>
        <h1>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M3 29 7 12l11-4 6 6-4 11zM3 29l10-10M18 8l5-5 6 6-5 5" />
            <circle cx="14.5" cy="17.5" r="2.2" />
          </svg>
          Handwritten
        </h1>
        <span className="privacy">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="10" width="14" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
          </svg>
          Runs locally in your browser
        </span>
      </header>
      {importing && <Importer close={() => setImporting(false)} saved={total => {
        setCount(total)
        setImporting(false)
        setGlyphs(undefined)
        setRevision(value => value + 1)
      }} />}
      <main hidden={importing}>
        <section className="editor">
          <div className="bar">
          <label htmlFor="text">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20l1-5L17 3a2.83 2.83 0 0 1 4 4L9 19zM14 6l4 4M13 20h8" />
            </svg>
            Your text
          </label>
          <button className="primary" onClick={() => setImporting(true)}>Add handwriting</button>
          </div>
          {count > 0 && <small role="status">Saved {count} characters on this device.</small>}
          <textarea id="text" value={text} placeholder="Type your text here…"
            onChange={(event) => setText(event.target.value)} />
          <NaturalizePanel config={config} change={setConfig} />
        </section>
        <section className="preview">
          <div className="bar">
            <h2>Live preview</h2>
            <span>A4 · Plain paper</span>
          </div>
          {failed && <p role="alert">Could not load glyphs. Check browser storage and reload.</p>}
          <canvas ref={canvas} width={page.width} height={page.height}
            aria-label="First page preview" />
        </section>
      </main>
    </>
  )
}
