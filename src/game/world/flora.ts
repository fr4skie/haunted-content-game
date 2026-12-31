import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Vector3 } from 'three'
import type { Rng } from '../core/math'
import { leaves, limb, merge, part, roughen } from './kit'

const BARK = 0x6e5f50
const LEAF = 0x4f6b4c

/** Frangipani: a bent trunk that forks into bare arms with sparse leaves. */
export function frangipani(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  const grow = (from: Vector3, dir: Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len)
    parts.push(limb(from, to, r, r * 0.72, BARK, rng, 10, 'bark'))
    if (depth === 0) {
      const crown = to.clone().setY(to.y + 0.15)
      parts.push(leaves(crown, [0.75, 0.4, 0.75], 42, 0.42, 0.17, LEAF, rng))
      parts.push(leaves(crown.setY(to.y + 0.4), [0.3, 0.15, 0.3], 8, 0.13, 0.11, 0xe8e0c0, rng))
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

/** Gumpalan gelap di dalam rimbun agar tajuk tidak tembus pandang. */
function core(at: Vector3, radius: number, hex: number, rng: Rng, seed: number): BufferGeometry {
  return part(
    roughen(new IcosahedronGeometry(radius, 1), radius * 0.14, seed),
    hex,
    { p: [at.x, at.y, at.z], s: [1.15, 0.55, 1.15] },
    0.12,
    rng,
    'leaf',
  )
}

/** Dense silhouette tree for the ring outside the walls. */
export function backdropTree(rng: Rng): BufferGeometry {
  const parts = [
    limb(new Vector3(0, -0.5, 0), new Vector3(0.2, 5, 0), 0.4, 0.24, 0x4b4238, rng, 9, 'bark'),
  ]
  for (let i = 0; i < 4; i++) {
    const at = new Vector3(rng() * 3 - 1.5, 5 + i * 0.9, rng() * 3 - 1.5)
    parts.push(core(at, 1.6, 0x2a3e2f, rng, i))
    parts.push(leaves(at, [2.6, 1.7, 2.6], 60, 1.2, 0.6, 0x37503f, rng))
  }
  return merge(parts)
}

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
        12,
        'bark',
      ),
    )
  }
  parts.push(limb(new Vector3(0, -0.4, 0), new Vector3(0, 6, 0), 1.5, 0.9, 0x5d5145, rng, 18, 'bark'))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.4
    const reach = 4.2 + rng() * 2.6
    const end = new Vector3(Math.cos(a) * reach, 7 + rng() * 2, Math.sin(a) * reach)
    parts.push(limb(new Vector3(0, 5, 0), end, 0.55, 0.2, 0x5d5145, rng, 10, 'bark'))
    const crown = end.clone().setY(end.y + 0.8)
    parts.push(core(crown, 1.7, 0x2c4434, rng, i))
    parts.push(leaves(crown, [3.3, 1.5, 3.3], 200, 0.7, 0.34, 0x3d5a45, rng))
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
          6,
          'bark',
        ),
      )
    }
  }
  const top = new Vector3(0, 9.6, 0)
  parts.push(core(top, 2.6, 0x283e30, rng, 20))
  parts.push(leaves(top, [4.6, 2.2, 4.6], 320, 0.8, 0.38, 0x35503e, rng))
  return merge(parts)
}

export function bamboo(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (let i = 0; i < 11; i++) {
    const a = rng() * Math.PI * 2
    const r = rng() * 0.9
    const foot = new Vector3(Math.cos(a) * r, -0.2, Math.sin(a) * r)
    const top = new Vector3(foot.x * 2.3, 4.5 + rng() * 2.2, foot.z * 2.3)
    parts.push(limb(foot, top, 0.075, 0.045, 0x8a9a55, rng, 9, 'bamboo'))
    for (let k = 0; k < 3; k++) {
      const at = foot.clone().lerp(top, 0.55 + k * 0.22)
      parts.push(leaves(at, [0.55, 0.35, 0.55], 16, 0.46, 0.09, 0x657f48, rng))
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

/* ---------------- Pohon mati (Map 01) ---------------- */

const DEAD = 0x51463d
const DEAD_DARK = 0x3d352f

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)

const sidesFor = (r: number) => (r > 0.14 ? 8 : r > 0.05 ? 5 : 3)

/** Ruas meruncing yang dipakai batang, akar, dan ranting. */
const bough = (a: Vector3, b: Vector3, r1: number, r2: number, rng: Rng, hex = DEAD) =>
  limb(a, b, r1, r2, hex, rng, sidesFor(r1), 'bark')

/** Cabang patah-patah tanpa daun. Ujung terakhirnya runcing seperti cakar. */
function deadBranch(
  parts: BufferGeometry[],
  from: Vector3,
  dir: Vector3,
  len: number,
  r: number,
  depth: number,
  rng: Rng,
) {
  const jitter = () => v3(rng() - 0.5, rng() - 0.45, rng() - 0.5)
  const mid = from.clone().addScaledVector(dir, len * 0.5).addScaledVector(jitter(), len * 0.22)
  const bend = dir.clone().addScaledVector(jitter(), 0.7).normalize()
  const to = mid.clone().addScaledVector(bend, len * 0.5)
  const end = depth === 0 ? 0.006 : r * 0.6
  parts.push(bough(from, mid, r, r * 0.8, rng))
  parts.push(bough(mid, to, r * 0.8, end, rng))
  if (depth === 0) return

  const spur = bend.clone().addScaledVector(jitter(), 1.8).normalize()
  parts.push(bough(mid, mid.clone().addScaledVector(spur, len * 0.45), r * 0.35, 0.005, rng, DEAD_DARK))
  const turn = rng() * Math.PI * 2
  for (let i = 0; i < 2; i++) {
    const a = turn + i * Math.PI + rng() * 0.8
    const next = v3(Math.cos(a) * 0.8, 0.15 + rng() * 0.7, Math.sin(a) * 0.8)
      .addScaledVector(bend, 0.7)
      .normalize()
    deadBranch(parts, to, next, len * (0.62 + rng() * 0.2), end, depth - 1, rng)
  }
}

/** Akar yang merambat keluar dari pangkal batang. */
function roots(parts: BufferGeometry[], radius: number, rng: Rng) {
  const turn = rng() * Math.PI * 2
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2 + rng() * 0.6
    const reach = radius * (2.4 + rng() * 1.4)
    parts.push(
      bough(
        v3(0, 0.42, 0),
        v3(Math.cos(a) * reach, -0.08, Math.sin(a) * reach),
        radius * 0.62,
        0.025,
        rng,
        DEAD_DARK,
      ),
    )
  }
}

/** Pohon kering: batang melengkung berakar, ranting tajam, tanpa daun. */
export function deadTree(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  const sway = rng() * Math.PI * 2
  const sx = Math.cos(sway)
  const sz = Math.sin(sway)
  const spine = [
    v3(0, -0.3, 0),
    v3(sx * 0.22, 0.8, sz * 0.22),
    v3(sx * 0.3, 1.7, sz * 0.3),
    v3(-sx * 0.05, 2.6, -sz * 0.05),
    v3(sx * 0.08, 3.5, sz * 0.08),
  ]
  const radii = [0.34, 0.24, 0.19, 0.15, 0.11]
  for (let i = 1; i < spine.length; i++) {
    parts.push(bough(spine[i - 1]!, spine[i]!, radii[i - 1]!, radii[i]!, rng))
  }
  roots(parts, 0.3, rng)

  const turn = rng() * Math.PI * 2
  const starts = [2, 3, 3, 4]
  starts.forEach((node, i) => {
    const a = turn + i * 2.3 + rng() * 0.5
    const dir = v3(Math.cos(a), 0.45 + rng() * 0.6, Math.sin(a)).normalize()
    deadBranch(parts, spine[node]!, dir, 1.35 + rng() * 0.45, radii[node]! * 0.65, 2, rng)
  })
  deadBranch(parts, spine[4]!, v3(sx * 0.3, 1, sz * 0.3).normalize(), 1.2, 0.1, 2, rng)
  return merge(parts)
}

/**
 * Pohon mati dengan satu dahan rendah ke arah -X sebagai gantungan lentera.
 * Dahan melewati titik (-0.62, 3.32, 0), tepat di atas lentera.
 */
export function lanternTree(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  const foot = v3(0, -0.3, 0)
  const waist = v3(0.16, 1.5, 0.05)
  const neck = v3(0, 2.85, 0)
  const crown = v3(0.2, 3.9, 0)
  parts.push(bough(foot, waist, 0.3, 0.2, rng))
  parts.push(bough(waist, neck, 0.2, 0.15, rng))
  parts.push(bough(neck, crown, 0.15, 0.1, rng))
  roots(parts, 0.26, rng)

  const elbow = v3(-0.34, 3.3, 0)
  const tip = v3(-0.8, 3.33, 0)
  parts.push(bough(neck, elbow, 0.11, 0.08, rng))
  parts.push(bough(elbow, tip, 0.08, 0.045, rng))
  parts.push(bough(tip, v3(-1.15, 3.62, 0.12), 0.045, 0.006, rng))

  deadBranch(parts, crown, v3(0.5, 1, 0.3).normalize(), 1.2, 0.09, 2, rng)
  deadBranch(parts, crown, v3(-0.2, 1, -0.5).normalize(), 1.1, 0.08, 2, rng)
  deadBranch(parts, neck, v3(1, 0.5, -0.2).normalize(), 1.2, 0.09, 1, rng)
  return merge(parts)
}

/** Rumpun batang kering yang rapat, pengganti bambu sebagai penghalang pandang. */
export function deadThicket(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.6
    const r = 0.2 + rng() * 0.45
    const foot = v3(Math.cos(a) * r, -0.2, Math.sin(a) * r)
    const lean = v3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize()
    deadBranch(parts, foot, lean, 1.7 + rng() * 0.9, 0.085, 1, rng)
  }
  return merge(parts)
}
