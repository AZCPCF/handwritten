import { cells, crop, markers } from '../engine/sheet'

export function Sheet() {
  return (
    <svg className="sheet" viewBox="0 0 210 297" aria-label="A4 handwriting sheet">
      <rect width="210" height="297" fill="white" />
      {markers.map(({ x, y }, i) => <rect key={i} x={x-2} y={y-2} width="4" height="4" />)}
      <text x="20" y="13" fontSize="5" fontFamily="Georgia, serif" fontStyle="italic">Handwritten</text>
      <text x="190" y="13" fontSize="3" textAnchor="end">ENGLISH / A4</text>
      <text x="15" y="20" fontSize="2.9">Use dark ink. Copy each character below its label. Rest letters on the dashed line.</text>
      {cells.map(({ character, x, y }) => (
        <g key={character} transform={`translate(${x} ${y})`}>
          <rect width="18" height="23" fill="none" stroke="#a9b5b5" strokeWidth=".2" />
          <text x="1.5" y="4" fontSize="3.7" fontFamily="monospace">{character}</text>
          {[crop.y, crop.y + crop.baseline].map((line, i) => (
            <path key={line} d={`M1.5 ${line}h15`} stroke="#d8e0e0" strokeWidth=".2"
              strokeDasharray={i ? '1 1' : undefined} />
          ))}
        </g>
      ))}
      <text x="105" y="286" textAnchor="middle" fontSize="3">Keep all four black squares visible in your photo.</text>
    </svg>
  )
}
