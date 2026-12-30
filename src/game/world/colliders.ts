import type { Vector3 } from 'three'

interface Circle {
  x: number
  z: number
  r: number
  tall: boolean
}
interface Box {
  x: number
  z: number
  hx: number
  hz: number
  tall: boolean
}

/** Flat 2D collision. Tall objects also block line of sight. */
export class Colliders {
  private circles: Circle[] = []
  private boxes: Box[] = []

  constructor(private bound: number) {}

  circle(x: number, z: number, r: number, tall = true) {
    this.circles.push({ x, z, r, tall })
  }

  box(x: number, z: number, hx: number, hz: number, tall = false) {
    this.boxes.push({ x, z, hx, hz, tall })
  }

  resolve(p: Vector3, radius: number) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.circles) {
        const dx = p.x - c.x
        const dz = p.z - c.z
        const min = c.r + radius
        const d2 = dx * dx + dz * dz
        if (d2 >= min * min) continue
        const d = Math.sqrt(d2) || 0.001
        p.x = c.x + (dx / d) * min
        p.z = c.z + (dz / d) * min
      }
      for (const b of this.boxes) {
        const dx = p.x - b.x
        const dz = p.z - b.z
        if (Math.abs(dx) >= b.hx + radius || Math.abs(dz) >= b.hz + radius) continue
        const cx = Math.max(-b.hx, Math.min(b.hx, dx))
        const cz = Math.max(-b.hz, Math.min(b.hz, dz))
        const ox = dx - cx
        const oz = dz - cz
        const d = Math.hypot(ox, oz)
        if (d >= radius) continue
        if (d > 0.0001) {
          p.x = b.x + cx + (ox / d) * radius
          p.z = b.z + cz + (oz / d) * radius
        } else if (b.hx - Math.abs(dx) < b.hz - Math.abs(dz)) {
          p.x = b.x + (dx < 0 ? -1 : 1) * (b.hx + radius)
        } else {
          p.z = b.z + (dz < 0 ? -1 : 1) * (b.hz + radius)
        }
      }
    }
    const limit = this.bound - radius
    p.x = Math.max(-limit, Math.min(limit, p.x))
    p.z = Math.max(-limit, Math.min(limit, p.z))
  }

  isFree(x: number, z: number, r: number) {
    if (Math.abs(x) > this.bound - r || Math.abs(z) > this.bound - r) return false
    return (
      this.circles.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + r) &&
      this.boxes.every(
        (b) => Math.abs(x - b.x) >= b.hx + r || Math.abs(z - b.z) >= b.hz + r,
      )
    )
  }

  sees(ax: number, az: number, bx: number, bz: number) {
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz || 0.0001
    for (const c of this.circles) {
      if (!c.tall) continue
      const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / len2))
      const ex = ax + dx * t - c.x
      const ez = az + dz * t - c.z
      if (ex * ex + ez * ez < c.r * c.r) return false
    }
    for (const b of this.boxes) {
      if (b.tall && this.crosses(b, ax, az, dx, dz)) return false
    }
    return true
  }

  private crosses(b: Box, ax: number, az: number, dx: number, dz: number) {
    let near = 0
    let far = 1
    for (const [o, d, c, h] of [
      [ax, dx, b.x, b.hx],
      [az, dz, b.z, b.hz],
    ] as const) {
      if (Math.abs(d) < 1e-6) {
        if (Math.abs(o - c) > h) return false
        continue
      }
      const t1 = (c - h - o) / d
      const t2 = (c + h - o) / d
      near = Math.max(near, Math.min(t1, t2))
      far = Math.min(far, Math.max(t1, t2))
      if (near > far) return false
    }
    return true
  }
}
