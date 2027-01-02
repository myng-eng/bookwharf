import { OVERCAST, SKY, at, cloud, flying, perched, r, sea } from '../../ui/gull'
import { galleon } from '../../ui/ship'
import { Pixels, type Layer } from '../../ui/Pixels'

// The sky and sea run well past the drawing, so that a wide window shows more of them.
const WIDE = 800
const backdrop = (sky: string) => r(0, 0, WIDE, 82, sky) + cloud(150, 10) + sea(0, WIDE, 66, 16)
const trail = Array.from({ length: 9 }, (_, i) => r(90 + i * 24, 40 - Math.round(Math.sin((i / 8) * Math.PI) * 16), 4, 2, '#fff')).join('')
const gull = at(30, 11, 1.8, perched)
const SHIP = galleon(62)
const afloat = (x: number): Layer => ({ sprites: [{ sprite: SHIP, x, y: 71 }] })

const SCENES: Record<'waiting' | 'flight' | 'puzzled', Layer[]> = {
  waiting: [{ art: backdrop(SKY) + gull }, afloat(344)],
  flight: [{ art: backdrop(SKY) + at(6, 20, 1.8, perched) + trail }, afloat(358), { art: at(180, 2, 1.6, flying(true)), className: 'flight' }],
  puzzled: [{ art: backdrop(OVERCAST) + gull }, { ...afloat(344), text: [{ words: '?', x: 114, y: 30, size: 33, bold: true }] }],
}

/** A wide picture of what the gull is doing. */
export const GullScene = ({ scene }: { scene: keyof typeof SCENES }) => (
  <div className="scene wide"><Pixels width={WIDE} height={82} layers={SCENES[scene]} /></div>
)

// The tall picture beside the setup wizard, drawn 104 by 250 with room to spare above and at the sides.
const PANEL: Layer[] = [
  {
    art: r(-28, -230, 160, 480, SKY) + cloud(8, 22) + cloud(68, 70) + at(8, 70, 2.6, flying(true)) + sea(-28, 132, 200, 50),
    view: [-28, -230, 160, 480],
  },
  { sprites: [{ sprite: SHIP, x: 80, y: 435 }] },
]
export const GullPanel = () => <Pixels width={160} height={480} layers={PANEL} />
