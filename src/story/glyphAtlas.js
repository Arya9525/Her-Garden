import * as THREE from 'three'

export const WORD = 'HAPPY BIRTHDAY'
export const WORD_ASPECT = 8

export function drawGlyphs(cv) {
  const cx = cv.getContext('2d')
  cx.clearRect(0, 0, cv.width, cv.height)
  cx.fillStyle = '#fff'
  cx.textAlign = 'center'
  cx.textBaseline = 'middle'
  const w = cv.width, h = cv.height
  const fontPx = Math.round(h * 0.62)
  cx.font = `800 ${fontPx}px "Manrope", "Arial Black", sans-serif`
  if ('letterSpacing' in cx) cx.letterSpacing = `${Math.round(h * 0.04)}px`
  cx.shadowColor = 'rgba(255,255,255,0.35)'
  cx.shadowBlur = Math.round(h * 0.03)
  cx.fillText(WORD, w / 2, h / 2 + h * 0.03)
  cx.shadowBlur = 0
  cx.fillText(WORD, w / 2, h / 2 + h * 0.03)
  if ('letterSpacing' in cx) cx.letterSpacing = '0px'
}

export function createGlyphAtlas() {
  const cv = document.createElement('canvas')
  cv.width = 2048
  cv.height = 2048 / WORD_ASPECT
  drawGlyphs(cv)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
