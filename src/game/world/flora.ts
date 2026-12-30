import { BufferAttribute, BufferGeometry, ConeGeometry, IcosahedronGeometry, Vector3 } from 'three'
import type { Rng } from '../core/math'
import { limb, merge, part, roughen } from './kit'

const BARK = 0x6e5f50
const LEAF = 0x4f6b4c

/** Frangipani: a bent trunk that forks into bare arms with sparse leaves. */
export function frangipani(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  const grow = (from: Vector3, dir: Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len)
    parts.push(limb(from, to, r, r * 0.72, BARK, rng, 5, 'bark'))
    if (depth === 0) {
      parts.push(
        part(
          roughen(new IcosahedronGeometry(0.5 + rng() * 0.22, 0), 0.1),
          LEAF,
          { p: [to.x, to.y + 0.1, to.z], s: [1.25, 0.5, 1.25], r: [0, rng() * 3, 0] },
          0.2,
          rng,
        ),
      )
      return
    }
    const forks = depth === 2 ? 3 : 2
    const turn = rng() * Math.PI * 2
    for (let i = 0; i < forks; i++) {
      const a = turn + (i / forks) * Math.PI * 2 + rng() * 0.5
      const next = new Vector3(Math.cos(a), 0.75 + rng() * 0.5, Math.sin(a))
        .addScaledVector(dir, 0.5)
        .normalize()
      grow(to, next, len * (0.66 + rng() * 0.18), r * 0.7, depth - 1)
    }
  }
  const lean = new Vector3(rng() * 0.5 - 0.25, 1, rng() * 0.5 - 0.25).normalize()
  grow(new Vector3(0, -0.2, 0), lean, 1.8, 0.24, 2)
  return merge(parts)
}

/** Dense silhouette tree for the ring outside the walls. */
export function backdropTree(rng: Rng): BufferGeometry {
  const parts = [
    limb(new Vector3(0, -0.5, 0), new Vector3(0.2, 5, 0), 0.4, 0.24, 0x4b4238, rng, 5, 'bark'),
  ]
  for (let i = 0; i < 4; i++) {
    parts.push(
      part(
        roughen(new IcosahedronGeometry(2 + rng() * 0.8, 0), 0.25, i),
        0x37503f,
        {
          p: [rng() * 3 - 1.5, 5 + i * 0.9, rng() * 3 - 1.5],
          s: [1.1, 0.75, 1.1],
        },
        0.18,
        rng,
      ),
    )
  }
  return merge(parts)
}

/** The old banyan that marks the encounter clearing. */
export function banyan(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    parts.push(
      limb(
        new Vector3(Math.cos(a) * 2.3, -0.4, Math.sin(a) * 2.3),
        new Vector3(Math.cos(a + 0.4) * 0.7, 4.4, Math.sin(a + 0.4) * 0.7),
        0.75,
        0.5,
        0x5d5145,
        rng,
        6,
        'bark',
      ),
    )
  }
  parts.push(limb(new Vector3(0, -0.4, 0), new Vector3(0, 6, 0), 1.5, 0.9, 0x5d5145, rng, 7, 'bark'))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.4
    const reach = 4.2 + rng() * 2.6
    const end = new Vector3(Math.cos(a) * reach, 7 + rng() * 2, Math.sin(a) * reach)
    parts.push(limb(new Vector3(0, 5, 0), end, 0.55, 0.2, 0x5d5145, rng, 5, 'bark'))
    parts.push(
      part(
        roughen(new IcosahedronGeometry(2.5 + rng(), 1), 0.3, i),
        0x3d5a45,
        { p: [end.x, end.y + 0.8, end.z], s: [1.25, 0.55, 1.25] },
        0.2,
        rng,
      ),
    )
    for (let k = 0; k < 4; k++) {
      const t = 0.4 + rng() * 0.6
      const top = new Vector3(end.x * t, 5 + (end.y - 5) * t, end.z * t)
      const drop = 1.6 + rng() * 3
      parts.push(
        limb(
          top,
          new Vector3(top.x + rng() * 0.3, top.y - drop, top.z + rng() * 0.3),
          0.05,
          0.02,
          0x6b6152,
          rng,
          3,
          'bark',
        ),
      )
    }
  }
  parts.push(
    part(
      roughen(new IcosahedronGeometry(3.6, 1), 0.35, 20),
      0x35503e,
      { p: [0, 9.6, 0], s: [1.3, 0.6, 1.3] },
      0.2,
      rng,
    ),
  )
  return merge(parts)
}

export function bamboo(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (let i = 0; i < 11; i++) {
    const a = rng() * Math.PI * 2
    const r = rng() * 0.9
    const foot = new Vector3(Math.cos(a) * r, -0.2, Math.sin(a) * r)
    const top = new Vector3(foot.x * 2.3, 4.5 + rng() * 2.2, foot.z * 2.3)
    parts.push(limb(foot, top, 0.07, 0.04, 0x7f8a55, rng, 4))
    for (let k = 0; k < 2; k++) {
      const at = foot.clone().lerp(top, 0.6 + k * 0.3)
      parts.push(
        part(
          new ConeGeometry(0.5, 1.3, 4),
          0x5a7148,
          { p: [at.x, at.y, at.z], r: [2.2 + rng(), rng() * 6, 0], s: [1, 1, 0.35] },
          0.2,
          rng,
        ),
      )
    }
  }
  return merge(parts)
}

/** One clump of flat grass blades; drawn double-sided and instanced. */
export function grassTuft(rng: Rng): BufferGeometry {
  const tri: number[] = []
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2
    const w = 0.035
    const x = Math.cos(a) * 0.1
    const z = Math.sin(a) * 0.1
    const h = 0.25 + rng() * 0.32
    tri.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w)
    tri.push(x + Math.sin(a) * w, 0, z - Math.cos(a) * w)
    tri.push(x * 2.8, h, z * 2.8)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(tri), 3))
  return part(geo, 0x71875a, {}, 0.25, rng)
}
