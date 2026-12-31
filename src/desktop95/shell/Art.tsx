/** A picture drawn as SVG markup, on its own grid. */
export const Art = ({ art, grid, width, height }: { art: string; grid: [number, number]; width: number | string; height: number | string }) => (
  <svg width={width} height={height} viewBox={`0 0 ${grid[0]} ${grid[1]}`} preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
)
