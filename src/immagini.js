// Immagini per lo stadio: si decodificano fuori dal ciclo della pagina, cosi' quando arrivano non fanno scattare lo scorrimento.
import * as THREE from 'three'

export function foto(url, poi, male) {
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const pronta = im => { t.image = im; t.needsUpdate = true; poi?.(t) }
  const semplice = () => new THREE.ImageLoader().load(url, pronta, undefined, male)
  if (typeof createImageBitmap !== 'function') { semplice(); return t }
  fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob() })
    .then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    .then(im => { t.flipY = false; pronta(im) }, semplice)
  return t
}
