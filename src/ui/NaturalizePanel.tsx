import { defaults, limits } from '../engine/naturalize'
import type { NaturalizeConfig } from '../engine/types'
import './NaturalizePanel.css'

const sliders: [keyof typeof limits, string, string, number][] = [
  ['rotation', 'Rotation', '°', .1],
  ['scale', 'Size', '%', .5],
  ['verticalJitter', 'Vertical jitter', ' px', .1],
  ['baselineDrift', 'Baseline drift', ' px', .1],
  ['letterSpacing', 'Letter spacing', '%', 1],
  ['wordSpacing', 'Word spacing', '%', 1],
  ['inkVariation', 'Ink variation', '%', 1],
  ['lineSlant', 'Line slant', '°', .1],
]

export function NaturalizePanel({ config, change }: {
  config: NaturalizeConfig
  change: (next: NaturalizeConfig) => void
}) {
  function randomize() {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    change({ ...config, seed: seed === config.seed ? (seed + 1) >>> 0 : seed })
  }

  return (
    <div className="naturalize">
      <div className="bar">
        <label htmlFor="naturalize">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 7h3m5 0h10M3 17h10m5 0h3" />
            <circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
          </svg>
          Naturalization
        </label>
        <input id="naturalize" type="checkbox" role="switch" checked={config.enabled}
          onChange={event => change({ ...config, enabled: event.target.checked })} />
      </div>
      <fieldset disabled={!config.enabled} aria-label="Handwriting variation">
        {sliders.map(([key, title, unit, step]) => (
          <div key={key}>
            <label htmlFor={key}>{title}<span>±{config[key]}{unit}</span></label>
            <input id={key} type="range" min={0} max={limits[key]} step={step} value={config[key]}
              aria-valuetext={`±${config[key]}${unit}`}
              onChange={event => change({ ...config, [key]: event.target.valueAsNumber })} />
          </div>
        ))}
      </fieldset>
      <div className="seed-controls">
        <label htmlFor="seed">Seed</label>
        <input id="seed" inputMode="numeric" type="number" min="0" max="4294967295"
          value={config.seed} disabled={!config.enabled}
          onFocus={event => event.target.select()}
          onChange={event => change({ ...config, seed: Math.min(4294967295,
            Math.max(0, Math.trunc(event.target.valueAsNumber || 0))) })} />
        <button disabled={!config.enabled} onClick={randomize}>Randomize</button>
        <button onClick={() => change(defaults)}>Reset</button>
      </div>
    </div>
  )
}
