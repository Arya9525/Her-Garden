import { REEL } from '../night/tod'

const params = new URLSearchParams(window.location.search)
const request = params.get('q')

export const EXPLORE = !REEL && (params.has('explore') || params.has('interactive') || params.has('p'))
export const CINEMATIC = !REEL && !EXPLORE
export const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function adaptiveQuality() {
  if (request === 'low' || request === 'medium' || request === 'high') return request
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 700
  const cores = navigator.hardwareConcurrency || 8
  const mem = navigator.deviceMemory || 8
  if (mobile && (cores <= 4 || mem <= 4 || window.innerWidth < 500)) return 'low'
  if (mobile || cores <= 4 || mem <= 4) return 'medium'
  return 'high'
}

export const QUALITY = adaptiveQuality()
