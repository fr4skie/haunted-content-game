import {
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three'
import type { GhostId } from '../config/ghosts'
import { createRng, type Rng } from '../core/math'
import { box, merge, part, roughen } from '../world/kit'

export interface GhostModel {
  root: Group
  /** Named moving parts used by the animation code. */
  parts: Record<string, Mesh>
  setOpacity(value: number): void
}

const lathe = (profile: [number, number][], sides: number) =>
  new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    sides,
  )

/** Faces +Z, feet at y = 0. */
export function buildGhost(id: GhostId): GhostModel {
  const rng = createRng(id.length * 977 + id.charCodeAt(0))
  const dark = id === 'shadow' || id === 'stalker' || id === 'corridor'
  const peak = { shadow: 0.9, stalker: 0.9, corridor: 0.9, lost: 0.6, whisper: 0.14, echo: 0.1, noni: 0.92 } as Partial<Record<GhostId, number>>
  const material =
    dark
      ? new MeshBasicMaterial({ color: 0x020505, transparent: true, opacity: 0 })
      : new MeshLambertMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0,
          // A faint self-light keeps silhouettes readable in deep fog.
          emissive: id === 'pastor' ? 0x0c1412 : 0x2a3431,
        })
  const root = new Group()
  const parts: Record<string, Mesh> = {}
  const add = (name: string, geo: BufferGeometry, y = 0, x = 0, z = 0) => {
    const mesh = new Mesh(geo, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = !dark && id !== 'whisper' && id !== 'echo'
    root.add(mesh)
    parts[name] = mesh
    return mesh
  }
  BUILDERS[id](add, rng)
  root.visible = false
  return {
    root,
    parts,
    setOpacity(value) {
      material.opacity = value * (peak[id] ?? 1)
      root.visible = value > 0.01
    },
  }
}

type Add = (name: string, geo: BufferGeometry, y?: number, x?: number, z?: number) => Mesh

const BUILDERS: Record<GhostId, (add: Add, rng: Rng) => void> = {
  pastor(add, rng) {
    const ROBE = 0x2b2e30
    const beads: BufferGeometry[] = []
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.08 + (i / 14) * 0.84)
      beads.push(
        part(new SphereGeometry(0.02, 4, 3), 0x9c7046, {
          p: [Math.cos(a) * 0.17, 1.42 - Math.sin(a) * 0.38, 0.235],
        }, 0.1, rng),
      )
    }
    add(
      'body',
      merge([
        part(
          roughen(
            lathe(
              [[0.5, 0.02], [0.4, 0.35], [0.29, 0.85], [0.26, 1.05], [0.31, 1.35], [0.24, 1.5], [0.11, 1.57]],
              9,
            ),
            0.018,
          ),
          ROBE, {}, 0.16, rng,
        ),
        // Shoulder cape and sash.
        part(lathe([[0.44, 1.14], [0.36, 1.38], [0.15, 1.56]], 8), 0x232628, {}, 0.12, rng),
        part(new CylinderGeometry(0.285, 0.295, 0.11, 9), 0x17191a, { p: [0, 1.02, 0] }, 0.05, rng),
        // Collar around an empty, dark neck.
        part(new CylinderGeometry(0.115, 0.125, 0.09, 8, 1, true), 0xc9c4b0, { p: [0, 1.6, 0] }, 0.05, rng),
        part(new CylinderGeometry(0.105, 0.105, 0.02, 8), 0x050505, { p: [0, 1.62, 0] }, 0, rng),
        // Cross and beads.
        ...beads,
        part(box(0.045, 0.26, 0.03), 0xb0935a, { p: [0, 0.94, 0.3] }, 0.05, rng),
        part(box(0.15, 0.045, 0.03), 0xb0935a, { p: [0, 0.99, 0.3] }, 0.05, rng),
      ]),
    )
    for (const side of [-1, 1]) {
      add(
        side < 0 ? 'armL' : 'armR',
        merge([
          part(new CylinderGeometry(0.075, 0.125, 0.72, 6), ROBE, { p: [0, -0.34, 0] }, 0.14, rng),
          part(box(0.075, 0.17, 0.06), 0xa9aa98, { p: [0, -0.76, 0] }, 0.06, rng),
        ]),
        1.43,
        side * 0.36,
      )
    }
  },

  kuntilanak(add, rng) {
    const CLOTH = 0xd5d4c6
    const HAIR = 0x12100f
    add(
      'body',
      merge([
        part(
          roughen(
            lathe([[0.46, 0], [0.37, 0.4], [0.24, 0.95], [0.19, 1.12], [0.24, 1.36], [0.08, 1.5]], 8),
            0.05,
          ),
          CLOTH, {}, 0.12, rng,
        ),
        part(new CylinderGeometry(0.05, 0.06, 0.12, 6), 0xbfc2b2, { p: [0, 1.53, 0] }, 0.05, rng),
      ]),
    )
    const strands: BufferGeometry[] = []
    for (let i = 0; i < 15; i++) {
      // Around the back and sides, leaving a gap for the face at +Z.
      const a = 0.62 + (i / 14) * (Math.PI * 2 - 1.24)
      const len = 0.95 + rng() * 0.45
      strands.push(
        part(new ConeGeometry(0.075, len, 4), HAIR, {
          p: [Math.sin(a) * 0.15, 0.2 - len / 2, Math.cos(a) * 0.13 - 0.03],
          r: [Math.PI, 0, 0],
        }, 0.3, rng),
      )
    }
    add(
      'head',
      merge([
        part(new IcosahedronGeometry(0.145, 1), 0xd9dccb, { p: [0, 0.1, 0.02], s: [0.85, 1.12, 0.9] }, 0.04, rng),
        part(new SphereGeometry(0.17, 7, 4, 0, Math.PI * 2, 0, 1.5), HAIR, { p: [0, 0.13, -0.03] }, 0.3, rng),
        part(box(0.05, 0.042, 0.02), 0x0c0707, { p: [-0.05, 0.12, 0.142] }, 0, rng),
        part(box(0.05, 0.042, 0.02), 0x0c0707, { p: [0.05, 0.12, 0.142] }, 0, rng),
        // The too-wide smile: one bar with raised corners.
        part(box(0.1, 0.016, 0.02), 0x3b0d0d, { p: [0, 0.018, 0.128] }, 0, rng),
        part(box(0.035, 0.014, 0.02), 0x3b0d0d, { p: [-0.06, 0.03, 0.12], r: [0, 0, -0.7] }, 0, rng),
        part(box(0.035, 0.014, 0.02), 0x3b0d0d, { p: [0.06, 0.03, 0.12], r: [0, 0, 0.7] }, 0, rng),
        ...strands,
      ]),
      1.58,
    )
    for (const side of [-1, 1]) {
      add(
        side < 0 ? 'armL' : 'armR',
        merge([
          part(new CylinderGeometry(0.05, 0.11, 0.6, 5), CLOTH, { p: [0, -0.28, 0] }, 0.1, rng),
          part(box(0.05, 0.24, 0.04), 0xc4c8b6, { p: [0, -0.66, 0] }, 0.05, rng),
        ]),
        1.36,
        side * 0.24,
      )
    }
  },

  pocong(add, rng) {
    const SHROUD = 0xb9b29a
    const tie = (y: number, r: number) =>
      part(new TorusGeometry(r, 0.022, 4, 9), 0x8c8267, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }, 0.1, rng)
    add(
      'body',
      merge([
        part(
          roughen(
            lathe(
              [[0.02, 0.02], [0.17, 0.06], [0.15, 0.2], [0.23, 0.55], [0.28, 1], [0.3, 1.3], [0.2, 1.47], [0.19, 1.62], [0.16, 1.76], [0.06, 1.84]],
              9,
            ),
            0.022,
          ),
          SHROUD, {}, 0.16, rng,
        ),
        // Gathered knot above the head.
        part(new ConeGeometry(0.12, 0.2, 6), SHROUD, { p: [0, 1.93, 0], r: [Math.PI, 0, 0] }, 0.14, rng),
        tie(1.85, 0.06),
        tie(1.47, 0.215),
        tie(0.95, 0.285),
        tie(0.2, 0.165),
        part(new IcosahedronGeometry(0.13, 1), 0x9ea18d, { p: [0, 1.62, 0.085], s: [0.85, 1.1, 0.75] }, 0.06, rng),
        part(box(0.055, 0.05, 0.02), 0x070606, { p: [-0.045, 1.65, 0.178] }, 0, rng),
        part(box(0.055, 0.05, 0.02), 0x070606, { p: [0.045, 1.65, 0.178] }, 0, rng),
        part(box(0.05, 0.03, 0.02), 0x1b1210, { p: [0, 1.555, 0.17] }, 0, rng),
        // Damp soil stains.
        part(box(0.2, 0.26, 0.02), 0x6d5f49, { p: [0.05, 0.5, 0.215], r: [0.05, 0, 0.2] }, 0.2, rng),
      ]),
    )
  },

  shadow(add, rng) {
    add(
      'body',
      merge([
        part(lathe([[0.05, 1.05], [0.15, 1.2], [0.23, 1.75], [0.12, 1.92], [0.05, 1.98]], 6), 0, {}, 0, rng),
        part(new IcosahedronGeometry(0.13, 0), 0, { p: [0, 2.13, 0], s: [0.85, 1.25, 0.85] }, 0, rng),
        part(new CylinderGeometry(0.075, 0.035, 1.15, 5), 0, { p: [-0.1, 0.57, 0] }, 0, rng),
        part(new CylinderGeometry(0.075, 0.035, 1.15, 5), 0, { p: [0.1, 0.57, 0] }, 0, rng),
        part(new CylinderGeometry(0.05, 0.02, 1.2, 4), 0, { p: [-0.29, 1.24, 0], r: [0, 0, -0.1] }, 0, rng),
        part(new CylinderGeometry(0.05, 0.02, 1.2, 4), 0, { p: [0.29, 1.24, 0], r: [0, 0, 0.1] }, 0, rng),
      ]),
    )
  },

  leluhur(add, rng) {
    const CLOTH = 0x241f1c
    add('body', merge([
      part(roughen(lathe([[0.48, 0.02], [0.36, 0.6], [0.28, 1.15], [0.36, 1.55], [0.1, 1.75]], 9), 0.02), CLOTH, {}, 0.16, rng),
      part(new CylinderGeometry(0.3, 0.31, 0.14, 9), 0x6b4a22, { p: [0, 1.1, 0] }, 0.08, rng),
      part(new IcosahedronGeometry(0.15, 1), 0xbdb9a6, { p: [0, 1.9, 0.02], s: [0.85, 1.15, 0.9] }, 0.06, rng),
      part(new CylinderGeometry(0.13, 0.16, 0.1, 8), 0x17120f, { p: [0, 2.05, 0] }, 0.1, rng),
      part(box(0.045, 0.02, 0.02), 0xdfe8e0, { p: [-0.045, 1.93, 0.155] }, 0, rng),
      part(box(0.045, 0.02, 0.02), 0xdfe8e0, { p: [0.045, 1.93, 0.155] }, 0, rng),
    ]))
    for (const side of [-1, 1]) {
      add(side < 0 ? 'armL' : 'armR', merge([
        part(new CylinderGeometry(0.075, 0.13, 0.8, 6), CLOTH, { p: [0, -0.38, 0] }, 0.14, rng),
        part(box(0.08, 0.2, 0.06), 0xbdb9a6, { p: [0, -0.86, 0] }, 0.06, rng),
      ]), 1.6, side * 0.4)
    }
  },

  lost(add, rng) {
    add('body', merge([
      part(lathe([[0.34, 0.1], [0.24, 0.7], [0.2, 1.05], [0.23, 1.35], [0.08, 1.48]], 8), 0xdfe3d8, {}, 0.08, rng),
      part(new IcosahedronGeometry(0.14, 1), 0xcfd8cc, { p: [0, 1.63, 0] }, 0.04, rng),
    ]))
  },

  whisper(add, rng) {
    add('body', merge([0, 1, 2].map((i) =>
      part(new TorusGeometry(0.25 + i * 0.08, 0.04, 4, 10), 0x9fbfb8, { p: [0, 0.8 + i * 0.35, 0], r: [1.3, i, 0] }, 0.1, rng),
    )))
  },

  stalker(add, rng) {
    BUILDERS.shadow(add, rng)
  },

  noni(add, rng) {
    const GOWN = 0xe4e3da
    const SKIN = 0xd5d8cc
    const HAIR = 0x5a4326
    add('body', merge([
      part(roughen(lathe([[0.62, 0.02], [0.46, 0.35], [0.24, 0.9], [0.16, 1.05], [0.24, 1.36], [0.09, 1.52]], 12), 0.02), GOWN, {}, 0.08, rng),
      part(new TorusGeometry(0.19, 0.03, 4, 12), 0xb8bbb4, { p: [0, 1.06, 0], r: [Math.PI / 2, 0, 0] }, 0.05, rng),
      part(new IcosahedronGeometry(0.14, 1), SKIN, { p: [0, 1.68, 0.01], s: [0.85, 1.12, 0.9] }, 0.04, rng),
      part(new SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, 1.6), HAIR, { p: [0, 1.72, -0.03] }, 0.2, rng),
      part(new IcosahedronGeometry(0.09, 1), HAIR, { p: [0, 1.76, -0.16] }, 0.2, rng),
      part(box(0.045, 0.03, 0.02), 0x0c0707, { p: [-0.045, 1.71, 0.135] }, 0, rng),
      part(box(0.045, 0.03, 0.02), 0x0c0707, { p: [0.045, 1.71, 0.135] }, 0, rng),
    ]))
    for (const side of [-1, 1]) {
      add(side < 0 ? 'armL' : 'armR', merge([
        part(new CylinderGeometry(0.06, 0.05, 0.62, 6), GOWN, { p: [0, -0.3, 0] }, 0.08, rng),
        part(box(0.05, 0.2, 0.04), SKIN, { p: [0, -0.7, 0] }, 0.04, rng),
      ]), 1.4, side * 0.26)
    }
  },

  'pocong-lawang'(add, rng) {
    BUILDERS.pocong(add, rng)
  },

  corridor(add, rng) {
    BUILDERS.shadow(add, rng)
  },

  echo(add, rng) {
    BUILDERS.whisper(add, rng)
  },
}
