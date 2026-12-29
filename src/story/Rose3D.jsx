import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { reel, sm, tod } from '../night/tod'
import ATLAS from '../night/daynight-atlas.json'
import { FOG } from '../world/Landscape'
import { roseCenter, ROSE_APPEAR, ROSE_VISIBLE_END, ROSE_FADE_END } from './timeline'

const HEIGHT = 1.2
const RISE_END = ROSE_APPEAR + 1.3
const BLOOM_START = ROSE_APPEAR + 0.3
const BLOOM_END = RISE_END
const FADE_START = ROSE_VISIBLE_END
const FADE_END = ROSE_FADE_END
const BLOOM_Y = HEIGHT * 0.69

const rect = (r) => [r.u0, 1 - r.v1, r.u1 - r.u0, r.v1 - r.v0]

/** the existing realistic red garden rose rising from below ground and blooming during the night sequence */
export default function Rose3D() {
  const tex = useLoader(THREE.TextureLoader, '/night/daynight-atlas.png')
  const { geo, mat, mesh, uniforms, light, baseY, startY, center } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    const rose = ATLAS.rose, aspect = rose.aspect
    const g = new THREE.PlaneGeometry(HEIGHT * aspect, HEIGHT, 6, 10)
    g.translate(0, HEIGHT / 2, 0)
    const u = {
      uMap: { value: tex },
      uA: { value: new THREE.Vector4(...rect(rose.day)) },
      uB: { value: new THREE.Vector4(...rect(rose.night)) },
      uNight: tod.uNight, uDusk: tod.uDusk, uFog: { value: FOG.color },
      uBloom: { value: 0 }, uT: { value: 0 }, uFade: { value: 0 },
      uGlow: { value: 0 }, uRim: { value: 0 },
    }
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: u,
      vertexShader: /* glsl */ `
        uniform float uBloom, uT, uNight;
        uniform vec4 uA, uB;
        varying vec2 vA, vB, vUv; varying float vT, vDepth;
        void main(){
          float head = smoothstep(0.30, 0.46, uv.y);
          float open = uBloom;
          vec3 p = position;
          vec3 c = vec3(0.0, ${BLOOM_Y.toFixed(3)}, 0.0);
          vec3 d = p - c;
          p = c + vec3(d.x * mix(1.0, mix(0.64, 1.0, open), head),
                       d.y * mix(1.0, mix(0.78, 1.0, open), head), d.z);
          p.x += sin(uT * 0.7 + uv.y * 2.0) * 0.022 * head * head;
          vA = uA.xy + uv * uA.zw;
          vB = uB.xy + uv * uB.zw;
          vUv = uv;
          vT = smoothstep(0.0, 1.0, (uNight - 0.15) / 0.3);
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uNight, uDusk, uFade, uGlow, uRim; uniform vec3 uFog;
        varying vec2 vA, vB, vUv; varying float vT, vDepth;
        void main(){
          vec4 d = texture2D(uMap, vA), n = texture2D(uMap, vB);
          vec4 c = mix(d, n, vT);
          if (c.a < 0.35) discard;
          vec3 day = d.rgb * vec3(1.04, 0.97, 0.88) * mix(1.0, 0.78, uDusk);
          vec3 night = n.rgb * (1.0 + uNight * 0.55);
          vec3 col = mix(day, night, vT);
          col += col * uGlow * vUv.y + vec3(1.0, 0.42, 0.5) * uRim * smoothstep(0.35, 0.9, vUv.y);
          col = mix(col, uFog, smoothstep(18.0, 230.0, vDepth) * (1.0 - uNight * 0.6));
          gl_FragColor = vec4(col, uFade * smoothstep(0.0, 0.38, vUv.y));
        }`,
    })
    const o = new THREE.Mesh(g, m)
    o.frustumCulled = false
    o.visible = false
    const C = roseCenter()
    const l = new THREE.PointLight('#ff9ab0', 0, 4.0, 1.8)
    window.__roseReady = true
    return { geo: g, mat: m, mesh: o, uniforms: u, light: l,
      baseY: C.y - BLOOM_Y + 0.02, startY: C.y - HEIGHT - 1.35, center: C }
  }, [tex])

  useEffect(() => () => {
    geo.dispose(); mat.dispose()
    delete window.__roseReady
  }, [geo, mat])

  useFrame((state) => {
    const t = reel.t
    const u = sm(ROSE_APPEAR, RISE_END, t)
    const rise = 1 - Math.pow(1 - u, 2.2)
    const fade = 1 - sm(FADE_START, FADE_END, t)
    const y = startY + (baseY - startY) * rise
    mesh.position.set(center.x, y, center.z)
    const cam = state.camera
    mesh.rotation.y = Math.atan2(cam.position.x - center.x, cam.position.z - center.z)
      + 0.03 * Math.sin((t - ROSE_APPEAR) * 0.28)
    uniforms.uFade.value = fade
    mesh.visible = t >= ROSE_APPEAR - 0.05 && fade > 0.01

    uniforms.uT.value = t
    uniforms.uBloom.value = sm(BLOOM_START, BLOOM_END, t)
    const nightGlow = 1 - sm(ROSE_APPEAR + 0.7, BLOOM_END, t)
    uniforms.uGlow.value = fade * (0.04 + 0.18 * nightGlow)
    uniforms.uRim.value = fade * (0.06 + 0.12 * nightGlow)

    const lightOn = sm(ROSE_APPEAR + 0.4, RISE_END, t) * fade
    light.intensity = 1.2 * lightOn
    light.position.set(center.x - 0.35, y + BLOOM_Y + 0.25, center.z + 0.6)
  })
  return <><primitive object={mesh} /><primitive object={light} /></>
}
