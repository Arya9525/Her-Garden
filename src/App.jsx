import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import World from './World'
import Overlay from './ui/Overlay'
import { REEL, CODE, SCENE_H, reel } from './night/tod'
import { CodeEditor } from './night/CodeEditor'
import { ReelOverlay } from './night/Reel'
import { CINEMATIC, QUALITY } from './story/modes'
import BirthdayPortrait from './components/BirthdayPortrait'
import CassettePlayer from './components/CassettePlayer'
import WelcomeScreen from './components/WelcomeScreen'
import { PORTRAIT_REVEAL } from './story/timeline'

// ?q=low | medium | high (default adapts to device). Lower it on laptops with integrated graphics.
export default function App() {
  const quality = QUALITY
  const maxDpr = quality === 'low' ? 1.25 : quality === 'medium' ? 1.5 : 1.75
  const [showBirthday, setShowBirthday] = useState(false)
  const [entered, setEntered] = useState(REEL)
  const [welcomeMounted, setWelcomeMounted] = useState(!REEL)
  const [leaving, setLeaving] = useState(false)
  const playerRef = useRef(null)
  const welcomeTimerRef = useRef(null)

  useEffect(() => () => clearTimeout(welcomeTimerRef.current), [])
  useEffect(() => { const i = new Image(); i.src = '/assets/portrait.jpeg' }, [])
  useEffect(() => {
    if (!CINEMATIC) return
    let raf
    const tick = () => {
      const on = reel.t >= PORTRAIT_REVEAL
      setShowBirthday((v) => (v === on ? v : on))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const handleBegin = () => {
    if (entered || leaving) return
    playerRef.current?.startMusic()
    setLeaving(true)
    setEntered(true)
    welcomeTimerRef.current = setTimeout(() => setWelcomeMounted(false), 2100)
  }

  return (
    <>
      <div style={CODE ? { position: 'fixed', left: 0, top: 0, width: '100%', height: SCENE_H } : { position: 'fixed', inset: 0 }}>
      <Canvas
        frameloop={!REEL && entered ? 'always' : 'never'}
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
        #bd-heading{position:fixed;left:50%;bottom:max(4.2vh,22px);transform:translateX(-50%) translateY(24px) scale(.985);width:min(92vw,980px);text-align:center;pointer-events:none;opacity:0;
          font-family:"Cormorant Garamond","Times New Roman",Georgia,serif;font-weight:500;line-height:1;
          color:#f7ead8;z-index:5;will-change:opacity,transform,filter}
        #bd-heading .bd-main{display:inline-block;font-size:clamp(30px,4.8vw,64px);letter-spacing:.28em;text-indent:.28em;white-space:nowrap;
          background:linear-gradient(180deg,#fffdf8 0%,#f7e6c8 38%,#e9cfa1 72%,#f8efe2 100%);
          -webkit-background-clip:text;background-clip:text;color:transparent;
          text-shadow:0 0 24px rgba(255,232,190,.10);
          filter:drop-shadow(0 0 10px rgba(255,226,170,.18)) drop-shadow(0 2px 10px rgba(0,0,0,.92))}
        #bd-heading .bd-rule{width:min(28vw,220px);height:1px;margin:.85em auto 0;
          background:linear-gradient(90deg,transparent,rgba(255,236,205,.72),transparent);box-shadow:0 0 18px rgba(255,220,160,.12);opacity:.9}
        @media (max-width:700px){
          #bd-heading{bottom:max(4.2vh,18px);width:94vw}
          #bd-heading .bd-main{font-size:clamp(20px,5.2vw,34px);letter-spacing:.16em;text-indent:.16em}
          #bd-heading .bd-rule{width:min(44vw,180px);margin-top:.7em}
        }
      `}</style>}
      {REEL || CINEMATIC ? <ReelOverlay /> : <Overlay />}
      {CINEMATIC && !showBirthday && <div id="bd-heading"><div className="bd-main">HAPPY BIRTHDAY</div><div className="bd-rule" /></div>}
      {CINEMATIC && showBirthday && <BirthdayPortrait imageUrl="/assets/portrait.jpeg" />}
      <CassettePlayer ref={playerRef} autoStart={REEL} uiVisible={entered} />
      {welcomeMounted && <WelcomeScreen leaving={leaving} onBegin={handleBegin} />}
    </>
  )
}
