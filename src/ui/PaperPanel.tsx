import { inks, paperDefaults, papers, type PaperConfig } from '../engine/paper'
import './PaperPanel.css'

export function PaperPanel({ config, change }: {
  config: PaperConfig
  change: (value: PaperConfig) => void
}) {
  return <div className="paper-controls">
    <div className="swatches" role="group" aria-label="Paper style">
      {papers.map(style => <button key={style} aria-pressed={config.style === style}
        onClick={() => change({ ...config, style })}>
        <span className={style.toLowerCase()} />{style}
      </button>)}
    </div>
    <div className="pens" role="group" aria-label="Ink color">
      {Object.entries(inks).map(([ink, color]) => <button key={ink}
        aria-pressed={config.ink === ink}
        onClick={() => change({ ...config, ink: ink as PaperConfig['ink'] })}>
        <span style={{ backgroundColor: color }} />{ink}
      </button>)}
    </div>
    {([['texture', 'Texture'], ['light', 'Light and shadow'], ['lineHeight', 'Line spacing']] as const)
      .map(([key, label]) => {
        const spacing = key === 'lineHeight'
        return <label key={key}>{label}
          <input type="range" min={spacing ? 32 : 0} max={spacing ? 52 : 100}
            step={spacing ? 2 : 1} value={config[key]} aria-label={label}
            onChange={event => change({ ...config, [key]: event.target.valueAsNumber })} />
          <span>{config[key]}{spacing ? ' px' : '%'}</span>
        </label>
      })}
    <button className="reset-paper" onClick={() => change(paperDefaults)}>Reset paper and ink</button>
  </div>
}
