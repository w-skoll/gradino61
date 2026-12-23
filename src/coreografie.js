// Le coreografie della Curva Sud, rifatte a cartoncini. Riferimento: "10 great Roma derby choreographies", asroma.com.
// Ogni coreografia dipinge tre cose: i cartoncini (uno per posto), i teli sopra la gente e la fascia in basso.
// Si disegna in metri come la curva appare dal campo: x da -75 a 75, y da 0 (fila 1) a -28 (ultima fila).
import * as THREE from 'three'
import * as P from './pianta.js'

const W = 150, H = 28, GRADI = 124
const Y0 = P.quota(1), ALTO = P.quota(75) - Y0
const BORDEAUX = '#7f1730', GIALLO = '#f7b21a', ARANCIO = '#e9641c', PANNA = '#f7f1e4', NERO = '#17120f'
const img = {}

const tutto = (x, c) => { x.fillStyle = c; x.fillRect(-W / 2, -H, W, H) }
const forma = (x, c, punti) => { x.fillStyle = c; x.beginPath(); punti.forEach(([a, b], i) => (i ? x.lineTo(a, -b) : x.moveTo(a, -b))); x.closePath(); x.fill() }
const scrivi = (x, t, cx, cy, alto, colore, font = '"Russo One"', largoMax = 200) => {
  x.fillStyle = colore; x.font = `${alto}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText(t, cx, -cy, largoMax)
}
const figura = (x, nome, cx, cy, alto, tinta) => {
  const im = img[nome]; if (!im) return
  const w = (alto * im.width) / im.height
  if (!tinta) return x.drawImage(im, cx - w / 2, -cy - alto / 2, w, alto)
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const k = c.getContext('2d'); k.drawImage(im, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = tinta; k.fillRect(0, 0, c.width, c.height)
  x.drawImage(c, cx - w / 2, -cy - alto / 2, w, alto)
}
const inclinato = (x, cx, cy, ang, f) => { x.save(); x.translate(cx, -cy); x.rotate(ang); f(); x.restore() }
const stendardo = (x, cx, cy, w, h, ang, sfondo, f) => inclinato(x, cx, cy, ang, () => { x.fillStyle = sfondo; x.fillRect(-w / 2, -h / 2, w, h); f?.() })

// ritratto a carboncino: volti generici, cambiano capelli e barba
function ritratto(x, i) {
  x.lineWidth = 0.1; x.strokeStyle = NERO; x.fillStyle = '#d9d3c8'
  x.beginPath(); x.ellipse(0, 0, 0.92, 1.25, 0, 0, 7); x.fill(); x.stroke()
  x.beginPath(); x.moveTo(-1.5, 2); x.quadraticCurveTo(-0.6, 1.5, -0.5, 1); x.moveTo(1.5, 2); x.quadraticCurveTo(0.6, 1.5, 0.5, 1); x.stroke()
  x.fillStyle = '#2b2522'; x.beginPath()
  if (i % 3 === 0) { x.ellipse(0, -0.75, 1, 0.72, 0, Math.PI, 0); x.lineTo(0.8, -0.35); x.lineTo(0, -0.7); x.lineTo(-0.85, -0.3) }
  else if (i % 3 === 1) { x.ellipse(0, -0.45, 1.08, 1.05, 0, Math.PI, 0); x.lineTo(1.05, 0.7); x.lineTo(0.8, -0.3); x.lineTo(-0.8, -0.45); x.lineTo(-1.05, 0.7) }
  else { x.ellipse(0, -0.8, 0.9, 0.52, 0, Math.PI, 0); x.lineTo(0, -0.62) }
  x.fill()
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 0.36, -0.1, 0.15, 0.08, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(s * 0.14, -0.3); x.lineTo(s * 0.58, -0.32); x.stroke() }
  x.beginPath(); x.moveTo(0.02, -0.1); x.lineTo(0.14, 0.32); x.lineTo(-0.08, 0.34); x.moveTo(-0.3, 0.66); x.quadraticCurveTo(0, 0.78, 0.32, 0.62); x.stroke()
  if (i % 4 === 1) { x.globalAlpha = 0.6; x.beginPath(); x.ellipse(0, 0.75, 0.72, 0.5, 0, 0.1, 3); x.fill(); x.globalAlpha = 1 }
}
const maglia = (x, cx, cy, k, c, bordo, ang) => inclinato(x, cx, cy, ang, () => {
  x.scale(k, k); x.fillStyle = c; x.strokeStyle = bordo; x.lineWidth = 0.16; x.beginPath()
  for (const [a, b] of [[-0.35, -1], [-0.9, -0.85], [-1.5, -0.1], [-1.05, 0.2], [-0.8, -0.1], [-0.8, 1.2], [0.8, 1.2], [0.8, -0.1], [1.05, 0.2], [1.5, -0.1], [0.9, -0.85], [0.35, -1], [0, -0.75]]) x.lineTo(a, b)
  x.closePath(); x.fill(); x.stroke()
})

export const COREOGRAFIE = [
  { anno: '1983', nome: 'Ti amo', partita: 'Lazio-Roma 0-2, 23 ottobre 1983',
    fascia: { testo: 'UNA FEDE UNA VOLONTÀ UN TRAGUARDO VINCERE MALGRADO TUTTO', sfondo: '#b7212a', colore: PANNA },
    carte(x) { const c = ['#e8821e', '#f2b21b', '#b3202c', '#f0c04a', '#e8821e', '#8e1a26']; for (let a = -75; a < 75; a += 0.6) for (let b = 0; b < 28; b += 0.36) { x.fillStyle = c[Math.floor(Math.random() * 6)]; x.fillRect(a, -b - 0.36, 0.62, 0.38) } },
    teli(x) { forma(x, '#f6efc9', [[-33, 9.4], [-20, 10.6], [-4, 9.8], [12, 10.8], [30, 9.6], [36, 7.4], [30, 2.2], [14, 1.6], [-6, 2.2], [-27, 1.6], [-30, 4.4]]); scrivi(x, 'TI AMO', 1, 5.9, 8.2, '#cf2b26', '"Russo One"', 54) } },
  { anno: '1991', nome: 'La Lupa', partita: 'Roma-Lazio 1-1, 6 ottobre 1991',
    fascia: { testo: 'COMMANDO ULTRÀ CURVA SUD', sfondo: '#8d1426', colore: PANNA },
    carte(x) { tutto(x, '#d5203f'); forma(x, GIALLO, [[-46, 16], [-34, 21], [-12, 25], [12, 25], [34, 21], [46, 16], [30, 14.4], [-30, 14.4]]); for (const [a, b] of [[-30, 8], [-22, 6.5], [26, 7], [33, 8.5]]) { x.fillStyle = GIALLO; x.fillRect(a, -b, 5, 1.2) } },
    teli(x) { x.fillStyle = '#e39a1c'; x.fillRect(-12.5, -2.6, 25, 2.2); figura(x, 'lupa', 0, 7.7, 11, '#e39a1c'); x.strokeStyle = '#a86a10'; x.lineWidth = 0.18; x.strokeRect(-12.5, -2.6, 25, 2.2) } },
  { anno: '1994', nome: "C'è solo l'AS Roma", partita: 'Lazio-Roma 0-3, 27 novembre 1994',
    fascia: { testo: "C'È SOLO L'A.S. ROMA", sfondo: PANNA, colore: '#c3262b', largo: 0.42 },
    carte(x) { tutto(x, '#d8401f'); x.fillStyle = '#c72d1e'; for (let a = -75; a < 75; a += 3) x.fillRect(a, -28, 1.2, 28) },
    teli(x) { forma(x, PANNA, [[-15, 0.8], [15, 0.8], [13, 16.6], [-13, 16.6]]); figura(x, 'stemma', 0, 8.7, 14.4) } },
  { anno: '1999', nome: 'Maggior di Roma', partita: 'Roma-Lazio 4-1, 21 novembre 1999',
    fascia: { testo: 'TU NON VEDRAI NESSUNA COSA AL MONDO MAGGIOR DI ROMA', sfondo: PANNA, colore: NERO },
    carte(x) { tutto(x, '#b81f24'); x.fillStyle = ARANCIO; x.fillRect(-75, -28, 27, 28); x.fillRect(48, -28, 27, 28); forma(x, PANNA, [[-13, 13.6], [13, 13.6], [20, 28], [-20, 28]]) },
    teli(x) {
      forma(x, '#e9e6df', [[-17, 3], [17, 3], [15.5, 12.6], [-15.5, 12.6]]); figura(x, 'stemma', 7.6, 9.4, 4.6)
      x.fillStyle = NERO; x.strokeStyle = NERO; x.lineWidth = 0.22
      for (let i = 0; i < 15; i++) { const a = -13.6 + i * 1.75 + (i % 3) * 0.3, b = 4.2 + (i % 4) * 0.35; x.beginPath(); x.arc(a, -b - 1.5, 0.42, 0, 7); x.fill(); x.fillRect(a - 0.6, -b - 1, 1.2, 1.9); x.beginPath(); x.moveTo(a + 0.7, -b + 0.6); x.lineTo(a + 1.5, -b - 4.4); x.stroke() }
      stendardo(x, 0, 17, 25, 1.9, 0, PANNA, () => scrivi(x, 'UBI ROMA IBI ULTRAS', 0, 0, 1.6, NERO))
    } },
  { anno: '2013', nome: 'Il mio nome', partita: 'Roma-Lazio 2-0, 22 settembre 2013',
    fascia: { testo: 'IL MIO NOME È IL SIMBOLO DELLA TUA ETERNA SCONFITTA', sfondo: PANNA, colore: NERO },
    carte(x) { tutto(x, BORDEAUX); x.fillStyle = GIALLO; x.fillRect(0, -28, 75, 28) },
    teli(x) {
      for (let i = 0; i < 26; i++) { const a = -62 + i * 5 + Math.sin(i * 7) * 1.4, b = 14.8 + ((i * 37) % 10) * 1.1, giallo = i % 2; if (Math.abs(a) < 12) continue; stendardo(x, a, b, 3.1, 3.3, Math.sin(i * 5) * 0.3, giallo ? '#f0a71d' : BORDEAUX, () => figura(x, 'asr', 0, 0, 2.5, giallo ? BORDEAUX : '#f0a71d')) }
      const L = (t, a, b, w, h, ang, k) => stendardo(x, a, b, w, h, ang, '#f4f2ec', () => scrivi(x, t, 0, 0, h * k, NERO, 'Georgia, serif'))
      L('R', -30, 5.4, 9, 10.4, 0.1, 1); L('O', -18, 5.6, 8.6, 10.4, -0.05, 1); L('a.', -9.6, 8, 5.6, 6, 0.06, 0.95); L('s.', 9.6, 8, 5.6, 6, -0.08, 0.95); L('M', 18, 5.6, 8.6, 10.4, 0.04, 0.86); L('A', 30, 5.4, 9, 10.4, -0.13, 1)
      stendardo(x, 0, 5.4, 11, 10.6, 0, '#f4f2ec'); x.fillStyle = '#7b1a30'; x.beginPath(); x.moveTo(-3.6, -9); x.lineTo(3.6, -9); x.lineTo(3.6, -5); x.quadraticCurveTo(3.2, -2, 0, -0.9); x.quadraticCurveTo(-3.2, -2, -3.6, -5); x.fill()
      inclinato(x, 0, 5.6, 0.62, () => scrivi(x, 'SPQR', 0, 0, 2, '#f0b429', 'Georgia, serif'))
    } },
  { anno: '2015', nome: 'Figli di Roma', partita: 'Roma-Lazio 2-2, 11 gennaio 2015',
    fascia: { testo: 'Figli di Roma capitani e bandiere... questo è il mio vanto che non potrai mai avere!', sfondo: PANNA, colore: NERO, font: 'Satisfy' },
    carte(x) { x.fillStyle = '#e8ab1b'; x.fillRect(-75, -28, 150, 11); x.fillStyle = '#e56a26'; x.fillRect(-75, -17, 150, 9); x.fillStyle = '#9c2038'; x.fillRect(-75, -8, 150, 8) },
    teli(x) { [[-44, 4.6], [-37, 11], [-31, 16.6], [-24, 9], [-14, 5.4], [-8, 11.4], [0, 14], [3, 6], [13, 11.2], [21, 5.2], [31, 10.4], [39, 5], [44, 14.6]].forEach(([a, b], i) => stendardo(x, a, b, 4.9, 6.2, Math.sin(i * 3) * 0.1, '#eeeae1', () => { x.scale(1.4, 1.4); ritratto(x, i) })) } },
  { anno: '2020', nome: 'Questo stemma', partita: 'Roma-Lazio 1-1, 26 gennaio 2020',
    fascia: { testo: 'QUESTO STEMMA HO NELLE VENE   QUESTO STEMMA MI APPARTIENE', sfondo: PANNA, colore: NERO },
    carte(x) { tutto(x, BORDEAUX); x.fillStyle = '#efb81c'; x.fillRect(-75, -28, 75, 28) },
    teli(x) { forma(x, '#e9ae20', [[-17, 1.4], [15, 1.4], [18, 17], [-14, 17]]); forma(x, '#6d1430', [[-17, 1.4], [15, 1.4], [16.6, 8.8], [-15.4, 8.8]]); figura(x, 'lupa', 1.4, 12.8, 6.6, '#5a4632'); figura(x, 'asr', 0, 5, 6.4, '#e9ae20') } },
  { anno: '2024', nome: 'ASR', partita: 'Roma-Lazio 1-0, 6 aprile 2024',
    carte(x) {
      tutto(x, BORDEAUX); x.fillStyle = GIALLO; x.fillRect(-75, -28, 75, 28)
      x.save(); x.beginPath(); x.rect(-75, -28, 73, 28); x.clip(); for (let i = 0; i < 6; i++) forma(x, PANNA, [[-78 + i * 13, 28], [-72 + i * 13, 28], [-52 + i * 13, 0], [-58 + i * 13, 0]]); x.restore()
      for (const [a, b] of [[-0.9, 0], [0.9, 0], [0, 0.8], [0, -0.8], [0.7, 0.6], [-0.7, 0.6], [0.7, -0.6], [-0.7, -0.6]]) figura(x, 'asr', 34 + a, 13.4 + b, 23, PANNA)
      figura(x, 'asr', 34, 13.4, 23, GIALLO)
    } },
  { anno: '2025', nome: 'Una città, una maglia', partita: 'Lazio-Roma 1-1, 13 aprile 2025',
    fascia: { testo: 'UNA CITTÀ, UNA MAGLIA', sfondo: PANNA, colore: NERO, largo: 0.55 },
    carte(x) { tutto(x, '#e2c01c'); x.fillStyle = '#8c1c40'; x.fillRect(-75, -12.6, 150, 12.6) },
    teli(x) {
      forma(x, '#2a2422', [[-19, 1], [19, 1], [15, 15.4], [-15, 15.4]]); forma(x, '#8a1a30', [[-12, 1.2], [12, 1.2], [9.4, 7.6], [4, 9.4], [-4, 9.4], [-9.4, 7.6]])
      inclinato(x, 0, 11.4, 0, () => { x.scale(2.2, 2.2); ritratto(x, 1) }); x.strokeStyle = GIALLO; x.lineWidth = 0.5; x.beginPath(); x.moveTo(-4, -9.2); x.lineTo(0, -7.4); x.lineTo(4, -9.2); x.stroke(); scrivi(x, '10', 0, 4.2, 4, GIALLO)
      const m = [['#8c1c30', GIALLO], [PANNA, '#8c1c30'], ['#2b1c22', GIALLO], ['#b3222c', GIALLO], ['#1f5a35', PANNA]]
      for (let i = 0; i < 22; i++) { const l = i % 2 ? 1 : -1, a = l * (25 + ((i >> 1) % 6) * 6.6), b = 3.4 + (i >> 2) * 3.7 + ((i >> 1) % 3) * 1.2; maglia(x, a, b, 1.5 + (i % 3) * 0.25, ...m[i % 5], l * 0.08) }
    } },
]

export function creaCoreografie({ scene, cartella, tempo, leggero }) {
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { c, x: c.getContext('2d'), t } }
  const lw = leggero ? 2048 : 4096
  const carte = tela(600, 112), teli = tela(lw, Math.round((lw * H) / W)), fascia = tela(lw, Math.round(lw / 27))
  for (const { t } of [teli, fascia]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4 }
  const u = { uK: { value: 0 }, uT: tempo }
  const nebbia = 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.044,.0103,.016), 1. - exp(-pow(vD*.0042, 2.)));\n#include <colorspace_fragment>'

  // un cartoncino per posto
  const largo = leggero ? 0.84 : 0.62, pos = [], uv = [], gir = []
  for (let f = 1; f <= 75; f++) {
    if (f === 39 || f === 40) continue
    const r = P.raggio(f), passo = (largo / r) * 57.296
    for (let g = -61.5; g < 61.5; g += passo) {
      if (!P.libero(g, f)) continue
      pos.push(...P.punto(g, r + 0.25, P.quota(f))); uv.push((g + 62) / GRADI, (P.quota(f) - Y0 + 0.15) / (ALTO + 0.3)); gir.push(Math.PI - g / 57.296, Math.random())
    }
  }
  const geo = new THREE.InstancedBufferGeometry(), quadro = new THREE.PlaneGeometry(largo * 1.02, 0.6)
  geo.index = quadro.index; geo.setAttribute('position', quadro.attributes.position)
  for (const [n, v, k] of [['aP', pos, 3], ['aU', uv, 2], ['aG', gir, 2]]) geo.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(v), k))
  const cartoncini = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...u, uM: { value: carte.t } },
    vertexShader: `uniform float uK, uT; uniform sampler2D uM; attribute vec3 aP; attribute vec2 aU, aG; varying vec3 vC; varying float vD;
      void main(){
        vec4 c = texture2D(uM, aU);
        float k = clamp((uK*1.4 - abs(aU.x - .5)*1.3 - aG.y*.3)/.3, 0., 1.); k = k*k*(3. - 2.*k);
        float a = (1. - k)*1.5 - .12 + sin(uT*2.1 + aG.y*50.)*.07;
        vec3 q = position * step(.5, c.a) * step(.01, k);
        q = vec3(q.x, q.y*cos(a), q.y*sin(a)); q.y += 1.35 + .62*k + aG.y*.08;
        float s = sin(aG.x), o = cos(aG.x);
        vec4 m = modelViewMatrix * vec4(aP + vec3(q.x*o + q.z*s, q.y, -q.x*s + q.z*o), 1.);
        vC = c.rgb * (.8 + .22*aG.y) * (.62 + .38*k); vD = length(m.xyz); gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `varying vec3 vC; varying float vD; void main(){ gl_FragColor = vec4(vC, 1.); ${nebbia} }`,
  }))
  geo.instanceCount = pos.length / 3; cartoncini.frustumCulled = false

  // teli grandi e stendardi, distesi sopra la gente
  const telo = (mappa, nu, nv, punto, taglio) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...punto(q.getX(i), q.getY(i)))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...u, uM: { value: mappa } },
      vertexShader: 'uniform float uT; varying vec2 vU; varying float vD; void main(){ vU = uv; vec3 p = position; p.y += sin(uv.x*90. + uT*1.7)*.09 + sin(uv.y*26. - uT*2.2 + uv.x*40.)*.1; vec4 m = modelViewMatrix*vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix*m; }',
      fragmentShader: `uniform float uK, uT; uniform sampler2D uM; varying vec2 vU; varying float vD;
        void main(){ vec4 c = texture2D(uM, vU); ${taglio} if (c.a < .5) discard;
          gl_FragColor = vec4(c.rgb/max(c.a, .01) * (.9 + .07*sin(vU.x*260. + sin(vU.y*20. + uT)*1.6) + .05*sin(vU.y*60. - uT*2.)), 1.); ${nebbia} }`,
    }))
    m.frustumCulled = false; return m
  }
  const filaDaV = v => { let f = 1; while (f < 75 && (P.quota(f) - Y0) / ALTO < v) f++; return f === 39 || f === 40 ? 41 : f }
  const disteso = telo(teli.t, 124, 48, (a, v) => { const f = filaDaV(v); return P.punto((a - 0.5) * GRADI, P.raggio(f) - 0.15, Y0 + v * ALTO + 2.45) }, 'if (vU.y > (uK - .45)*2. + sin(vU.x*70.)*.02) discard;')
  const mezzo = ((68 / 54.3) * 57.296) / 2
  const nastro = telo(fascia.t, 60, 2, (a, v) => P.punto((a - 0.5) * 2 * mezzo, 54.3, 4.3 + v * 2.52), 'if (abs(vU.x - .5)*2. > (uK - .4)*1.8) discard;')
  const gruppo = new THREE.Group(); gruppo.add(cartoncini, disteso, nastro); gruppo.visible = false; scene.add(gruppo)

  function dipingi(C) {
    for (const [{ c, x, t }, f] of [[carte, C.carte], [teli, C.teli]]) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height)
      x.setTransform(c.width / W, 0, 0, c.height / H, c.width / 2, c.height); if (f === C.teli && C.fascia) x.translate(0, -2.1) // i teli restano sopra la fascia
      f?.call(C, x); t.needsUpdate = true
    }
    const { c, x, t } = fascia, F = C.fascia; x.clearRect(0, 0, c.width, c.height)
    if (F) {
      const l = c.width * (F.largo || 1), h = c.height, font = F.font || '"Russo One"'; let px = h * 0.78
      x.fillStyle = F.sfondo; x.fillRect((c.width - l) / 2, 0, l, h); x.font = `${px}px ${font}`
      const w = x.measureText(F.testo).width; if (w > l * 0.965) px *= (l * 0.965) / w
      x.font = `${px}px ${font}`; x.fillStyle = F.colore; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(F.testo, c.width / 2, h * 0.54)
    }
    t.needsUpdate = true
  }
  for (const n of ['asr', 'stemma', 'lupa']) { const i = new Image(); i.onload = () => { img[n] = i; if (api.ora >= 0) dipingi(COREOGRAFIE[api.ora]) }; i.src = `${cartella}${n}.webp` }

  // giro: si alzano, restano su, si abbassano, tocca alla prossima
  let k = 0, su = false, attesa = 0, prossima = 0
  const api = {
    ora: -1, cambia: null, get k() { return k },
    scegli(i) { if (i === api.ora && su) { attesa = 0; return } prossima = i; su = false },
    aggiorna(dt, attivo) {
      if (!attivo) su = false
      else if (k <= 0 && !su) { api.ora = prossima; prossima = (prossima + 1) % COREOGRAFIE.length; dipingi(COREOGRAFIE[api.ora]); su = true; attesa = 0; api.cambia?.(api.ora) }
      else if (su && k >= 1 && (attesa += dt) > 8) su = false
      k = THREE.MathUtils.clamp(k + (su ? dt / 2.8 : -dt / (attivo ? 1.5 : 0.7)), 0, 1)
      u.uK.value = k; gruppo.visible = k > 0.001
    },
  }
  return api
}
