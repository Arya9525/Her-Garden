import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { applyTime, applyMoon, updateOverlay } from '../night/Reel'
import { reel, tod, sm } from '../night/tod'
import { storyCamera, STORY_DUR, BLACKOUT_START, BLACKOUT_END, PORTRAIT_REVEAL, PORTRAIT_FULL } from './timeline'
import { reducedMotion } from './modes'

const damp = THREE.MathUtils.damp

/** automatic storytelling clock: plays the garden day -> sunset -> night sequence and
 *  then the 3D rose and portrait inside R3F's single animation loop, without scroll or click. */
export default function CinematicDriver({ duration = STORY_DUR }) {
  const { scene, camera } = useThree()
  const s = useMemo(() => ({
    t: 0, p: new THREE.Vector3(), l: new THREE.Vector3(),
    pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false,
  }), [])

  useEffect(() => {
    window.__story = { get t() { return reel.t }, duration, seek: (t) => { s.t = Math.min(Math.max(0, t), duration) }, get pos() { return camera.position.toArray() }, get look() { return s.l.toArray() } }
    window.storyReady = true
    return () => { delete window.__story; delete window.storyReady }
  }, [duration])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    s.t = Math.min(s.t + dt * (reducedMotion ? 0.45 : 1), duration)
    reel.t = s.t
    applyTime(s.t, scene)
    tod.uStory.value = sm(BLACKOUT_START, BLACKOUT_START + 2.5, s.t)
    tod.uBlackout.value = sm(BLACKOUT_START, BLACKOUT_END, s.t)
    const heading = document.getElementById('bd-heading')
    if (heading) {
      const h = sm(PORTRAIT_FULL - 3.6, PORTRAIT_FULL - 0.8, s.t)
      const y = (1 - h) * 24
      const sc = 0.985 + h * 0.015
      heading.style.opacity = h
      heading.style.transform = `translateX(-50%) translateY(${y}px) scale(${sc})`
      heading.style.filter = `blur(${(1 - h) * 4}px)`
    }
    applyMoon(s.t)
    storyCamera(s.t, s.p, s.l)
    if (!s.init) {
      s.pos.copy(s.p)
      s.look.copy(s.l)
      s.init = true
    } else if (reducedMotion) {
      s.pos.set(damp(s.pos.x, s.p.x, 1.5, dt), damp(s.pos.y, s.p.y, 1.5, dt), damp(s.pos.z, s.p.z, 1.5, dt))
      s.look.set(damp(s.look.x, s.l.x, 1.5, dt), damp(s.look.y, s.l.y, 1.5, dt), damp(s.look.z, s.l.z, 1.5, dt))
    } else {
      s.pos.copy(s.p)
      s.look.copy(s.l)
    }
    camera.position.copy(s.pos)
    camera.lookAt(s.look)
    updateOverlay(s.t)
  }, -11)
  return null
}
