import { useRef, useState } from 'react'
import { exportFile, sizes, type Job, type Options } from './export'
import './Download.css'

export function Download({ job, current }: { job: Job | null, current: number }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [options, set] = useState<Options>({ name: 'Handwriting', format: 'png', dpi: 300, all: false })
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(false)
  const count = job?.sheets.length ?? 0
  const zip = options.all && count > 1 && options.format === 'png'
  async function save() {
    if (!job || busy) return
    setError(false)
    setBusy('Preparing…')
    try {
      const file = await exportFile(job, current, options, (i, n) => setBusy('Rendering ' + i + ' of ' + n))
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file.blob)
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      dialog.current?.close()
    } catch {
      setError(true)
    } finally {
      setBusy('')
    }
  }
  return <>
    <button className="primary download" disabled={!job} onClick={() => {
      setError(false)
      dialog.current?.showModal()
    }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>
      Download
    </button>
    <dialog ref={dialog} aria-label="Download handwriting" onCancel={e => { if (busy) e.preventDefault() }}>
      <form onSubmit={e => { e.preventDefault(); void save() }}>
        <h3>Download handwriting</h3>
        <fieldset disabled={!!busy}>
          <label>File name<input value={options.name} maxLength={80}
            onChange={e => set({ ...options, name: e.target.value })} /></label>
          <label>Format<select value={options.format}
            onChange={e => set({ ...options, format: e.target.value as Options['format'] })}>
            <option value="png">PNG image</option><option value="pdf">PDF document · A4</option>
          </select></label>
          <label>Quality<select value={options.dpi}
            onChange={e => set({ ...options, dpi: Number(e.target.value) as Options['dpi'] })}>
            {Object.entries(sizes).map(([dpi, size]) =>
              <option key={dpi} value={dpi}>{dpi} DPI · {size.width} × {size.height} px</option>)}
          </select></label>
          <label>Pages<select value={options.all && count > 1 ? 'all' : 'current'}
            onChange={e => set({ ...options, all: e.target.value === 'all' })}>
            <option value="current">Current page ({current + 1})</option>
            {count > 1 && <option value="all">All {count} pages{options.format === 'png' && ' · ZIP'}</option>}
          </select></label>
          <div className="actions">
            <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="primary">{busy || 'Download ' + (zip ? 'ZIP' : options.format.toUpperCase())}</button>
          </div>
        </fieldset>
        {error && <p role="alert">Download failed. Try a lower resolution or a single page.</p>}
      </form>
    </dialog>
  </>
}
