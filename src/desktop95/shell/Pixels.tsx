import { useEffect, useRef, useState } from 'react'
import { SHADED, quantize } from '../pixel'
import type { Sprite } from '../ship'

export interface Layer {
  /** SVG markup, and the part of its plane to fill the layer with. */
  art?: string
  view?: [number, number, number, number]
  /** Sprites, each placed by the middle of its foot. */
  sprites?: { sprite: Sprite; x: number; y: number }[]
  /** Lettering, centred on a point. */
  text?: { words: string; x: number; y: number; size: number; bold?: boolean }[]
  className?: string
}

const bitmap = (width: number, height: number) => {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

/** The layer as a bitmap of the given size. */
async function paint({ art, view, sprites = [], text = [] }: Layer, width: number, height: number, inks = SHADED) {
  const out = bitmap(width, height)
  const g = out.getContext('2d', { willReadFrequently: true })!
  if (art) {
    const box = view ?? [0, 0, width, height]
    const img = new Image()
    img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box.join(' ')}" preserveAspectRatio="none" shape-rendering="crispEdges">${art}</svg>`)
    await img.decode()
    g.drawImage(img, 0, 0, width, height)
    const pixels = g.getImageData(0, 0, width, height)
    quantize(pixels.data, width, inks)
    g.putImageData(pixels, 0, 0)
  }
  for (const { sprite, x, y } of sprites) {
    const left = Math.max(0, Math.round(x - sprite[0].length / 2)), top = Math.round(y - sprite.length)
    sprite.forEach((row, j) => row.forEach((colour, i) => {
      if (!colour) return
      g.fillStyle = colour
      g.fillRect(left + i, top + j, 1, 1)
    }))
  }
  for (const t of text) {
    const font = `${t.bold ? 'bold ' : ''}${t.size}px 'Pixel Sans'`
    await document.fonts.load(font)
    // Lettered apart and hardened, so that its edges stay square.
    const own = bitmap(width, height)
    const o = own.getContext('2d', { willReadFrequently: true })!
    Object.assign(o, { font, textAlign: 'center', letterSpacing: '1px' })
    o.fillText(t.words, t.x, t.y)
    const pixels = o.getImageData(0, 0, width, height)
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] > 110 ? 255 : 0
    o.putImageData(pixels, 0, 0)
    g.drawImage(own, 0, 0)
  }
  return out
}

const painted = new Map<string, Promise<HTMLCanvasElement>>()
const cached = (layer: Layer, width: number, height: number, inks = SHADED) => {
  const key = JSON.stringify([layer, width, height, inks === SHADED])
  let hit = painted.get(key)
  if (!hit) painted.set(key, (hit = paint(layer, width, height, inks)))
  return hit
}

/** One bitmap on the page, a picture pixel to a screen pixel. */
export function Bitmap({ layer, width, height, inks, className }: { layer: Layer; width: number; height: number; inks?: typeof SHADED; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const key = JSON.stringify(layer)
  useEffect(() => {
    let live = true
    void cached(JSON.parse(key), width, height, inks).then((picture) => {
      const g = ref.current?.getContext('2d')
      if (!live || !g) return
      g.clearRect(0, 0, width, height)
      g.drawImage(picture, 0, 0)
    })
    return () => {
      live = false
    }
  }, [key, width, height, inks])
  return <canvas ref={ref} className={className} width={width} height={height} aria-hidden="true" />
}

/** A picture in layers, so that one of them can move over the rest. */
export const Pixels = ({ width, height, layers }: { width: number; height: number; layers: Layer[] }) => (
  <span className="pix" style={{ width, height }} aria-hidden="true">
    {layers.map((l, i) => <Bitmap key={i} layer={l} width={width} height={height} className={l.className} />)}
  </span>
)

/** A picture for CSS to lay behind something, once it is painted. */
export function usePicture(art: string, width: number, height: number) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let live = true
    void cached({ art }, width, height).then((c) => live && setUrl(`url(${c.toDataURL()})`))
    return () => {
      live = false
    }
  }, [art, width, height])
  return url || 'none'
}
