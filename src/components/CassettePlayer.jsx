import { useEffect, useRef, useState } from 'react'
import './CassettePlayer.css'

const MUSIC_SRC = '/assets/arz-kiya-hai-anuv-jain-pagalallcom_SWB19Djr.mp3'
const DEFAULT_VOLUME = 0.65
const UNLOCK_EVENTS = [
  ['pointerdown', true],
  ['pointerup', true],
  ['mousedown', true],
  ['touchstart', true],
  ['touchend', true],
  ['click', false],
  ['wheel', true],
  ['keydown', false],
]
const IGNORED_KEYS = new Set(['Escape', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'])

export default function CassettePlayer() {
  const audioRef = useRef(null)
  const rootRef = useRef(null)
  const pausedByUserRef = useRef(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    audio.loop = true
    audio.volume = DEFAULT_VOLUME
    audio.muted = false

    let disposed = false
    let unlocking = false

    const syncState = () => {
      if (!disposed) setPlaying(!audio.paused)
    }

    function removeUnlockListeners() {
      for (const [type] of UNLOCK_EVENTS) {
        window.removeEventListener(type, onFirstInteraction, true)
      }
    }

    const startMutedPlayback = () => {
      if (disposed || pausedByUserRef.current || !audio.paused) return
      audio.muted = true
      const p = audio.play()
      if (p && typeof p.then === 'function') {
        p.then(syncState).catch(syncState)
      } else {
        syncState()
      }
      syncState()
    }

    const startPlayback = () => {
      if (disposed || pausedByUserRef.current) return
      audio.muted = false
      const p = audio.play()
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (disposed) return
          syncState()
          if (!pausedByUserRef.current && !audio.paused && !audio.muted) {
            removeUnlockListeners()
          } else if (!pausedByUserRef.current && audio.paused) {
            startMutedPlayback()
          }
        }).catch(() => {
          if (disposed) return
          syncState()
          if (!unlocking) startMutedPlayback()
        })
      } else {
        syncState()
      }
      syncState()
    }

    function onFirstInteraction(e) {
      if (disposed || pausedByUserRef.current || unlocking) return
      if (e.type === 'keydown' && IGNORED_KEYS.has(e.key)) return
      if (e.target instanceof Element && rootRef.current?.contains(e.target)) return

      unlocking = true
      audio.muted = false
      const finish = () => {
        unlocking = false
        if (disposed) return
        syncState()
        if (!audio.paused && !audio.muted) removeUnlockListeners()
      }
      if (audio.paused) {
        const p = audio.play()
        if (p && typeof p.then === 'function') {
          p.then(finish).catch(finish)
        } else {
          finish()
        }
      } else {
        finish()
      }
    }

    const onCanPlay = () => {
      if (!pausedByUserRef.current && audio.paused && navigator.userActivation?.hasBeenActive) {
        startPlayback()
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !pausedByUserRef.current && audio.paused && navigator.userActivation?.hasBeenActive) {
        startPlayback()
      }
    }

    audio.addEventListener('play', syncState)
    audio.addEventListener('playing', syncState)
    audio.addEventListener('pause', syncState)
    audio.addEventListener('ended', syncState)
    audio.addEventListener('canplay', onCanPlay)

    for (const [type, passive] of UNLOCK_EVENTS) {
      window.addEventListener(type, onFirstInteraction, { capture: true, passive })
    }
    document.addEventListener('visibilitychange', onVisibility)

    startPlayback()

    return () => {
      disposed = true
      removeUnlockListeners()
      document.removeEventListener('visibilitychange', onVisibility)
      audio.removeEventListener('play', syncState)
      audio.removeEventListener('playing', syncState)
      audio.removeEventListener('pause', syncState)
      audio.removeEventListener('ended', syncState)
      audio.removeEventListener('canplay', onCanPlay)
      audio.pause()
    }
  }, [])

  const toggleMusic = () => {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      pausedByUserRef.current = true
      audio.pause()
      setPlaying(false)
      return
    }
    pausedByUserRef.current = false
    audio.muted = false
    setPlaying(true)
    const p = audio.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (!pausedByUserRef.current) setPlaying(!audio.paused)
      }).catch(() => {
        setPlaying(false)
      })
    }
  }

  const label = playing ? 'Pause music' : 'Play music'

  return (
    <div ref={rootRef} className={`cassette-player ${playing ? 'is-playing' : 'is-paused'}`}>
      <audio ref={audioRef} src={MUSIC_SRC} autoPlay loop preload="auto" style={{ display: 'none' }} />
      <button
        type="button"
        className="cassette-player__button"
        onClick={toggleMusic}
        aria-label={label}
        aria-pressed={playing}
        data-playing={playing}
      >
        <span className="cassette-player__body" aria-hidden="true">
          <svg viewBox="0 0 100 100" width="100%" height="100%" focusable="false">
            <defs>
              <linearGradient id="hg-brass-rim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fbebc4" />
                <stop offset="0.45" stopColor="#e2bf79" />
                <stop offset="1" stopColor="#a67c3a" />
              </linearGradient>
              <linearGradient id="hg-brass-body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f3dca6" />
                <stop offset="0.5" stopColor="#cfa458" />
                <stop offset="1" stopColor="#8e662d" />
              </linearGradient>
              <linearGradient id="hg-bell-inner" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#5e3f18" />
                <stop offset="0.6" stopColor="#9a6d2e" />
                <stop offset="1" stopColor="#e0bd74" />
              </linearGradient>
              <linearGradient id="hg-wood-front" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2e241d" />
                <stop offset="1" stopColor="#131010" />
              </linearGradient>
            </defs>

            <path d="M58 29 C67 42 63 54 57 65" fill="none" stroke="url(#hg-brass-body)" strokeWidth="5" strokeLinecap="round" />
            <path d="M58 30 C65 42 61 53 56 64" fill="none" stroke="#5c401b" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />

            <g transform="rotate(-28 48 34)">
              <path d="M26 18 C37 23 48 28 59 31.5 L59 36.5 C48 40 37 45 26 50 Z" fill="url(#hg-brass-body)" stroke="#8e662d" strokeWidth="0.6" />
              <ellipse cx="26" cy="34" rx="9.5" ry="16" fill="url(#hg-brass-rim)" stroke="#f6e3b8" strokeWidth="0.9" />
              <ellipse cx="27.2" cy="34" rx="6.8" ry="12.6" fill="url(#hg-bell-inner)" />
            </g>

            <path d="M23 64 H79 L86 73 H16 Z" fill="#3b2d21" stroke="rgba(232,207,154,0.6)" strokeWidth="0.9" strokeLinejoin="round" />
            <ellipse cx="51" cy="64.5" rx="24" ry="5.5" fill="#121115" stroke="rgba(232,207,154,0.55)" strokeWidth="0.9" />
            <ellipse cx="51" cy="64.5" rx="18.5" ry="4" fill="none" stroke="rgba(255,244,220,0.12)" strokeWidth="0.6" />
            <ellipse cx="51" cy="64.5" rx="13" ry="2.8" fill="none" stroke="rgba(255,244,220,0.1)" strokeWidth="0.6" />
            <ellipse cx="51" cy="64.5" rx="7" ry="1.9" fill="url(#hg-brass-rim)" />
            <ellipse cx="51" cy="64.5" rx="1.3" ry="0.5" fill="#151216" />

            <rect x="16" y="73" width="70" height="15" rx="2" fill="url(#hg-wood-front)" stroke="rgba(232,207,154,0.68)" strokeWidth="1.1" />
            <rect x="20" y="76.5" width="62" height="8" rx="1" fill="none" stroke="rgba(232,207,154,0.28)" strokeWidth="0.7" />
            <rect x="44" y="78" width="14" height="5" rx="1" fill="url(#hg-brass-rim)" opacity="0.88" />

            <path d="M16 76 H10.5 V81 H14.5" fill="none" stroke="#e8cf9a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="15" cy="81" r="2.1" fill="#d9b978" stroke="#5c401b" strokeWidth="0.5" />

            <rect x="20" y="88" width="6" height="2.4" rx="1" fill="#b89252" />
            <rect x="76" y="88" width="6" height="2.4" rx="1" fill="#b89252" />
          </svg>
        </span>

        <span className="cassette-player__badge" aria-hidden="true">
          {playing ? (
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
              <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
            </svg>
          )}
        </span>

        <span className="cassette-player__tooltip" role="tooltip" aria-hidden="true">{label}</span>
      </button>
    </div>
  )
}
