import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import type { Rng } from '../core/math'
import type { ItemId } from '../config/items'
import { box, merge, part as basePart, skin, type Surface } from './kit'

const STONE = 0xa3a596
const STONE_DARK = 0x7c8277
const IRON = 0x3f4746
const WOOD = 0x77604a

/** Jenis permukaan ditentukan dari warna dasar. Warna lain tetap polos. */
const SKINS: Record<number, Surface> = {
  [STONE]: 'stone',
  [STONE_DARK]: 'stone',
  [IRON]: 'iron',
  [WOOD]: 'wood',
  0x5d5148: 'wood', // atap pondok
  0x4c3d30: 'wood', // pintu
  0x8b8a7a: 'plaster', // dinding pondok
  0x9a9b8c: 'plaster', // pilar gerbang
  0x7a4a3a: 'brick', // atap pendopo
  0x8f8f83: 'tile', // lantai pendopo
  0x6a5947: 'soil',
  0x6d5d49: 'soil', // gundukan makam
}

const part = (...args: Parameters<typeof basePart>) =>
  skin(SKINS[args[1]] ?? 'plain', basePart(...args))

/** Four plain grave shapes. Deliberately no writing or religious marks. */
export function graves(rng: Rng): BufferGeometry[] {
  const curb = (hex: number) => [
    part(box(0.95, 0.26, 0.14), hex, { p: [0, 0.1, 0.9] }, 0.1, rng),
    part(box(0.95, 0.26, 0.14), hex, { p: [0, 0.1, -0.9] }, 0.1, rng),
    part(box(0.14, 0.26, 1.7), hex, { p: [-0.41, 0.1, 0] }, 0.1, rng),
    part(box(0.14, 0.26, 1.7), hex, { p: [0.41, 0.1, 0] }, 0.1, rng),
    part(box(0.72, 0.16, 1.7), 0x6a5947, { p: [0, 0.07, 0] }, 0.14, rng),
  ]
  return [
    merge([
      ...curb(STONE),
      part(box(0.58, 0.8, 0.12), STONE, { p: [0, 0.5, -0.86] }, 0.1, rng),
      part(new CylinderGeometry(0.29, 0.29, 0.12, 8, 1, false, 0, Math.PI), STONE, {
        p: [0, 0.9, -0.86],
        r: [-Math.PI / 2, -Math.PI / 2, 0],
      }, 0.1, rng),
    ]),
    merge([
      part(box(1.05, 0.24, 2), STONE_DARK, { p: [0, 0.08, 0] }, 0.1, rng),
      part(box(0.82, 0.2, 1.7), STONE, { p: [0, 0.28, 0] }, 0.1, rng),
      part(box(0.5, 0.75, 0.14), STONE, { p: [0, 0.68, -0.72] }, 0.1, rng),
      part(new ConeGeometry(0.36, 0.22, 4), STONE, {
        p: [0, 1.15, -0.72],
        r: [0, Math.PI / 4, 0],
        s: [1, 1, 0.3],
      }, 0.1, rng),
    ]),
    merge([
      part(new IcosahedronGeometry(0.6, 1), 0x6d5d49, {
        p: [0, 0, 0],
        s: [0.75, 0.38, 1.5],
      }, 0.14, rng),
      part(box(0.17, 0.62, 0.1), STONE, { p: [0, 0.34, -0.86] }, 0.1, rng),
      part(box(0.17, 0.5, 0.1), STONE, { p: [0, 0.28, 0.86] }, 0.1, rng),
    ]),
    merge([
      ...curb(STONE_DARK),
      part(box(0.54, 0.95, 0.12), STONE_DARK, {
        p: [0.05, 0.45, -0.8],
        r: [-0.22, 0.08, 0.13],
      }, 0.12, rng),
    ]),
  ]
}

export function lampPost(rng: Rng): BufferGeometry {
  return merge([
    part(box(0.12, 3.4, 0.12), WOOD, { p: [0, 1.6, 0] }, 0.1, rng),
    part(box(0.8, 0.09, 0.09), WOOD, { p: [0.32, 3.15, 0] }, 0.1, rng),
    part(new ConeGeometry(0.2, 0.16, 5), IRON, { p: [0.62, 3, 0] }, 0.05, rng),
    part(new CylinderGeometry(0.13, 0.13, 0.05, 5), IRON, { p: [0.62, 2.64, 0] }, 0.05, rng),
  ])
}

export const lampGlass = () => new CylinderGeometry(0.1, 0.11, 0.26, 5)

export function pavilion(rng: Rng): BufferGeometry {
  const parts = [
    part(box(4.4, 0.2, 4.4), 0x8f8f83, { p: [0, 0.06, 0] }, 0.08, rng),
    part(new ConeGeometry(3.7, 1.7, 4), 0x7a4a3a, {
      p: [0, 3.65, 0],
      r: [0, Math.PI / 4, 0],
    }, 0.14, rng),
    part(box(4.7, 0.14, 4.7), WOOD, { p: [0, 2.8, 0] }, 0.08, rng),
  ]
  for (const x of [-1.9, 1.9])
    for (const z of [-1.9, 1.9])
      parts.push(part(box(0.18, 2.7, 0.18), WOOD, { p: [x, 1.4, z] }, 0.1, rng))
  return merge(parts)
}

export function keeperHut(rng: Rng): BufferGeometry {
  return merge([
    part(box(3.2, 2.5, 2.8), 0x8b8a7a, { p: [0, 1.15, 0] }, 0.12, rng),
    part(box(3.9, 0.12, 2.1), 0x5d5148, { p: [0, 2.85, 0.85], r: [0.42, 0, 0] }, 0.14, rng),
    part(box(3.9, 0.12, 2.1), 0x5d5148, { p: [0, 2.85, -0.85], r: [-0.42, 0, 0] }, 0.14, rng),
    part(box(0.9, 1.9, 0.08), 0x4c3d30, { p: [0.7, 0.9, 1.42] }, 0.08, rng),
    part(box(0.8, 0.7, 0.08), 0x1c2524, { p: [-0.8, 1.45, 1.42] }, 0.02, rng),
    part(box(0.9, 0.06, 0.12), WOOD, { p: [-0.8, 1.06, 1.44] }, 0.05, rng),
  ])
}

export function table(rng: Rng): BufferGeometry {
  const parts = [part(box(1.2, 0.07, 0.7), WOOD, { p: [0, 0.76, 0] }, 0.1, rng)]
  for (const x of [-0.5, 0.5])
    for (const z of [-0.27, 0.27])
      parts.push(part(box(0.07, 0.78, 0.07), WOOD, { p: [x, 0.37, z] }, 0.1, rng))
  return merge(parts)
}

export function gate(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (const x of [-1.9, 1.9]) {
    parts.push(part(box(0.6, 2.9, 0.6), 0x9a9b8c, { p: [x, 1.4, 0] }, 0.1, rng))
    parts.push(part(box(0.78, 0.18, 0.78), 0x7c8277, { p: [x, 2.94, 0] }, 0.05, rng))
  }
  for (let i = -6; i <= 6; i++) {
    parts.push(part(box(0.05, 2.1, 0.05), IRON, { p: [i * 0.24, 1.15, 0] }, 0.05, rng))
  }
  parts.push(part(box(3.1, 0.07, 0.07), IRON, { p: [0, 0.35, 0] }, 0.05, rng))
  parts.push(part(box(3.1, 0.07, 0.07), IRON, { p: [0, 2, 0] }, 0.05, rng))
  return merge(parts)
}

export function motorbike(rng: Rng): BufferGeometry {
  const parts = [
    part(box(0.3, 0.4, 0.85), 0x9b3a2c, { p: [0, 0.68, 0.1] }, 0.06, rng),
    part(box(0.26, 0.13, 0.75), 0x23282a, { p: [0, 0.93, -0.25] }, 0.05, rng),
    part(box(0.32, 0.62, 0.12), 0x9b3a2c, { p: [0, 0.78, 0.6], r: [-0.25, 0, 0] }, 0.06, rng),
    part(box(0.62, 0.05, 0.05), IRON, { p: [0, 1.16, 0.55] }, 0.05, rng),
    part(box(0.2, 0.15, 0.1), 0xd8d2b8, { p: [0, 1.05, 0.68] }, 0.02, rng),
  ]
  for (const z of [-0.62, 0.72]) {
    parts.push(
      part(new TorusGeometry(0.27, 0.08, 4, 9), 0x202526, {
        p: [0, 0.32, z],
        r: [0, Math.PI / 2, 0],
      }, 0.05, rng),
    )
  }
  return merge(parts)
}

export function swingSeat(rng: Rng): BufferGeometry {
  return merge([
    part(box(0.7, 0.06, 0.26), WOOD, { p: [0, -2.3, 0] }, 0.1, rng),
    part(box(0.03, 2.3, 0.03), 0xa09070, { p: [-0.31, -1.15, 0] }, 0.1, rng),
    part(box(0.03, 2.3, 0.03), 0xa09070, { p: [0.31, -1.15, 0] }, 0.1, rng),
  ])
}

export function swingFrame(rng: Rng): BufferGeometry {
  const parts = [part(box(2, 0.12, 0.12), WOOD, { p: [0, 2.8, 0] }, 0.1, rng)]
  for (const x of [-0.9, 0.9])
    for (const tilt of [-0.24, 0.24])
      parts.push(
        part(box(0.1, 3, 0.1), WOOD, {
          p: [x, 1.35, tilt * 1.5],
          r: [-tilt, 0, 0],
        }, 0.1, rng),
      )
  return merge(parts)
}

export function itemGeometry(item: ItemId, rng: Rng): BufferGeometry {
  switch (item) {
    case 'first-aid':
      return merge([
        part(box(0.36, 0.22, 0.26), 0xe4dfcf, { p: [0, 0.12, 0] }, 0.04, rng),
        part(box(0.16, 0.012, 0.05), 0x3f8f6c, { p: [0, 0.236, 0] }, 0, rng),
        part(box(0.05, 0.013, 0.16), 0x3f8f6c, { p: [0, 0.236, 0] }, 0, rng),
        part(box(0.12, 0.04, 0.03), IRON, { p: [0, 0.25, 0.12] }, 0, rng),
      ])
    case 'energy-drink':
      return merge([
        part(new CylinderGeometry(0.06, 0.06, 0.2, 8), 0xd99a3d, { p: [0, 0.11, 0] }, 0.05, rng),
        part(new CylinderGeometry(0.045, 0.06, 0.03, 8), 0xc9ccc4, { p: [0, 0.225, 0] }, 0, rng),
        part(new CylinderGeometry(0.062, 0.062, 0.05, 8), 0x2c3a3a, { p: [0, 0.11, 0] }, 0, rng),
      ])
    case 'keeper-notes':
      return merge([
        part(box(0.3, 0.05, 0.22), 0x7d4a35, { p: [0, 0.03, 0] }, 0.05, rng),
        part(box(0.27, 0.035, 0.2), 0xe6dfcc, { p: [0.01, 0.048, 0] }, 0.03, rng),
      ])
    case 'old-rosary': {
      const parts: BufferGeometry[] = []
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2
        parts.push(
          part(new SphereGeometry(0.022, 5, 3), 0xa9794e, {
            p: [Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.1],
          }, 0.15, rng),
        )
      }
      parts.push(part(box(0.03, 0.02, 0.13), 0xc2a566, { p: [0, 0.02, 0.19] }, 0.04, rng))
      parts.push(part(box(0.09, 0.02, 0.03), 0xc2a566, { p: [0, 0.02, 0.17] }, 0.04, rng))
      return merge(parts)
  }
  default:
    return part(box(0.25, 0.25, 0.25), 0x888888, {}, 0.05, rng)
}
}
