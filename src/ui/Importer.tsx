import { useEffect, useRef, useState } from 'react'
import { markers, type Point } from '../engine/sheet'
import type { Glyph } from '../engine/types'
import { openGlyphStore } from '../store/glyphs'
import { readPhoto, extract } from './importSheet'
import { Sheet } from './Sheet'
import { rows, type PlainPage } from '../engine/plain'
import { detectPaper, scanPaper } from '../engine/vision'
import { encodePlain, openCV } from './plainPaper'
import { PlainReview, WritingGuide } from './PlainReview'
import './Importer.css'

const corners = ['Top left', 'Top right', 'Bottom right', 'Bottom left']

function Alignment({ photo, points, update }: {
  photo: ImageData, points: Point[], update: (points: Point[]) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    ref.current?.getContext('2d')?.putImageData(photo, 0, 0)
  }, [photo])

  const move = (index: number, x: number, y: number) => {
    const next = points.slice()
    next[index] = {
      x: Math.max(0, Math.min(photo.width - 1, x)),
      y: Math.max(0, Math.min(photo.height - 1, y)),
    }
    update(next)
  }
  return (
    <div className="alignment" style={{ width: `min(100%, ${65 * photo.width / photo.height}dvh)` }}>
      <canvas ref={ref} width={photo.width} height={photo.height} aria-label="Sheet photo" />
      <svg viewBox={`0 0 ${photo.width} ${photo.height}`} aria-hidden="true">
        <polygon points={points.map(p => `${p.x},${p.y}`).join(' ')} />
      </svg>
      {points.map(({ x, y }, i) => (
        <button key={i} className="handle" aria-label={corners[i]}
          style={{ left: 100*x/photo.width + '%', top: 100*y/photo.height + '%' }}
          onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
            const rect = ref.current!.getBoundingClientRect()
            move(i, (e.clientX-rect.left)*photo.width/rect.width, (e.clientY-rect.top)*photo.height/rect.height)
          }}
          onKeyDown={e => {
            const step = e.shiftKey ? 10 : 1
            const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
            const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
            if (!dx && !dy) return
            e.preventDefault()
            move(i, x + dx * step, y + dy * step)
          }} />
      ))}
    </div>
  )
}

function Thumbnail({ image }: { image: Blob }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(image)
    ref.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [image])
  return <img ref={ref} alt="" />
}

export function Importer({ close, saved }: { close: () => void, saved: (count: number) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [plain, setPlain] = useState(false)
  const [page, setPage] = useState<PlainPage>()
  const [correcting, setCorrecting] = useState(false)
  const [photo, setPhoto] = useState<ImageData>()
  const [points, setPoints] = useState<Point[]>([])
  const [variant, setVariant] = useState(0)
  const [samples, setSamples] = useState<Glyph[]>([])
  const [excluded, setExcluded] = useState(new Set<string>())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const review = samples.length > 0 || !!page
  const mismatch = page && (page.counts.length !== rows.length ||
    rows.some((row, i) => row.length !== page.counts[i]))
  const keep = samples.filter(g => !excluded.has(g.character))

  const count = page ? page.boxes.filter(Boolean).length : keep.length

  async function run(task: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await task()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function upload(file: File) {
    return run(async () => {
      const image = await readPhoto(file)
      if (plain) {
        const right = image.width - 1, bottom = image.height - 1
        setPoints(detectPaper(await openCV(), image) ?? [
          { x: 0, y: 0 }, { x: right, y: 0 }, { x: right, y: bottom }, { x: 0, y: bottom },
        ])
      } else {
        setPoints(markers.map(p => ({ x: p.x * image.width / 210, y: p.y * image.height / 297 })))
      }
      setPhoto(image)
    })
  }

  function save() {
    return run(async () => {
      const records = page ? await encodePlain(page, variant) : keep
      const store = await openGlyphStore()
      try {
        await store.putAll(records)
        saved(records.length)
      } finally {
        store.close()
      }
    })
  }

  return (
    <div className="importer">
      <div className="instructions">
        <button className="back" disabled={busy} onClick={close}>← Back to editor</button>
        <small>HANDWRITING &nbsp; / &nbsp; {review ? '03' : photo ? '02' : '01'} OF 03</small>
        <h2>{review ? 'Review your letters' : photo ? 'Align the sheet' : 'Make it yours'}</h2>
        {!photo ? <>
          <div className="paper-mode">
            <button disabled={busy} aria-pressed={!plain} onClick={() => { setPlain(false); setError('') }}>Printed sheet</button>
            <button disabled={busy} aria-pressed={plain} onClick={() => { setPlain(true); setError('') }}>Plain paper</button>
          </div>
          {plain ? <>
            <p>Copy all eight rows in order on blank white paper. Leave about 1 cm between characters and a clear gap between rows.</p>
            <p>Use a dark pen. Photograph the page upright on a darker surface with all four corners visible.</p>
            <p className="note">Labels follow the writing order. Check them before saving.</p>
          </> : <>
          <p>Print the A4 sheet at actual size. For three variations, print three copies and fill each by hand.</p>
          <button disabled={busy} onClick={() => window.print()}>Print A4 sheet</button>
          <p>Use black or dark blue ink. Write below each label, away from the edges. Photograph the sheet upright in even light with all four squares visible.</p>
          </>}
          <input hidden ref={input} type="file" accept="image/*" aria-label="Sheet photo file"
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void upload(file)
            }} />
          <button className="primary" disabled={busy} onClick={() => input.current?.click()}>Choose photo</button>
          <p className="note">Processed on this device. The original photo is never saved by the app.</p>
        </> : review ? <>
          {page ? <>
            <p>Check each label. Select a letter to redraw its box, or skip it. Empty slots will not be saved.</p>
            {mismatch && <p role="alert">Check the order. Detected row sizes are {page.counts.slice(0, 8).join(', ')}{page.counts.length > 8 && '…'}. Expected {rows.map(row => row.length).join(', ')}. Missing or extra marks can shift labels.</p>}
          </> : <p>Select a tile to skip it. Select it again to keep it. Empty cells are skipped automatically.</p>}
          <p>Saving replaces only the selected characters in sample {variant + 1}. Naturalization alternates available handwritten samples. Turn it off to use the first available sample.</p>
          <button className="primary" disabled={busy || !count || correcting} onClick={save}>Save {count} characters</button>
          <button disabled={busy} onClick={() => { setPage(undefined); setCorrecting(false); setSamples([]); setError('') }}>Adjust alignment</button>
        </> : <>
          <p>{plain ? 'Check all four rings and drag them to the corners of the paper.' : 'Drag each ring to the center of its black square.'} Use arrow keys for fine adjustments.</p>
          <label>Sample
            <select value={variant} disabled={busy} onChange={e => setVariant(Number(e.target.value))}>
              {[0, 1, 2].map(n => <option key={n} value={n}>{n+1} of 3</option>)}
            </select>
          </label>
          <p className="note">Choose a different number for each copy.</p>
          <button className="primary" disabled={busy} onClick={() => run(async () => {
            if (plain) {
              setPage(scanPaper(await openCV(), photo, points))
              return
            }
            const result = await extract(photo, points, variant)
            if (!result.length) throw new Error('No ink detected. Check the photo and alignment.')
            setExcluded(new Set())
            setSamples(result)
          })}>Extract characters</button>
          <button disabled={busy} onClick={() => { setPhoto(undefined); setError('') }}>Change photo</button>
        </>}
        {busy && <p role="status">{plain && !photo ? 'Loading OpenCV and finding the page…' : 'Working…'}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="workspace">
        {!photo ? (plain ? <WritingGuide /> : <Sheet />) : page ?
          <PlainReview page={page} update={setPage} disabled={busy} onEdit={setCorrecting} /> : !review ?
          <Alignment photo={photo} points={points} update={setPoints} /> :
          <div className="tiles">
            {samples.map(({ character, image }) => (
              <button key={character} disabled={busy} aria-pressed={!excluded.has(character)}
                onClick={() => {
                  const next = new Set(excluded)
                  if (!next.delete(character)) next.add(character)
                  setExcluded(next)
                }}>
                <b>{character}</b><Thumbnail image={image} />
              </button>
            ))}
          </div>}
      </div>
    </div>
  )
}
