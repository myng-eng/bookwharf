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
