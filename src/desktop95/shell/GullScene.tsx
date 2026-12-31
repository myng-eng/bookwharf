import { OVERCAST, SKY, at, cloud, flying, perched, r, sea, ship } from '../gull'

// The sky and sea run well past the drawing, so that a wide window shows more of them.
const backdrop = (sky: string) => r(-1000, 0, 2400, 82, sky) + cloud(150, 10) + sea(-1001, 1400, 66, 16)
const trail = Array.from({ length: 9 }, (_, i) => r(90 + i * 24, 40 - Math.round(Math.sin((i / 8) * Math.PI) * 16), 4, 2, '#fff')).join('')
const gull = at(30, 11, 1.8, perched)

const SCENES = {
  waiting: backdrop(SKY) + gull + ship(330, 44),
  flight: backdrop(SKY) + at(6, 20, 1.8, perched) + trail + ship(344, 44) + `<g class="flight">${at(180, 2, 1.6, flying(true))}</g>`,
  puzzled: backdrop(OVERCAST) + gull + '<text x="104" y="30" font-size="28" font-weight="700">?</text>',
}

/** A wide picture of what the gull is doing. */
export const GullScene = ({ scene }: { scene: keyof typeof SCENES }) => (
  <div className="scene" aria-hidden="true">
    <svg width="100%" height="82" viewBox="0 0 404 82" shapeRendering="crispEdges" dangerouslySetInnerHTML={{ __html: SCENES[scene] }} />
  </div>
)

/** The tall picture beside the setup wizard. It is cut to fit from the sides and the top. */
export const GullPanel = () => (
  <svg viewBox="0 0 104 250" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges"
    dangerouslySetInnerHTML={{ __html: r(0, 0, 104, 250, SKY) + cloud(8, 22) + cloud(68, 70) + at(8, 70, 2.6, flying(true)) + sea(0, 104, 200, 50) + ship(38, 182) }} />
)
