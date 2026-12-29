import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import World from './World'
import Overlay from './ui/Overlay'
import { REEL, CODE, SCENE_H } from './night/tod'
import { CodeEditor } from './night/CodeEditor'
import { ReelOverlay } from './night/Reel'
import { CINEMATIC, QUALITY } from './story/modes'

// ?q=low | medium | high (default adapts to device). Lower it on laptops with integrated graphics.
export default function App() {
  const quality = QUALITY
  const maxDpr = quality === 'low' ? 1.25 : quality === 'medium' ? 1.5 : 1.75
  return (
    <>
      <div style={CODE ? { position: 'fixed', left: 0, top: 0, width: '100%', height: SCENE_H } : { position: 'fixed', inset: 0 }}>
      <Canvas
        frameloop={REEL ? 'never' : 'always'}
        shadows
        dpr={[1, maxDpr]}
        gl={{ preserveDrawingBuffer: REEL, antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        camera={{ fov: CODE ? 48 : 55, near: 0.05, far: 2000, position: [26, 46, 118] }}
      >
        <Suspense fallback={null}>
          <World quality={quality} />
        </Suspense>
      </Canvas>
      </div>
      {CODE && <><style>{'html,body,#root{background:#000 !important}'}</style><CodeEditor /></>}
      {CINEMATIC && <style>{`
        html,body,#root{background:#000}
        #bd-heading{position:fixed;left:50%;bottom:max(3.5vh,18px);transform:translateX(-50%) translateY(22px);width:min(92vw,980px);text-align:center;pointer-events:none;opacity:0;
          font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;line-height:1;
          background:linear-gradient(180deg,#fffaf2 0%,#ffe2bf 42%,#f2b2a7 100%);
          -webkit-background-clip:text;background-clip:text;color:transparent;
          filter:drop-shadow(0 0 18px rgba(255,176,140,.28)) drop-shadow(0 3px 10px rgba(0,0,0,.85));
          z-index:5;will-change:opacity,transform}
        #bd-heading .bd-main{font-size:clamp(28px,5.4vw,68px);letter-spacing:.22em;text-indent:.22em;white-space:nowrap}
        #bd-heading .bd-rule{width:min(34vw,260px);height:1px;margin:.7em auto 0;
          background:linear-gradient(90deg,transparent,rgba(255,222,186,.82),transparent);box-shadow:0 0 14px rgba(255,190,140,.25)}
        @media (max-width:700px){
          #bd-heading{bottom:max(3.2vh,14px);width:94vw}
          #bd-heading .bd-main{font-size:clamp(18px,5.8vw,34px);letter-spacing:.14em;text-indent:.14em}
          #bd-heading .bd-rule{width:min(52vw,220px);margin-top:.55em}
        }
      `}</style>}
      {REEL || CINEMATIC ? <ReelOverlay /> : <Overlay />}
      {CINEMATIC && <div id="bd-heading"><div className="bd-main">HAPPY BIRTHDAY</div><div className="bd-rule" /></div>}
    </>
  )
}
