import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { Rng } from '../core/math'
import type { ItemId } from '../config/items'
import { box, leaves, limb, merge, part as basePart, roughen, skin, type Surface } from './kit'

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

/* ---------------- Makam dan lentera (Map 01) ---------------- */

const PIT = 0x0d0b09
const SOIL = 0x6d5d49

/** Enam variasi: dua nisan tradisional, salib kayu, salib batu, patah, terbuka. */
export function cemeteryGraves(rng: Rng): BufferGeometry[] {
  const curb = (hex: number) => [
    part(box(0.95, 0.24, 0.14), hex, { p: [0, 0.09, 0.88] }, 0.1, rng),
    part(box(0.14, 0.24, 1.66), hex, { p: [-0.41, 0.09, 0] }, 0.1, rng),
    part(box(0.14, 0.24, 1.66), hex, { p: [0.41, 0.09, 0] }, 0.1, rng),
    part(box(0.72, 0.14, 1.68), 0x6a5947, { p: [0, 0.06, 0] }, 0.14, rng),
  ]
  const mound = (z: number, length: number, tilt = 0) =>
    part(new IcosahedronGeometry(0.5, 1), SOIL, {
      p: [0, 0.02, z],
      r: [0, 0, tilt],
      s: [0.85, 0.36, length],
    }, 0.16, rng)
  const rubble = (x: number, z: number, size: number) =>
    part(new IcosahedronGeometry(size, 0), STONE_DARK, {
      p: [x, size * 0.6, z],
      r: [rng() * 3, rng() * 3, rng() * 3],
    }, 0.15, rng)

  return [
    // (a) Nisan batu tradisional berkepala bulat.
    merge([
      ...curb(STONE),
      part(box(0.58, 0.8, 0.12), STONE, { p: [0, 0.5, -0.84] }, 0.1, rng),
      part(new CylinderGeometry(0.29, 0.29, 0.12, 8, 1, false, 0, Math.PI), STONE, {
        p: [0, 0.9, -0.84],
        r: [-Math.PI / 2, -Math.PI / 2, 0],
      }, 0.1, rng),
    ]),
    // (a) Makam bertingkat dengan nisan runcing.
    merge([
      part(box(0.98, 0.22, 1.86), STONE_DARK, { p: [0, 0.07, 0] }, 0.1, rng),
      part(box(0.76, 0.18, 1.56), STONE, { p: [0, 0.26, 0] }, 0.1, rng),
      part(box(0.46, 0.78, 0.13), STONE, { p: [0, 0.7, -0.68] }, 0.1, rng),
      part(new ConeGeometry(0.33, 0.24, 4), STONE, {
        p: [0, 1.2, -0.68],
        r: [0, Math.PI / 4, 0],
        s: [1, 1, 0.3],
      }, 0.1, rng),
    ]),
    // (b) Salib kayu miring di atas gundukan.
    merge([
      mound(0.05, 1.8),
      part(box(0.11, 1.25, 0.08), WOOD, { p: [0, 0.58, -0.8], r: [0, 0, 0.09] }, 0.12, rng),
      part(box(0.62, 0.1, 0.08), WOOD, { p: [-0.035, 0.88, -0.8], r: [0, 0, 0.09] }, 0.12, rng),
    ]),
    // (b) Salib batu di atas alas.
    merge([
      ...curb(STONE_DARK),
      part(box(0.5, 0.24, 0.34), STONE_DARK, { p: [0, 0.18, -0.8] }, 0.1, rng),
      part(box(0.18, 1.05, 0.14), STONE, { p: [0, 0.8, -0.8] }, 0.1, rng),
      part(box(0.64, 0.18, 0.14), STONE, { p: [0, 0.98, -0.8] }, 0.1, rng),
    ]),
    // (c) Nisan patah, potongannya rebah, gundukan retak.
    merge([
      mound(-0.42, 0.85, 0.12),
      mound(0.46, 0.8, -0.14),
      part(box(0.08, 0.02, 1.2), PIT, { p: [0.02, 0.17, 0.05], r: [0, 0.14, 0] }, 0, rng),
      part(box(0.56, 0.38, 0.13), STONE_DARK, { p: [0, 0.18, -0.84], r: [0.06, 0, -0.1] }, 0.12, rng),
      part(box(0.54, 0.6, 0.12), STONE_DARK, { p: [0.12, 0.13, -0.42], r: [-1.45, 0.35, 0] }, 0.12, rng),
      rubble(-0.36, -0.6, 0.11),
      rubble(0.34, 0.55, 0.08),
      rubble(-0.28, 0.2, 0.06),
    ]),
    // (c) Makam terbuka sebagian dengan lempeng penutup tergeser.
    merge([
      part(box(0.66, 0.08, 1.6), PIT, { p: [0, 0.06, 0] }, 0, rng),
      part(box(0.16, 0.24, 1.76), SOIL, { p: [-0.42, 0.08, 0], r: [0, 0, 0.3] }, 0.16, rng),
      part(box(0.16, 0.22, 1.1), SOIL, { p: [0.42, 0.07, -0.3], r: [0, 0, -0.3] }, 0.16, rng),
      part(box(0.82, 0.1, 0.85), STONE, { p: [0.08, 0.2, 0.5], r: [0.05, 0.3, -0.14] }, 0.12, rng),
      part(box(0.5, 0.62, 0.12), STONE, { p: [0, 0.3, -0.85], r: [-0.3, 0.1, 0.18] }, 0.12, rng),
      rubble(0.4, -0.05, 0.1),
    ]),
  ]
}

/** Rangka lentera antik. Titik asal ada di tengah kaca, rantai menjulur ke atas. */
export function hangingLantern(rng: Rng): BufferGeometry {
  const parts = [
    part(box(0.25, 0.04, 0.25), IRON, { p: [0, -0.17, 0] }, 0.05, rng),
    part(new ConeGeometry(0.2, 0.13, 4), IRON, { p: [0, 0.21, 0], r: [0, Math.PI / 4, 0] }, 0.05, rng),
    part(new TorusGeometry(0.05, 0.01, 4, 8), IRON, { p: [0, 0.31, 0] }, 0.05, rng),
    part(box(0.014, 0.18, 0.014), IRON, { p: [0, 0.44, 0] }, 0.05, rng),
  ]
  for (const x of [-0.085, 0.085])
    for (const z of [-0.085, 0.085])
      parts.push(part(box(0.018, 0.31, 0.018), IRON, { p: [x, 0, z] }, 0.05, rng))
  return merge(parts)
}

export const hangingLanternGlass = () =>
  new CylinderGeometry(0.1, 0.085, 0.27, 4).rotateY(Math.PI / 4)

/* ---------------- Sema dan kaldera (Map 02) ---------------- */

const BAMBOO = 0x9a8a55
const ROTTEN = 0x4f4a32
const MOSS = 0x56654a
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** Pohon Taru Menyan: batang majemuk, akar menjalar, tajuk lebar. */
export function taruMenyan(rng: Rng): BufferGeometry {
  const bark = (a: Vector3, b: Vector3, r1: number, r2: number, sides = 6) =>
    limb(a, b, r1, r2, 0x6b5a48, rng, sides, 'bark')
  const parts = [bark(v3(0, -0.3, 0), v3(0.2, 7, 0), 2, 1.1, 10)]
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4
    const at = (r: number, y: number, turn = 0) => v3(Math.sin(a + turn) * r, y, Math.cos(a + turn) * r)
    // Akar: dua ruas yang merayap dan menipis.
    const knee = at(3, 0.3, 0.15)
    parts.push(bark(at(1.1, 1.6), knee, 0.6, 0.32))
    parts.push(bark(knee, at(4.8 + rng() * 1.6, -0.1, -0.1), 0.32, 0.04))
    // Cabang dan gumpalan daun.
    const end = at(4 + rng() * 2, 7.8 + rng() * 2)
    parts.push(bark(v3(0, 4.5 + rng() * 2, 0), end, 0.45, 0.12, 5))
    parts.push(leaves(end, [3, 1.5, 3], 130, 0.8, 0.42, 0x263d24, rng))
  }
  parts.push(leaves(v3(0, 10, 0), [5, 2.2, 5], 320, 0.9, 0.46, 0x1d321e, rng))
  return merge(parts)
}

/**
 * Ancak saji: kurungan bambu beratap miring. Varian `open` sudah lapuk dan
 * memperlihatkan tengkorak di atas batu. Murni properti statis.
 */
export function ancakSaji(rng: Rng, open: boolean): BufferGeometry {
  const hex = open ? ROTTEN : BAMBOO
  const pole = (a: Vector3, b: Vector3, r = 0.035) => limb(a, b, r, r, hex, rng, 4, 'bamboo')
  const parts = [pole(v3(0, 1.15, -1.15), v3(0, 1.15, 1.15), 0.05)]
  for (const side of [-1, 1]) {
    for (const t of [0, 0.4, 0.72])
      parts.push(pole(v3(side * 0.65 * (1 - t), 0.05 + 1.1 * t, -1.1), v3(side * 0.65 * (1 - t), 0.05 + 1.1 * t, 1.1)))
    for (let i = 0; i < 7; i++) {
      if (open && side > 0 && i > 1 && i < 6) continue // bilah yang sudah runtuh
      const z = -1.05 + i * 0.35
      parts.push(pole(v3(side * 0.66, 0, z), v3(0, 1.17, z)))
    }
    if (!open)
      parts.push(basePart(box(0.02, 1.2, 1.9), 0xc9c5b6, {
        p: [side * 0.34, 0.6, 0],
        r: [0, 0, side * 0.515],
      }, 0.05, rng))
  }
  if (open) {
    parts.push(
      pole(v3(0.7, 0.05, -0.5), v3(1.25, 0.05, 0.6)),
      basePart(box(0.7, 0.18, 0.8), 0x77796d, { p: [0, 0.08, 0.1] }, 0.1, rng, 'stone'),
      basePart(new IcosahedronGeometry(0.17, 1), 0xbdb49a, { p: [0, 0.33, 0.1], s: [0.9, 0.95, 1.1] }, 0.06, rng),
      basePart(box(0.16, 0.08, 0.1), 0xa89f86, { p: [0, 0.21, 0.23] }, 0.05, rng),
      basePart(box(0.055, 0.055, 0.02), 0x14110e, { p: [-0.055, 0.34, 0.285] }, 0, rng),
      basePart(box(0.055, 0.055, 0.02), 0x14110e, { p: [0.055, 0.34, 0.285] }, 0, rng),
    )
  }
  return merge(parts)
}

/** Batu kaldera tunggal, dipakai untuk tebing. */
export function rock(rng: Rng, x: number, z: number, w: number, h: number): BufferGeometry {
  return basePart(roughen(new IcosahedronGeometry(1, 0), 0.22, x + z), 0x575a52, {
    p: [x, h * 0.35, z],
    r: [0, rng() * 6, 0],
    s: [w, h, w],
  }, 0.18, rng, 'stone')
}

/** Gerbang batu tua berlumut, celah tengah selebar 3 meter. */
export function mossGate(rng: Rng): BufferGeometry {
  const stone = (w: number, h: number, d: number, x: number, y: number, hex = 0x7c8277) =>
    basePart(box(w, h, d), hex, { p: [x, y, 0] }, 0.16, rng, 'stone')
  const parts: BufferGeometry[] = []
  for (const x of [-2, 2]) {
    parts.push(stone(1.2, 0.5, 1.1, x, 0.25, MOSS), stone(0.9, 2.6, 0.85, x, 1.75))
    parts.push(stone(1.2, 0.25, 1.1, x, 3.15, MOSS), stone(0.7, 0.45, 0.65, x, 3.5))
    parts.push(basePart(new ConeGeometry(0.4, 0.6, 4), MOSS, { p: [x, 4, 0] }, 0.15, rng, 'stone'))
  }
  return merge(parts)
}

/** Obor bambu. Api dibuat terpisah agar bisa berkedip. */
export function torchPost(rng: Rng): BufferGeometry {
  return merge([
    limb(v3(0, 0, 0), v3(0, 1.6, 0), 0.06, 0.05, BAMBOO, rng, 5, 'bamboo'),
    basePart(new CylinderGeometry(0.11, 0.07, 0.18, 6), IRON, { p: [0, 1.66, 0] }, 0.05, rng, 'iron'),
  ])
}

export const torchFlame = () => new ConeGeometry(0.08, 0.28, 5)
