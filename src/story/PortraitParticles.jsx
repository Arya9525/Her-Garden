import { useEffect, useMemo } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { reel, sm } from '../night/tod'
import { roseCenter, PORTRAIT_DIST, PORTRAIT_START, PORTRAIT_GATHER, PORTRAIT_FULL } from './timeline'

const TARGETS = { low: 42000, medium: 90000, high: 150000 }
const lin = (b) => Math.pow(Math.min(255, Math.max(0, b)) / 255, 2.2)
const tone = (c) => {
  const lifted = Math.pow(c, 0.82)
  const contrast = (lifted - 0.5) * 1.18 + 0.5
  return Math.min(1.65, Math.max(0, contrast)) * 1.85
}

function samplePortrait(img, target, viewAspect, fov) {
  const ia = img.width / img.height
  const countTarget = Math.max(12000, target)
  const h = Math.max(120, Math.round(Math.sqrt(countTarget / ia)))
  const w = Math.max(120, Math.round(h * ia))
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const cx = cv.getContext('2d', { willReadFrequently: true })
  cx.imageSmoothingEnabled = true
  cx.imageSmoothingQuality = 'high'
  cx.filter = 'contrast(1.12) saturate(1.08) brightness(1.06)'
  cx.drawImage(img, 0, 0, w, h)
  cx.filter = 'none'
  const base = cx.getImageData(0, 0, w, h)
  const data = base.data
  // mild unsharp mask to recover facial detail without adding noisy scanlines
  const blurCv = document.createElement('canvas')
  blurCv.width = w; blurCv.height = h
  const bx = blurCv.getContext('2d', { willReadFrequently: true })
  bx.filter = 'blur(0.8px)'
  bx.drawImage(cv, 0, 0)
  bx.filter = 'none'
  const blur = bx.getImageData(0, 0, w, h).data
  const sharp = new Uint8ClampedArray(data.length)
  const amt = 0.42
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const v = data[i + c] + (data[i + c] - blur[i + c]) * amt
      sharp[i + c] = Math.min(255, Math.max(0, v))
    }
    sharp[i + 3] = 255
  }

  const viewH = 2 * PORTRAIT_DIST * Math.tan((fov * Math.PI) / 360)
  const viewW = viewH * viewAspect
  const mobile = viewAspect < 0.78
  const availW = viewW * (mobile ? 0.90 : 0.72)
  const availH = viewH * (mobile ? 0.72 : 0.74)
  const planeH = Math.min(availH, availW / ia)
  const planeW = planeH * ia
  const shiftUp = viewH * (mobile ? 0.085 : 0.07)

  const C = roseCenter()
  const cell = planeH / h
  const R = rng(31337)
  const count = w * h
  const targetPos = new Float32Array(count * 3)
  const start = new Float32Array(count * 3)
  const mid = new Float32Array(count * 3)
  const seed = new Float32Array(count * 4)
  const timing = new Float32Array(count * 3)
  const color = new Float32Array(count * 3)
  const size = new Float32Array(count)

  for (let iy = 0; iy < h; iy++) {
    for (let ix = 0; ix < w; ix++) {
      const i = iy * w + ix
      const o = i * 3
      const px = (ix + 0.5) / w - 0.5
      const py = -(iy + 0.5) / h + 0.5
      targetPos.set([px * planeW, py * planeH + shiftUp, 0], o)
      start.set([
        C.x + (R() - 0.5) * 0.45,
        C.y + (R() - 0.5) * 0.45,
        C.z + (R() - 0.5) * 0.3,
      ], o)
      mid.set([
        (R() - 0.5) * planeW * 1.8,
        (R() - 0.5) * planeH * 1.8 + shiftUp,
        (R() - 0.5) * 0.75,
      ], o)
      const p4 = i * 4
      const r = sharp[p4], g = sharp[p4 + 1], bl = sharp[p4 + 2]
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * bl) / 255
      const detail = 0.92 + (1 - Math.abs(luma - 0.52) * 0.45) * 0.18
      const warmLift = 0.10 + (1 - luma) * 0.04
      const pr = tone(lin(r) + warmLift * 0.18)
      const pg = tone(lin(g) + warmLift * 0.10)
      const pb = tone(lin(bl) + warmLift * 0.06)
      // luminous warm-white / champagne with subtle pink in highlights
      const pink = Math.max(0, luma - 0.62) * 0.10
      color.set([Math.min(1.8, pr + pink * 0.12), Math.min(1.7, pg * 0.99), Math.min(1.55, pb * 0.98 + pink * 0.05)], o)
      seed.set([R(), R(), R(), R()], p4)
      timing.set([PORTRAIT_GATHER + R() * 2.8 + (1 - luma) * 0.28, 2.3 + R() * 1.1, R()], o)
      size[i] = cell * (0.56 + R() * 0.05) * detail
    }
  }
  return { count, targetPos, start, mid, seed, timing, color, size }
}

const basis = /* glsl */ `
  vec3 fw = -normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
  vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
`

const vert = /* glsl */ `
  uniform float uT;
  attribute vec3 aTarget, aStart, aMid, aColor;
  attribute vec4 aSeed;
  attribute vec3 aTiming;
  attribute float aSize;
  varying vec3 vCol; varying float vA; varying float vGather; varying float vTw;
  void main(){
    ${basis}
    vec3 s = aSeed.xyz;
    float disp = smoothstep(${PORTRAIT_START.toFixed(1)}, ${(PORTRAIT_START + 1.5).toFixed(1)}, uT);
    float g = smoothstep(aTiming.x, aTiming.x + aTiming.y, uT);
    vec3 target = cameraPosition + fw * (${PORTRAIT_DIST.toFixed(1)} + aSeed.w * 0.035) + right * aTarget.x + up * aTarget.y;
    vec3 cloud = cameraPosition + fw * (${PORTRAIT_DIST.toFixed(1)} + aMid.z) + right * aMid.x + up * aMid.y
      + vec3(sin(uT * (0.45 + s.x * 0.35) + s.y * 30.0) * 0.20,
             cos(uT * (0.5 + s.z * 0.35) + s.x * 35.0) * 0.20,
             sin(uT * (0.32 + aSeed.w * 0.25) + s.z * 25.0) * 0.14) * (1.0 - g);
    vec3 p = mix(mix(aStart, cloud, disp), target, g);
    float swirl = (sin(disp * 3.14159) * 0.24 + sin(g * 3.14159) * 0.12) * (1.0 - g);
    p += vec3(sin(uT * 0.7 + s.y * 20.0), cos(uT * 0.65 + s.x * 20.0), sin(uT * 0.55 + aSeed.w * 20.0)) * swirl * (0.07 + s.z * 0.14);
    // subtle living depth once formed
    p += (right * sin(uT * 0.9 + s.x * 18.0) + up * cos(uT * 0.8 + s.y * 18.0)) * g * 0.004;
    p += fw * sin(uT * 0.7 + s.z * 16.0) * g * 0.006;
    float appear = smoothstep(${PORTRAIT_START.toFixed(1)} + s.x * 0.3, ${(PORTRAIT_START + 0.85).toFixed(1)} + s.x * 0.4, uT);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float tw = 0.88 + 0.12 * sin(uT * (1.2 + s.x * 0.8) + s.y * 40.0);
    float sz = aSize * mix(0.92, 1.0, g) * tw;
    gl_PointSize = min(sz * 1400.0 / -mv.z, 7.5);
    gl_Position = projectionMatrix * mv;
    vec3 warm = vec3(1.75, 1.32, 1.02);
    vCol = mix(warm, aColor * 1.18, smoothstep(0.0, 0.38, g));
    vA = appear * mix(0.96, 1.0, g);
    vGather = g;
    vTw = tw;
  }`

const frag = /* glsl */ `
  varying vec3 vCol; varying float vA; varying float vGather; varying float vTw;
  void main(){
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5 || vA < 0.01) discard;
    float core = smoothstep(0.34, 0.0, r);
    float halo = smoothstep(0.5, 0.12, r);
    float density = mix(0.85, 0.55, vGather);
    vec3 col = mix(vCol * (1.05 + core * 0.55), vCol, vGather);
    float a = mix(halo * 0.85 + core * 0.35, core * 0.92 + halo * 0.12, vGather) * vA * density;
    gl_FragColor = vec4(col * vTw, a);
  }`

const backdropVert = /* glsl */ `
  varying vec2 vUv;
  void main(){
    ${basis}
    vUv = uv;
    vec3 world = cameraPosition + fw * 1.0 + right * position.x * 30.0 + up * position.y * 30.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`
const backdropFrag = /* glsl */ `
  uniform float uFade, uT;
  varying vec2 vUv;
  void main(){
    vec2 p = vUv - 0.5;
    float d = length(p * vec2(0.88, 1.04));
    float vign = smoothstep(1.0, 0.04, d);
    vec3 col = vec3(0.0);
    // subtle cinematic lift behind the portrait only; environment remains pure black
    col += vec3(0.08, 0.062, 0.05) * exp(-pow(d * 2.2, 2.0)) * 0.38 * vign;
    col += vec3(0.03, 0.018, 0.024) * exp(-pow(length(p - vec2(0.0, -0.02)) * 3.2, 2.0)) * 0.12;
    gl_FragColor = vec4(col, uFade);
  }`

const glowVert = /* glsl */ `
  uniform float uT, uFade;
  attribute vec3 aPos;
  attribute vec4 aSeed;
  varying float vA; varying vec3 vCol; varying float vCore;
  void main(){
    ${basis}
    vec3 s = aSeed.xyz;
    float tw = 0.55 + 0.45 * sin(uT * (0.30 + s.x * 0.6) + s.y * 20.0);
    vec3 drift = vec3(
      sin(uT * (0.10 + s.x * 0.16) + s.y * 30.0) * (0.12 + s.z * 0.16),
      cos(uT * (0.09 + s.z * 0.14) + s.x * 24.0) * (0.09 + s.y * 0.12),
      sin(uT * (0.07 + s.y * 0.10) + s.z * 18.0) * 0.05
    );
    vec3 center = cameraPosition + fw * (1.55 + aPos.z) + right * (aPos.x + drift.x) + up * (aPos.y + drift.y);
    vec4 mv = viewMatrix * vec4(center, 1.0);
    float size = (0.010 + aSeed.w * 0.032) * (0.75 + 0.35 * tw);
    gl_PointSize = min(size * 360.0 / -mv.z, 12.0);
    gl_Position = projectionMatrix * mv;
    vA = uFade * (0.05 + 0.12 * tw) * (0.5 + 0.5 * s.z);
    vCol = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.78, 0.74), s.y * 0.18);
    vCore = 0.35 + 0.5 * s.x;
  }`
const glowFrag = /* glsl */ `
  varying float vA; varying vec3 vCol; varying float vCore;
  void main(){
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.16, 0.0, d) * vCore;
    float a = (halo * 0.5 + core) * vA;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vCol * (0.85 + core * 0.8), a);
  }`

function makeAmbientGlow(count, planeW, planeH) {
  const R = rng(2026)
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const angle = R() * Math.PI * 2
    const rad = Math.pow(R(), 0.55)
    const x = Math.cos(angle) * rad * planeW * 0.72
    const y = Math.sin(angle) * rad * planeH * 0.72 + (R() - 0.5) * 0.2
    const z = -0.2 - R() * 0.9
    pos.set([x, y, z], i * 3)
    seed.set([R(), R(), R(), R()], i * 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('aPos', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  return g
}

export default function PortraitParticles({ quality = 'high' }) {
  const tex = useLoader(THREE.TextureLoader, '/assets/portrait.jpeg')
  const { size, camera } = useThree()
  const target = TARGETS[quality] || TARGETS.high
  const viewAspect = size.width / Math.max(1, size.height)
  const fov = camera.fov

  const { mesh, backdrop, glow, geo, mat, bgMat, glowGeo, glowMat } = useMemo(() => {
    const d = samplePortrait(tex.image, target, viewAspect, fov)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(d.start, 3))
    g.setAttribute('aTarget', new THREE.BufferAttribute(d.targetPos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(d.start, 3))
    g.setAttribute('aMid', new THREE.BufferAttribute(d.mid, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(d.seed, 4))
    g.setAttribute('aTiming', new THREE.BufferAttribute(d.timing, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(d.color, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(d.size, 1))
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uT: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false,
    })
    const o = new THREE.Points(g, m)
    o.frustumCulled = false
    o.renderOrder = 10

    const bm = new THREE.ShaderMaterial({
      vertexShader: backdropVert, fragmentShader: backdropFrag,
      uniforms: { uFade: { value: 0 }, uT: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    })
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bm)
    bg.frustumCulled = false
    bg.renderOrder = 8

    const viewH = 2 * PORTRAIT_DIST * Math.tan((fov * Math.PI) / 360)
    const viewW = viewH * viewAspect
    const mobile = viewAspect < 0.78
    const planeH = Math.min(viewH * (mobile ? 0.72 : 0.74), viewW * (mobile ? 0.90 : 0.72) / (tex.image.width / tex.image.height))
    const planeW = planeH * (tex.image.width / tex.image.height)
    const gg = makeAmbientGlow(quality === 'low' ? 70 : quality === 'medium' ? 110 : 160, planeW, planeH)
    const gm = new THREE.ShaderMaterial({
      vertexShader: glowVert, fragmentShader: glowFrag,
      uniforms: { uT: { value: 0 }, uFade: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    })
    const gp = new THREE.Points(gg, gm)
    gp.frustumCulled = false
    gp.renderOrder = 9

    window.__portraitReady = true
    return { mesh: o, backdrop: bg, glow: gp, geo: g, mat: m, bgMat: bm, glowGeo: gg, glowMat: gm }
  }, [tex, target, viewAspect, fov, quality])

  useEffect(() => () => {
    geo.dispose(); mat.dispose()
    backdrop.geometry.dispose(); bgMat.dispose()
    glowGeo.dispose(); glowMat.dispose()
    delete window.__portraitReady
  }, [geo, mat, backdrop, bgMat, glowGeo, glowMat])

  useFrame(() => {
    const t = reel.t
    const fade = sm(PORTRAIT_START + 0.6, PORTRAIT_FULL - 3.4, t)
    mat.uniforms.uT.value = t
    bgMat.uniforms.uFade.value = fade
    bgMat.uniforms.uT.value = t
    glowMat.uniforms.uT.value = t
    glowMat.uniforms.uFade.value = fade * 0.75
  })
  return <><primitive object={backdrop} /><primitive object={glow} /><primitive object={mesh} /></>
}
