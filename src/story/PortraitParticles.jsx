import { useEffect, useMemo } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { reel, sm } from '../night/tod'
import { createGlyphAtlas, drawGlyphs, WORD_ASPECT } from './glyphAtlas'
import { roseCenter, PORTRAIT_DIST, PORTRAIT_START, PORTRAIT_GATHER, PORTRAIT_FULL } from './timeline'

const TARGETS = { low: 26000, medium: 52000, high: 90000 }
const lin = (b) => Math.pow(Math.min(255, Math.max(0, b)) / 255, 2.2)
const tone = (c) => {
  const lifted = Math.pow(c, 0.86)
  const contrast = (lifted - 0.5) * 1.12 + 0.5
  return Math.min(1.35, Math.max(0, contrast)) * 1.55
}

function samplePortrait(img, target, viewAspect, fov) {
  const ia = img.width / img.height
  const countTarget = Math.max(12000, target)
  const h = Math.max(96, Math.round(Math.sqrt(countTarget / ia)))
  const w = Math.max(96, Math.round(h * ia))
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const cx = cv.getContext('2d', { willReadFrequently: true })
  cx.imageSmoothingEnabled = true
  cx.imageSmoothingQuality = 'high'
  cx.filter = 'contrast(1.08) saturate(1.06) brightness(1.04)'
  cx.drawImage(img, 0, 0, w, h)
  cx.filter = 'none'
  const base = cx.getImageData(0, 0, w, h)
  const data = base.data
  // mild unsharp mask to recover facial detail without adding noisy scanlines
  const blurCv = document.createElement('canvas')
  blurCv.width = w; blurCv.height = h
  const bx = blurCv.getContext('2d', { willReadFrequently: true })
  bx.filter = 'blur(1px)'
  bx.drawImage(cv, 0, 0)
  bx.filter = 'none'
  const blur = bx.getImageData(0, 0, w, h).data
  const sharp = new Uint8ClampedArray(data.length)
  const amt = 0.35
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
  const availW = viewW * (mobile ? 0.94 : 0.90)
  const availH = viewH * (mobile ? 0.80 : 0.80)
  const planeH = Math.min(availH, availW / ia)
  const planeW = planeH * ia
  const shiftUp = viewH * (mobile ? 0.045 : 0.05)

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
      const detail = 1 - Math.abs(luma - 0.5) * 0.35
      color.set([tone(lin(r)), tone(lin(g)), tone(lin(bl))], o)
      seed.set([R(), R(), R(), R()], p4)
      timing.set([PORTRAIT_GATHER + R() * 3.0 + (1 - luma) * 0.35, 2.5 + R() * 1.2, R()], o)
      size[i] = cell * (0.52 + R() * 0.06) * detail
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
  varying vec2 vQuadUv; varying vec3 vCol; varying float vA; varying float vGather;
  void main(){
    ${basis}
    vec3 s = aSeed.xyz;
    float disp = smoothstep(${PORTRAIT_START.toFixed(1)}, ${(PORTRAIT_START + 1.6).toFixed(1)}, uT);
    float g = smoothstep(aTiming.x, aTiming.x + aTiming.y, uT);
    vec3 target = cameraPosition + fw * ${PORTRAIT_DIST.toFixed(1)} + right * aTarget.x + up * aTarget.y;
    vec3 cloud = cameraPosition + fw * (${PORTRAIT_DIST.toFixed(1)} + aMid.z) + right * aMid.x + up * aMid.y
      + vec3(sin(uT * (0.5 + s.x * 0.4) + s.y * 30.0) * 0.28,
             cos(uT * (0.55 + s.z * 0.4) + s.x * 35.0) * 0.28,
             sin(uT * (0.35 + aSeed.w * 0.3) + s.z * 25.0) * 0.2) * (1.0 - g);
    vec3 p = mix(mix(aStart, cloud, disp), target, g);
    float swirl = (sin(disp * 3.14159) * 0.35 + sin(g * 3.14159) * 0.18) * (1.0 - g);
    p += vec3(sin(uT * 0.8 + s.y * 20.0), cos(uT * 0.7 + s.x * 20.0), sin(uT * 0.6 + aSeed.w * 20.0)) * swirl * (0.1 + s.z * 0.2);
    float appear = smoothstep(${PORTRAIT_START.toFixed(1)} + s.x * 0.35, ${(PORTRAIT_START + 0.9).toFixed(1)} + s.x * 0.45, uT);
    float sz = aSize * mix(0.95, 1.0, g);
    vec3 world = p + (right * position.x * ${WORD_ASPECT.toFixed(1)} + up * position.y) * sz;
    vQuadUv = uv;
    vec3 warm = vec3(2.0, 0.45, 0.45);
    vCol = mix(warm, aColor * 1.08, smoothstep(0.0, 0.45, g));
    vA = appear * mix(0.96, 1.0, g);
    vGather = g;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`

const frag = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vQuadUv; varying vec3 vCol; varying float vA; varying float vGather;
  void main(){
    vec4 tex = texture2D(uMap, vQuadUv);
    float a = tex.a;
    if (a < 0.12 || vA < 0.01) discard;
    float edge = smoothstep(0.12, 0.72, a);
    float core = smoothstep(0.45, 0.95, a);
    vec3 glyph = vCol * (0.72 + 1.25 * edge) + vCol * core * 0.18;
    vec3 col = mix(glyph, vCol, smoothstep(0.15, 0.85, vGather));
    gl_FragColor = vec4(col, a * vA);
  }`

const backdropVert = /* glsl */ `
  varying vec2 vUv;
  void main(){
    ${basis}
    vUv = uv;
    vec3 world = cameraPosition + fw * 1.15 + right * position.x * 20.0 + up * position.y * 20.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`
const backdropFrag = /* glsl */ `
  uniform float uFade, uT;
  varying vec2 vUv;
  void main(){
    vec2 p = vUv - 0.5;
    float d = length(p * vec2(1.0, 1.15));
    float vign = smoothstep(0.78, 0.08, d);
    vec3 deep = vec3(0.01, 0.01, 0.015);
    vec3 warm = vec3(0.10, 0.05, 0.02);
    vec3 col = mix(deep, warm, vign * 0.55);
    // soft ambient glow pools behind portrait
    col += vec3(0.55, 0.24, 0.08) * exp(-pow(length(p - vec2(-0.18, 0.08)) * 2.4, 2.0)) * 0.18;
    col += vec3(0.35, 0.18, 0.10) * exp(-pow(length(p - vec2(0.22, -0.12)) * 2.8, 2.0)) * 0.14;
    col += vec3(0.25, 0.12, 0.08) * exp(-pow(length(p - vec2(0.0, 0.28)) * 3.2, 2.0)) * 0.10;
    gl_FragColor = vec4(col, uFade * 0.96);
  }`

const glowVert = /* glsl */ `
  uniform float uT, uFade;
  attribute vec3 aPos;
  attribute vec4 aSeed;
  varying float vA; varying vec3 vCol; varying float vCore;
  void main(){
    ${basis}
    vec3 s = aSeed.xyz;
    float tw = 0.55 + 0.45 * sin(uT * (0.35 + s.x * 0.7) + s.y * 20.0);
    vec3 drift = vec3(
      sin(uT * (0.12 + s.x * 0.18) + s.y * 30.0) * (0.18 + s.z * 0.22),
      cos(uT * (0.10 + s.z * 0.16) + s.x * 24.0) * (0.12 + s.y * 0.18),
      sin(uT * (0.08 + s.y * 0.12) + s.z * 18.0) * 0.08
    );
    vec3 center = cameraPosition + fw * (1.45 + aPos.z) + right * (aPos.x + drift.x) + up * (aPos.y + drift.y);
    vec4 mv = viewMatrix * vec4(center, 1.0);
    float size = (0.018 + aSeed.w * 0.055) * (0.75 + 0.35 * tw);
    gl_PointSize = min(size * 420.0 / -mv.z, 18.0);
    gl_Position = projectionMatrix * mv;
    vA = uFade * (0.10 + 0.22 * tw) * (0.55 + 0.45 * s.z);
    vCol = mix(vec3(1.0, 0.72, 0.32), vec3(1.0, 0.45, 0.25), s.y * 0.35);
    vCore = 0.4 + 0.6 * s.x;
  }`
const glowFrag = /* glsl */ `
  varying float vA; varying vec3 vCol; varying float vCore;
  void main(){
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.18, 0.0, d) * vCore;
    float a = (halo * 0.65 + core) * vA;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vCol * (0.9 + core * 1.2), a);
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

  const { mesh, backdrop, glow, geo, mat, bgMat, glowGeo, glowMat, atlas } = useMemo(() => {
    const d = samplePortrait(tex.image, target, viewAspect, fov)
    const a = createGlyphAtlas()
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('aTarget', new THREE.InstancedBufferAttribute(d.targetPos, 3))
    g.setAttribute('aStart', new THREE.InstancedBufferAttribute(d.start, 3))
    g.setAttribute('aMid', new THREE.InstancedBufferAttribute(d.mid, 3))
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(d.seed, 4))
    g.setAttribute('aTiming', new THREE.InstancedBufferAttribute(d.timing, 3))
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(d.color, 3))
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(d.size, 1))
    g.instanceCount = d.count
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uT: { value: 0 }, uMap: { value: a } },
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    })
    const o = new THREE.Mesh(g, m)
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
    const planeH = Math.min(viewH * (mobile ? 0.80 : 0.80), viewW * (mobile ? 0.94 : 0.90) / (tex.image.width / tex.image.height))
    const planeW = planeH * (tex.image.width / tex.image.height)
    const gg = makeAmbientGlow(quality === 'low' ? 90 : quality === 'medium' ? 140 : 200, planeW, planeH)
    const gm = new THREE.ShaderMaterial({
      vertexShader: glowVert, fragmentShader: glowFrag,
      uniforms: { uT: { value: 0 }, uFade: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    })
    const gp = new THREE.Points(gg, gm)
    gp.frustumCulled = false
    gp.renderOrder = 9

    window.__portraitReady = true
    return { mesh: o, backdrop: bg, glow: gp, geo: g, mat: m, bgMat: bm, glowGeo: gg, glowMat: gm, atlas: a }
  }, [tex, target, viewAspect, fov, quality])

  useEffect(() => {
    let dead = false
    document.fonts?.ready.then(() => {
      if (dead) return
      drawGlyphs(atlas.image)
      atlas.needsUpdate = true
    })
    return () => {
      dead = true
      geo.dispose(); mat.dispose(); atlas.dispose()
      backdrop.geometry.dispose(); bgMat.dispose()
      glowGeo.dispose(); glowMat.dispose()
      delete window.__portraitReady
    }
  }, [geo, mat, atlas, backdrop, bgMat, glowGeo, glowMat])

  useFrame(() => {
    const t = reel.t
    const fade = sm(PORTRAIT_START + 0.8, PORTRAIT_FULL - 3.0, t)
    mat.uniforms.uT.value = t
    bgMat.uniforms.uFade.value = fade
    bgMat.uniforms.uT.value = t
    glowMat.uniforms.uT.value = t
    glowMat.uniforms.uFade.value = fade
  })
  return <><primitive object={backdrop} /><primitive object={glow} /><primitive object={mesh} /></>
}
