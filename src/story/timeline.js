import * as THREE from 'three'
import { PATH, heightAt } from '../world/terrain'
import { camPose } from '../night/Reel'
import { DUR, sm } from '../night/tod'

export const GARDEN_END = DUR
export const ROTATE_START = GARDEN_END
export const ROTATE_END = ROTATE_START + 3.4
export const ROSE_APPEAR = ROTATE_END
export const ROSE_VISIBLE_END = ROSE_APPEAR + 4.0
export const ROSE_FADE_END = ROSE_VISIBLE_END + 1.2
export const ROSE_DISAPPEAR = ROSE_FADE_END
export const GARDEN_JOURNEY_START = ROSE_DISAPPEAR
export const BLACKOUT_START = ROSE_DISAPPEAR
export const BLACKOUT_END = BLACKOUT_START + 3.8
export const PORTRAIT_REVEAL = BLACKOUT_END
export const PORTRAIT_START = GARDEN_JOURNEY_START
export const PORTRAIT_GATHER = PORTRAIT_REVEAL + 0.4
export const PORTRAIT_FULL = PORTRAIT_REVEAL + 9.0
export const STORY_DUR = 64
export const PORTRAIT_DIST = 3.0

let _end = null
export function gardenEndPose() {
  if (!_end) {
    const p = new THREE.Vector3(), l = new THREE.Vector3(), f = new THREE.Vector3()
    camPose(GARDEN_END, p, l, f)
    _end = { p, l, f: f.clone() }
  }
  return _end
}

let _roseC = null
export function roseCenter(out = new THREE.Vector3()) {
  if (!_roseC) {
    const { p, f } = gardenEndPose()
    _roseC = p.clone().addScaledVector(f, 2.35).add(new THREE.Vector3(0, 0.9, 0))
  }
  return out.copy(_roseC)
}

const _t = new THREE.Vector3()
const _l = new THREE.Vector3()
const _u = new THREE.Vector3()
const rotY = (v, ang, out) => {
  const c = Math.cos(ang), s = Math.sin(ang)
  return out.set(v.x * c + v.z * s, v.y, -v.x * s + v.z * c)
}

function roseView(t, pos, look) {
  const { p, l, f } = gardenEndPose()
  const C = roseCenter(_t)
  const u = sm(ROTATE_START, ROTATE_END, t)
  const ang = Math.PI * u
  const elev = -0.9 + 1.2 * u
  rotY(f.clone().multiplyScalar(-2.35), ang, _l)
  _l.add(C).add(_u.set(0, elev, 0))
  pos.lerpVectors(p, _l, u)
  rotY(f.clone().multiplyScalar(3.5), ang, _l)
  _l.add(C).add(_u.set(0, 0.02, 0))
  look.lerpVectors(l, _l, u)
  if (t >= ROSE_APPEAR) {
    const sway = Math.sin((t - ROSE_APPEAR) * 0.35) * 0.06
    rotY(f.clone().multiplyScalar(-2.35), Math.PI + sway, _l)
    pos.copy(_l).add(C).add(_u.set(0, 0.3 + 0.04 * Math.sin((t - ROSE_APPEAR) * 0.5), 0))
    rotY(f.clone().multiplyScalar(3.5), Math.PI + sway, _l)
    look.copy(_l).add(C).add(_u.set(0, 0.02, 0))
  }
}

/** full story camera: garden -> 180 degree rotation -> rose -> smooth camera glide while scene fades to black -> portrait */
export function storyCamera(t, pos, look) {
  if (t <= GARDEN_END) return camPose(t, pos, look)
  if (t <= GARDEN_JOURNEY_START) return roseView(t, pos, look)
  roseView(GARDEN_JOURNEY_START, pos, look)
  const fromP = pos.clone(), fromL = look.clone()
  // continuous camera motion while the garden gradually fades to complete black
  const glideEnd = PORTRAIT_REVEAL + 1.2
  const settle = sm(PORTRAIT_REVEAL, PORTRAIT_FULL - 1.0, t)
  const gv = sm(GARDEN_JOURNEY_START, glideEnd, t)
  const u = 0.24 + 0.08 * gv
  const a = PATH.getPointAt(u, _t).clone()
  const b = PATH.getPointAt(Math.min(u + 0.04, 1), _l).clone()
  const fwd = b.sub(a).setY(0).normalize()
  const eye = a.clone().setY(heightAt(a.x, a.z) + 0.95 + Math.sin(t * 0.45) * 0.012)
  const gardenP = eye
  const gardenL = a.addScaledVector(fwd, 6).add(_u.set(0, 0.35, 0))
  const midP = fromP.clone().lerp(gardenP, gv)
  const midL = fromL.clone().lerp(gardenL, gv)

  const pb = portraitBasis()
  const portraitP = pb.eye.clone()
  const portraitL = pb.center.clone()
  pos.lerpVectors(midP, portraitP, settle)
  look.lerpVectors(midL, portraitL, settle)
}

export function portraitBasis() {
  const { p, f } = gardenEndPose()
  const eye = p.clone().addScaledVector(f, 0.35)
  const right = new THREE.Vector3(-f.z, 0, f.x).normalize()
  const up = new THREE.Vector3(0, 1, 0)
  const center = eye.clone().addScaledVector(f, PORTRAIT_DIST).add(new THREE.Vector3(0, 0.04, 0))
  return { eye, f: f.clone(), right, up, center }
}
