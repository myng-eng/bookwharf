import { PARROTS, SIZE, colourOf, pixels } from '../parrots'

/** The crest, face and beak. */
const HEAD = '11 0 21 18'

/** A language's parrot, or just its head where there is little room. One still at sea is a grey shape. */
export function Parrot({ code, size, atSea, head }: { code: string; size: number; atSea?: boolean; head?: boolean }) {
  const parrot = PARROTS[code]
  return (
    <svg className="parrot" width={size} height={size} viewBox={head ? HEAD : `0 0 ${SIZE} ${SIZE}`} shapeRendering="crispEdges" aria-hidden="true">
      {pixels(parrot).flatMap((row, y) => row.flatMap((slot, x) => {
        // One rectangle for each run of one spot.
        if (!slot || row[x - 1] === slot) return []
        let width = 1
        while (row[x + width] === slot) width++
        return <rect key={`${x} ${y}`} x={x} y={y} width={width} height={1} fill={atSea && slot !== 'perch' ? '#808080' : colourOf(parrot, slot)} />
      }))}
    </svg>
  )
}

/** No parrot in particular, dotted where one will perch. */
export function NoParrot({ size }: { size: number }) {
  const grid = pixels({ tail: 'long', crest: 'tuft', beak: 'hook' })
  const dots = new Set<string>()
  grid.forEach((row, y) => row.forEach((slot, x) => {
    // Every other pixel of a straight edge; a slanted one already reads as dots.
    if (slot === 'line' && !dots.has(`${x - 1} ${y}`) && !dots.has(`${x} ${y - 1}`)) dots.add(`${x} ${y}`)
  }))
  return (
    <svg className="parrot" width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`} shapeRendering="crispEdges" fill="#404040" aria-hidden="true">
      {[...dots].map((at) => {
        const [x, y] = at.split(' ')
        return <rect key={at} x={x} y={y} width={1} height={1} />
      })}
      <rect x={20} y={8} width={2} height={2} />
    </svg>
  )
}
