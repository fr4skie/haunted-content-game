import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  Euler,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Rng } from '../core/math'

export interface Place {
  p?: [number, number, number]
  r?: [number, number, number]
  s?: [number, number, number] | number
}

const matrix = new Matrix4()
const color = new Color()
const UP = new Vector3(0, 1, 0)

/**
 * Makes a flat-shaded, vertex-coloured part. All parts share one attribute
 * layout, so a whole prop merges into a single draw call.
 */
export function part(
  source: BufferGeometry,
  hex: number,
  place: Place = {},
  vary = 0.08,
  rng: Rng = Math.random,
): BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone()
  source.dispose()
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position') geo.deleteAttribute(name)
  }
  const { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = place
  const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)
  geo.applyMatrix4(
    matrix.compose(
      new Vector3(...p),
      new Quaternion().setFromEuler(new Euler(...r)),
      scale,
    ),
  )
  geo.computeVertexNormals()
  const count = geo.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 3) {
    color.set(hex).multiplyScalar(1 + (rng() - 0.5) * 2 * vary)
    for (let v = 0; v < 3; v++) color.toArray(colors, (i + v) * 3)
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)

/** A tapered cylinder running between two points. */
export function limb(
  a: Vector3,
  b: Vector3,
  r1: number,
  r2: number,
  hex: number,
  rng: Rng,
  sides = 5,
): BufferGeometry {
  const dir = new Vector3().subVectors(b, a)
  const geo = new CylinderGeometry(r2, r1, dir.length(), sides, 1)
  const q = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  geo.applyMatrix4(
    new Matrix4().compose(
      new Vector3().addVectors(a, b).multiplyScalar(0.5),
      q,
      new Vector3(1, 1, 1),
    ),
  )
  return part(geo, hex, {}, 0.1, rng)
}

/** Moves vertices by position-based noise; shared corners stay welded. */
export function roughen(geo: BufferGeometry, amount: number, seed = 1) {
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const n = (k: number) =>
      (Math.sin((x * 12.9 + y * 78.2 + z * 37.7 + k + seed) * 3.1) * 43.7) % 1
    pos.setXYZ(i, x + n(1) * amount, y + n(2) * amount, z + n(3) * amount)
  }
  return geo
}
