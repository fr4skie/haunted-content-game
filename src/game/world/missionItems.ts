import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, CylinderGeometry, Mesh,
  MeshBasicMaterial, PlaneGeometry, TorusGeometry,
} from 'three'
import type { ItemId } from '../config/items'
import { createRng, type Rng } from '../core/math'
import { merge, part } from './kit'
import * as props from './props'

/**
 * Models for the battery and the gate key. Other items still come from props.
 * They use their own seed, so the map's random sequence is not touched.
 */
export function missionItemGeometry(item: ItemId, rng: Rng): BufferGeometry {
  const own = createRng(77)
  if (item === 'battery') {
    return merge([
      part(new CylinderGeometry(0.09, 0.09, 0.28, 10), 0x2f6b4f, { p: [0, 0.14, 0] }, 0.04, own),
      part(new CylinderGeometry(0.092, 0.092, 0.07, 10), 0xd99a3d, { p: [0, 0.22, 0] }, 0.04, own),
      part(new CylinderGeometry(0.035, 0.035, 0.04, 8), 0xc9c9c0, { p: [0, 0.3, 0] }, 0.02, own),
    ])
  }
  if (item === 'gate-key') {
    const iron = 0xb08d4a
    return merge([
      part(new TorusGeometry(0.11, 0.028, 6, 14), iron, { p: [-0.17, 0.05, 0], r: [Math.PI / 2, 0, 0] }, 0.05, own),
      part(new BoxGeometry(0.34, 0.04, 0.045), iron, { p: [0.11, 0.05, 0] }, 0.05, own),
      part(new BoxGeometry(0.04, 0.04, 0.1), iron, { p: [0.19, 0.05, 0.065] }, 0.05, own),
      part(new BoxGeometry(0.04, 0.04, 0.13), iron, { p: [0.26, 0.05, 0.08] }, 0.05, own),
    ])
  }
  return props.itemGeometry(item, rng)
}

/** Faint ground glow, for maps whose pickups have no marker of their own. */
export function missionMarker() {
  const marker = new Mesh(
    new PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: 0xd99a3d,
      transparent: true,
      opacity: 0.18,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  marker.position.y = -0.03
  return marker
}
