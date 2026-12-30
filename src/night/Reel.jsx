import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PATH, heightAt } from '../world/terrain'
import { SUN, FOG } from '../world/Landscape'
import { tod, todAt, reel, sm, MOON, DUR, CODE, SCENE_H } from './tod'
import { updateEditor } from './CodeEditor'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/600.css'
import '@fontsource/great-vibes/400.css'

const SUN_DAY = SUN.clone(), SUN_SET = new THREE.Vector3(-0.56, -0.05, -0.83).normalize()
const FOG_DAY = FOG.color.clone(), FOG_DUSK = new THREE.Color('#e0957f'), FOG_NIGHT = new THREE.Color('#7a7f96')
export { DUR }

/** sets the sun, fog and the time-of-day uniforms for a given moment */
export function applyTime(t, scene) {
  const { dusk, night, bloom } = todAt(t)
  tod.uDusk.value = dusk; tod.uNight.value = night; tod.uBloomT.value = bloom; tod.uStory.value = 0
  SUN.copy(SUN_DAY).lerp(SUN_SET, sm(4, 11, t)).lerp(MOON, night).normalize()
  FOG.color.copy(FOG_DAY).lerp(FOG_DUSK, dusk).lerp(FOG_NIGHT, night)
  if (scene?.fog) scene.fog.color.copy(FOG.color)
}

let _moonForward = null
/** moon direction: up and to the right of where the camera ends up looking, climbing as night falls */
export function applyMoon(t) {
  if (!_moonForward) {
    const fw = camPose(DUR, new THREE.Vector3(), new THREE.Vector3())
    const yaw = 0.2
    _moonForward = {
      x: fw.x * Math.cos(yaw) - fw.z * Math.sin(yaw),
      z: fw.x * Math.sin(yaw) + fw.z * Math.cos(yaw),
    }
  }
  const el = 0.05 + (CODE ? 0.3 : 0.44) * sm(10, 17, t)
  MOON.set(_moonForward.x * Math.cos(el), Math.sin(el), _moonForward.z * Math.cos(el)).normalize()
}

// ---------- the camera move, as a pure function of time ----------
const P0 = 0.19, P1 = 0.282, STOP = 16.5
const _a = new THREE.Vector3(), _b = new THREE.Vector3()
const ease = (x) => x * x * (3 - 2 * x)
/** the plain walk: position, look target and flat forward direction at time t */
export function walkPose(t, pos, look, fwd = new THREE.Vector3()) {
  const u = Math.min(t / STOP, 1)
  const p = P0 + (P1 - P0) * (u * (2 - u))                      // walk, easing to a stop
  const a = PATH.getPointAt(p, _a)
  const dir = PATH.getPointAt(Math.min(p + 0.03, 1), _b).sub(a).setY(0).normalize()
  const yaw = -0.12 + 0.3 * sm(10.5, 16, t)                     // drift from the sunset (left) toward the moon (right)
  fwd.set(dir.x * Math.cos(yaw) - dir.z * Math.sin(yaw), 0, dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw))
  const eye = heightAt(a.x, a.z) + 0.85 + Math.sin(t * 0.8) * 0.02
  const tilt = -0.3 + 0.75 * sm(14, 17.5, t)                    // at the end the view lifts to the sky where the fireflies write
  pos.set(a.x, eye, a.z)
  look.set(a.x + fwd.x * 6, eye + tilt, a.z + fwd.z * 6)
  return fwd
}
// two orbit moves: the camera arcs around a bouquet in daylight, and back the other way around a glowing one at night
export const ARCS = [{ t0: 4.4, t1: 9.8, amp: 0.85, at: 7.1 }, { t0: 10.4, t1: 15.2, amp: -0.9, at: 12.8 }]
const ARC_R = 3.0
export function arcCentre(arc, out = new THREE.Vector3()) {
  const p = new THREE.Vector3(), l = new THREE.Vector3(), f = walkPose(arc.at, p, l)
  return out.copy(p).addScaledVector(f, ARC_R).setY(heightAt(p.x + f.x * ARC_R, p.z + f.z * ARC_R))
}
const _c = new THREE.Vector3(), _r = new THREE.Vector3()
/** fills pos and look for reel time t; also returns the flat forward direction in fwd */
export function camPose(t, pos, look, fwd = new THREE.Vector3()) {
  walkPose(t, pos, look, fwd)
  const a = _a.copy(pos)
  for (const arc of ARCS) {
    const w = ease(sm(arc.t0, arc.t0 + 2.2, t) * (1 - sm(arc.t1 - 2.2, arc.t1, t)))
    if (w <= 0) continue
    if (!arc.C) {   // the bouquet stands where the walk is looking at the middle of the move
      arc.C = arcCentre(arc)
      const p0 = new THREE.Vector3(), l0 = new THREE.Vector3(); walkPose(arc.at, p0, l0)
      arc.r0 = p0.sub(arc.C).setY(0)
    }
    // swing around the bouquet: the angle swells and settles back, then the walk takes over again
    const ang = arc.amp * (2 * (t - arc.t0) / (arc.t1 - arc.t0) - 1)      // sweeps from -amp to +amp: almost a quarter-circle each way
    const c = Math.cos(ang), s = Math.sin(ang), r = arc.r0
    const ox = arc.C.x + r.x * c - r.z * s, oz = arc.C.z + r.x * s + r.z * c
    pos.set(pos.x + (ox - pos.x) * w, pos.y + 0.12 * w, pos.z + (oz - pos.z) * w)
    look.lerp(_c.set(arc.C.x, arc.C.y + 0.55, arc.C.z), w)
  }
  // opening: start high above the valley and spiral down into the flowers
  const e = ease(sm(0, 4.6, t))
  if (e < 1) {
    const k = 1 - e, th = 1.35 * k * k
    const bx = -fwd.x * 30 * k, bz = -fwd.z * 30 * k, c = Math.cos(th), s = Math.sin(th)
    pos.set(a.x + bx * c - bz * s, pos.y + 19 * k * (2 - k) * 0.5 + 9.5 * k * k, a.z + bx * s + bz * c)
    const hl = _b.set(a.x + fwd.x * 70, a.y - 9, a.z + fwd.z * 70)
    look.lerpVectors(hl, look, ease(e))
  }
  return fwd
}

/** reel mode: the page is driven frame by frame through window.setTime(t) */
export function ReelDriver() {
  const { advance, scene, camera } = useThree()
  useEffect(() => {
    window.setTime = (t) => {
      applyMoon(t)
      reel.t = t; applyTime(t, scene); advance(t)
    }
    window.__moon = MOON; window.__cam = camera
    window.reelReady = true
    // in the browser the reel plays by itself and loops; ?render hands the clock to the exporter (render.py)
    let raf = 0
    if (!new URLSearchParams(window.location.search).has('render')) {
      const start = performance.now()
      const loop = () => { window.setTime(((performance.now() - start) / 1000) % DUR); raf = requestAnimationFrame(loop) }
      raf = requestAnimationFrame(loop)
    }
    return () => { cancelAnimationFrame(raf); delete window.setTime }
  }, [advance, scene, camera])
  return null
}

export function ReelCamera() {
  const { camera } = useThree()
  const v = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  useFrame(() => {
    camPose(reel.t, v.p, v.l)
    camera.position.copy(v.p)
    camera.lookAt(v.l)
  })
  return null
}

/** titles for the reel (DOM, over the canvas) */
export function ReelOverlay() {
  const sh = '0 2px 24px rgba(48,24,8,.28), 0 1px 3px rgba(0,0,0,.18)'
  const dust = [
    { left: '18%', top: '8%', size: 3, dur: 6.5, delay: 0 },
    { left: '76%', top: '16%', size: 2.5, dur: 7.2, delay: 1.1 },
    { left: '28%', top: '72%', size: 2, dur: 5.8, delay: 0.6 },
    { left: '68%', top: '78%', size: 3.5, dur: 7.8, delay: 1.8 },
    { left: '10%', top: '48%', size: 2, dur: 6.8, delay: 2.2 },
    { left: '86%', top: '52%', size: 2.5, dur: 6.2, delay: 0.3 },
  ]
  return (
    <div id="reel-ov" style={{ position: 'fixed', left: 0, right: 0, top: 0, height: CODE ? SCENE_H : '100%', overflow: 'hidden', pointerEvents: 'none', color: '#f7ecd8', textAlign: 'center' }}>
      <style>{`
        @keyframes rDust { 0%,100% { transform: translate3d(0,0,0) scale(1); opacity: .18; } 50% { transform: translate3d(0,-10px,0) scale(1.25); opacity: .42; } }
        #r-title .r-dust { position:absolute; border-radius:50%; background: radial-gradient(circle, rgba(255,236,190,.95) 0%, rgba(232,194,120,.35) 45%, rgba(232,194,120,0) 72%); box-shadow: 0 0 10px rgba(255,225,160,.28); animation: rDust var(--dur) ease-in-out infinite; animation-delay: var(--delay); }
        @media (max-width: 700px) { #r-title { top: 118px !important; } #r-title-3 { margin-top: 16px !important; } }
      `}</style>
      <div id="r-clock" style={{ position: 'absolute', top: 60, left: 0, right: 0, font: '600 15px Manrope', letterSpacing: 5, opacity: 0, textShadow: '0 1px 8px rgba(0,0,0,.4)' }} />
      <div id="r-shade" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 520, background: 'linear-gradient(rgba(45,18,4,.42), rgba(45,18,4,.18) 55%, transparent)', opacity: 0 }} />
      <div id="r-title" style={{ position: 'absolute', top: 142, left: 'max(18px, 5vw)', right: 'max(18px, 5vw)', textShadow: sh, opacity: 0 }}>
        {dust.map((d, i) => <span key={i} className="r-dust" style={{ left: d.left, top: d.top, width: d.size, height: d.size, ['--dur']: `${d.dur}s`, ['--delay']: `${d.delay}s` }} />)}
        <div id="r-title-1" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, opacity: 0, transform: 'translateY(10px)', transition: 'opacity 1000ms cubic-bezier(.22,.8,.2,1), transform 1000ms cubic-bezier(.22,.8,.2,1)', marginBottom: 22 }}>
          <span style={{ width: 'clamp(28px,5vw,72px)', height: 1, background: 'linear-gradient(90deg, transparent, rgba(232,200,132,.85))', boxShadow: '0 0 10px rgba(232,200,132,.18)' }} />
          <span style={{ font: '600 clamp(10px,1.2vw,13px) Manrope', letterSpacing: '0.52em', textIndent: '0.52em', color: '#e7c989', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>A WORLD FOR YOU</span>
          <span style={{ width: 'clamp(28px,5vw,72px)', height: 1, background: 'linear-gradient(90deg, rgba(232,200,132,.85), transparent)', boxShadow: '0 0 10px rgba(232,200,132,.18)' }} />
        </div>
        <div id="r-title-2" style={{ opacity: 0, transform: 'translateY(14px)', transition: 'opacity 1200ms cubic-bezier(.22,.8,.2,1), transform 1200ms cubic-bezier(.22,.8,.2,1)', margin: '0 auto', maxWidth: 980 }}>
          <div style={{ font: 'italic 500 clamp(42px,6.2vw,84px)/0.98 "Cormorant Garamond"', letterSpacing: '-0.01em', background: 'linear-gradient(180deg, #fffaf1 0%, #f6e7c8 42%, #e7c989 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 2px 14px rgba(70,35,10,.22)) drop-shadow(0 0 22px rgba(255,232,186,.10))', padding: '0 0.06em 0.08em' }}>some flowers fade...</div>
        </div>
        <div id="r-title-rule" style={{ width: 'min(180px, 34vw)', height: 1, margin: '10px auto 0', background: 'linear-gradient(90deg, transparent, rgba(240,214,156,.72) 20%, rgba(240,214,156,.72) 80%, transparent)', position: 'relative', opacity: 0, transform: 'translateY(10px)', transition: 'opacity 1000ms ease, transform 1000ms ease' }}>
          <span style={{ position: 'absolute', left: '50%', top: '50%', width: 5, height: 5, transform: 'translate(-50%,-50%) rotate(45deg)', background: '#ecd69a', boxShadow: '0 0 10px rgba(255,228,170,.35)' }} />
        </div>
        <div id="r-title-3" style={{ marginTop: 22, font: 'italic 500 clamp(20px,2.45vw,36px)/1.6 "Cormorant Garamond"', color: '#f3e6cd', opacity: 0, transform: 'translateY(10px)', transition: 'opacity 1100ms cubic-bezier(.22,.8,.2,1), transform 1100ms cubic-bezier(.22,.8,.2,1)', letterSpacing: '0.01em' }}>
          <div style={{ textShadow: '0 1px 14px rgba(40,18,6,.18)' }}>but the ones I <span style={{ color: '#ebcc8a', textShadow: '0 0 18px rgba(236,200,126,.16), 0 1px 10px rgba(40,18,6,.18)' }}>planted for you</span></div>
          <div style={{ marginTop: 8, color: '#efe0c4' }}>will bloom through every season.</div>
        </div>
      </div>
    </div>
  )
}
export function updateOverlay(t) {
  const $ = (id) => document.getElementById(id)
  updateEditor(t)
  if (!$('r-clock')) return
  const mins = 17 * 60 + 40 + Math.round(sm(0, DUR, t) * 230)          // 17:40 -> 21:30
  $('r-clock').textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}  ${t < 10 ? '☀' : '☾'}`
  $('r-clock').style.opacity = sm(5, 6, t) * 0.85 * (1 - sm(15.5, 16.5, t))
  $('r-shade').style.opacity = sm(0.05, 0.45, t) * (1 - sm(5.2, 6.0, t))
  const show = sm(0.05, 0.45, t) * (1 - sm(5.2, 6.0, t))
  $('r-title').style.opacity = show
  const setLine = (id, a, b, y = 12) => {
    const el = $(id)
    if (!el) return
    const p = sm(a, b, t) * (1 - sm(5.1, 6.0, t))
    el.style.opacity = p
    el.style.transform = `translateY(${(1 - p) * y}px)`
  }
  setLine('r-title-1', 0.1, 0.95, 10)
  setLine('r-title-2', 0.65, 1.75, 14)
  setLine('r-title-rule', 1.15, 1.9, 10)
  setLine('r-title-3', 1.55, 2.7, 12)
}
