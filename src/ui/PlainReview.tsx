import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { characters, cutInk, rows, type Box, type PlainPage } from '../engine/plain'
import type { Point } from '../engine/sheet'

export function WritingGuide() {
  return (
    <div className="writing-guide">
      <small>PLAIN PAPER &nbsp; / &nbsp; 8 ROWS</small>
      {rows.map(row => <div key={row}>{[...row].map(char => <span key={char}>{char}</span>)}</div>)}
    </div>
  )
}

function Crop({ page, box }: { page: PlainPage, box: Box }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    ref.current?.getContext('2d')?.putImageData(new ImageData(page.data,
      page.width, page.height), -box.x, -box.y, box.x, box.y, box.width, box.height)
  }, [page.data, page.width, page.height, box])
  return <canvas ref={ref} width={box.width} height={box.height} />
}

export function PlainReview({ page, update, disabled, onEdit }: {
  page: PlainPage, update: (page: PlainPage) => void, disabled: boolean, onEdit: (active: boolean) => void
}) {
  const [editing, select] = useState<number>()
  function setEditing(index?: number) {
    select(index)
    onEdit(index !== undefined)
  }
  const [selection, setSelection] = useState<Box>()
  const [error, setError] = useState('')
  const start = useRef<Point | null>(null)
  const paper = useRef<HTMLCanvasElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editing === undefined) return
    paper.current?.getContext('2d')?.putImageData(new ImageData(
      page.data, page.width, page.height), 0, 0)
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [editing, page])

  function position(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.round(Math.max(0, Math.min(1, (e.clientX-rect.left)/rect.width)) * page.width),
      y: Math.round(Math.max(0, Math.min(1, (e.clientY-rect.top)/rect.height)) * page.height),
    }
  }

  function replace(index: number, box: Box | null) {
    const boxes = page.boxes.slice()
    boxes[index] = box
    update({ ...page, boxes })
    setEditing(undefined)
  }

  if (editing !== undefined) return (
    <div className="recrop" ref={panel}>
      <p>Drag a box around <strong>{characters[editing]}</strong> including any dots.</p>
      <div className="ink-map">
        <canvas ref={paper} width={page.width} height={page.height}
          aria-label="Select handwriting area"
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            start.current = position(e)
            setSelection(undefined)
            setError('')
          }}
          onPointerMove={e => {
            const a = start.current
            if (!a) return
            const b = position(e)
            setSelection({ x: Math.min(a.x,b.x), y: Math.min(a.y,b.y),
              width: Math.abs(a.x-b.x), height: Math.abs(a.y-b.y) })
          }}
          onPointerCancel={() => { start.current = null }}
          onPointerUp={() => { start.current = null }} />
        {selection && <div style={{
          left: selection.x/page.width*100+'%', top: selection.y/page.height*100+'%',
          width: selection.width/page.width*100+'%', height: selection.height/page.height*100+'%',
        }} />}
      </div>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => setEditing(undefined)}>Cancel</button>
      <button className="primary" disabled={!selection || disabled} onClick={() => {
        const ink = selection && cutInk(page, selection)
        if (!ink) return setError('Select an area containing ink.')
        const { x, y, width, height } = ink
        replace(editing, { x, y, width, height })
      }}>Use selection</button>
    </div>
  )

  return <div className="tiles plain-tiles">
    {[...characters].map((char, i) => {
      const box = page.boxes[i]
      return <div key={char}>
        <button disabled={disabled} aria-label={`Edit ${char}`} onClick={() => {
          setEditing(i)
          setSelection(box ?? undefined)
          setError('')
        }}>
          <b>{char}</b>
          {box ? <Crop page={page} box={box} /> : <span>+ Add</span>}
        </button>
        {box && <button disabled={disabled} aria-label={`Skip ${char}`} onClick={() => replace(i, null)}>Skip</button>}
      </div>
    })}
  </div>
}
