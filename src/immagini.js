// Immagini per lo stadio: si decodificano fuori dal ciclo della pagina, cosi' quando arrivano non fanno scattare lo scorrimento.
import * as THREE from 'three'

let inViaggio = 0, chiAspetta = []
const fatta = () => { if (--inViaggio === 0) { for (const f of chiAspetta) f(); chiAspetta = [] } }
// si avvera quando tutte le immagini chieste finora sono arrivate, o fallite
export const arrivate = () => new Promise(f => (inViaggio ? chiAspetta.push(f) : f()))

export function foto(url, poi, male) {
  inViaggio++
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const pronta = im => { t.image = im; t.needsUpdate = true; try { poi?.(t) } finally { fatta() } }
  const semplice = () => new THREE.ImageLoader().load(url, pronta, undefined, e => { fatta(); male?.(e) })
  if (typeof createImageBitmap !== 'function') { semplice(); return t }
  fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob() })
    .then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    .then(im => { t.flipY = false; try { pronta(im) } catch (e) { console.error(e) } }, semplice)
  return t
}
