// Le coreografie della Curva Sud: fotografie vere, raddrizzate sulla forma della curva (public/img/coreografie).
// Ogni cartoncino porta il suo pezzo di fotografia; quando sono tutti su, la foto si distende intera.
// Nell'immagine la larghezza sono i 124 gradi della curva, l'altezza va dalla fila 1 alla 75.
// Alfa piena = dentro la foto, alfa a meta' = lati fuori foto, riempiti con i colori presi dalla foto.
// Foto: asroma.com (1983, 1991, 1994, 1999, 2000, 2024, 2025), Corriere dello Sport (2013, 2020), forza27.com (2015).
// Bandiera di Mancini (public/img/topo.webp): open.online. Prima di pubblicare serve il permesso degli autori.
import * as THREE from 'three'
import * as P from './pianta.js'

const GRADI = 124, Y0 = P.quota(1), ALTO = P.quota(75) - Y0

export const COREOGRAFIE = [
  { anno: '1983', nome: 'Ti amo', partita: 'Lazio-Roma 0-2, 23 ottobre 1983', fascia: true },
  { anno: '1991', nome: 'La Lupa', partita: 'Roma-Lazio 1-1, 6 ottobre 1991', fascia: true },
  { anno: '1994', nome: "C'è solo l'AS Roma", partita: 'Lazio-Roma 0-3, 27 novembre 1994', fascia: true },
  { anno: '1999', nome: 'Maggior di Roma', partita: 'Roma-Lazio 4-1, 21 novembre 1999', fascia: true },
  { anno: '2000', nome: 'Nel nome di Roma', partita: 'Lazio-Roma 0-1, 17 dicembre 2000', fascia: true },
  { anno: '2013', nome: 'Il mio nome', partita: 'Roma-Lazio 2-0, 22 settembre 2013', fascia: false },
  { anno: '2015', nome: 'Figli di Roma', partita: 'Roma-Lazio 2-2, 11 gennaio 2015', fascia: true },
  { anno: '2020', nome: 'Questo stemma', partita: 'Roma-Lazio 1-1, 26 gennaio 2020', fascia: true },
  { anno: '2024', nome: 'ASR', partita: 'Roma-Lazio 1-0, 6 aprile 2024', fascia: false },
  { anno: '2025', nome: 'Una città, una maglia', partita: 'Lazio-Roma 1-1, 13 aprile 2025', fascia: true },
]

export function creaCoreografie({ scene, cartella, tempo, leggero }) {
  const vuota = new THREE.Texture(), foto = {}
  // si scarica una coreografia per volta, piu' la successiva
  const prendi = i => foto[i] ||= (() => {
    const f = { pronta: false }, C = COREOGRAFIE[i]; let n = C.fascia ? 2 : 1
    const carica = nome => { const t = new THREE.TextureLoader().load(`${cartella}coreografie/${nome}.webp`, () => { f.pronta = --n === 0 }, undefined, () => { delete foto[i] }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
    f.curva = carica(C.anno); if (C.fascia) f.fascia = carica(C.anno + '-fascia'); return f
  })()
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
    side: THREE.DoubleSide, uniforms: { ...u, uM: { value: vuota } },
    vertexShader: `uniform float uK, uT; uniform sampler2D uM; attribute vec3 aP; attribute vec2 aU, aG; varying vec2 vU; varying float vL; varying float vD;
      void main(){
        float k = clamp((uK*1.4 - abs(aU.x - .5)*1.3 - aG.y*.3)/.3, 0., 1.); k = k*k*(3. - 2.*k);
        float a = (1. - k)*1.5 - .12 + sin(uT*2.1 + aG.y*50.)*.07;
        vec3 q = position * step(.01, k);
        q = vec3(q.x, q.y*cos(a), q.y*sin(a)); q.y += 1.35 + .62*k + aG.y*.08;
        float s = sin(aG.x), o = cos(aG.x);
        vec4 m = modelViewMatrix * vec4(aP + vec3(q.x*o + q.z*s, q.y, -q.x*s + q.z*o), 1.);
        vU = aU + position.xy/vec2(150., 28.); vL = (.86 + .2*aG.y) * (.62 + .38*k); vD = length(m.xyz); gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `uniform sampler2D uM; varying vec2 vU; varying float vL, vD; void main(){ gl_FragColor = vec4(texture2D(uM, vU).rgb*vL, 1.); ${nebbia} }`,
  }))
  geo.instanceCount = pos.length / 3; cartoncini.frustumCulled = false

  // teli grandi e stendardi, distesi sopra la gente
  const telo = (mappa, nu, nv, punto, taglio) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...punto(q.getX(i), q.getY(i)))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...u, uM: { value: mappa } },
      vertexShader: 'uniform float uT; varying vec2 vU; varying float vD; void main(){ vU = uv; vec3 p = position; p.y += sin(uv.x*90. + uT*1.7)*.05 + sin(uv.y*26. - uT*2.2 + uv.x*40.)*.05; vec4 m = modelViewMatrix*vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix*m; }',
      fragmentShader: `uniform float uK, uT; uniform sampler2D uM; varying vec2 vU; varying float vD;
        void main(){ vec4 c = texture2D(uM, vU); ${taglio} if (c.a < .75) discard;
          gl_FragColor = vec4(c.rgb * (.97 + .03*sin(vU.x*260. + sin(vU.y*20. + uT)*1.6)), 1.); ${nebbia} }`,
    }))
    m.frustumCulled = false; return m
  }
  const filaDaV = v => { let f = 1; while (f < 75 && (P.quota(f) - Y0) / ALTO < v) f++; return f === 39 || f === 40 ? 41 : f }
  const disteso = telo(vuota, 124, 48, (a, v) => { const f = filaDaV(v); return P.punto((a - 0.5) * GRADI, P.raggio(f) - 0.15, Y0 + v * ALTO + 2.45) }, 'if (vU.y > (uK - .5)*2.1 + sin(vU.x*70.)*.02) discard;')
  const mezzo = ((68 / 54.3) * 57.296) / 2
  const nastro = telo(vuota, 60, 2, (a, v) => P.punto((a - 0.5) * 2 * mezzo, 54.3, 4.3 + v * 2.52), 'if (abs(vU.x - .5)*2. > (uK - .4)*1.8) discard;')
  const gruppo = new THREE.Group(); gruppo.add(cartoncini, disteso, nastro); gruppo.visible = false; scene.add(gruppo)

  function monta(i) {
    const f = foto[i]; cartoncini.material.uniforms.uM.value = disteso.material.uniforms.uM.value = f.curva
    nastro.visible = !!f.fascia; if (f.fascia) nastro.material.uniforms.uM.value = f.fascia
  }
  prendi(0)

  // giro: si alzano, restano su, si abbassano, tocca alla prossima
  let k = 0, su = false, attesa = 0, prossima = 0
  const api = {
    ora: -1, cambia: null, get k() { return k },
    scegli(i) { if (i === api.ora && su) { attesa = 0; return } prossima = i; su = false },
    aggiorna(dt, attivo) {
      if (!attivo) su = false
      else if (k <= 0 && !su) { if (prendi(prossima).pronta) { api.ora = prossima; prossima = (prossima + 1) % COREOGRAFIE.length; monta(api.ora); prendi(prossima); su = true; attesa = 0; api.cambia?.(api.ora) } }
      else if (su && k >= 1 && (attesa += dt) > 8) su = false
      k = THREE.MathUtils.clamp(k + (su ? dt / 2.8 : -dt / (attivo ? 1.5 : 0.7)), 0, 1)
      u.uK.value = k; gruppo.visible = k > 0.001
    },
  }
  return api
}
