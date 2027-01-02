import { describe, expect, it } from 'vitest'
import { SHADED, SOLID, VGA, quantize, rgb } from './pixel'
import { galleon, sloop } from './ship'

const art = import.meta.glob(['./gull.ts', './voyage.ts', './net.ts', './locker.ts', '../apps/carriergull/GullScene.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('pixel art', () => {
  it('names every colour the drawings use', () => {
    const used = Object.values(art).flatMap((source) => [...source.matchAll(/'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})'/g)].map((m) => m[1]))
    expect(used.length).toBeGreaterThan(20)
    expect(used.filter((c) => !SOLID[c])).toEqual([])
  })

  it('repaints in the 16 colours, checking a mix', () => {
    const data = new Uint8ClampedArray([...rgb('70c8f0'), 255, ...rgb('70c8f0'), 255, ...rgb('000'), 40])
    quantize(data, 2, SHADED)
    expect([...data.slice(0, 8)]).toEqual([...rgb('ffffff'), 255, ...rgb('00ffff'), 255])
    expect(data[11]).toBe(0)
  })

  it('draws the ships in the 16 colours, at their own sizes', () => {
    for (const ship of [galleon(96), galleon(62), galleon(34), sloop()]) {
      expect(ship.flat().filter((c) => c && !VGA.includes(c.slice(1)))).toEqual([])
    }
    expect(galleon(96)[0]).toHaveLength(97)
  })
})
