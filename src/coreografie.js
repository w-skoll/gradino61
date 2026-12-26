// Le coreografie della Curva Sud: fotografie vere, raddrizzate sulla forma della curva (public/img/coreografie).
// Ogni cartoncino porta il suo pezzo di fotografia; quando sono tutti su, la foto si distende intera.
// Nell'immagine la larghezza sono i 124 gradi della curva, l'altezza va dalla fila 1 alla 75.
// Alfa piena = coreografia, alfa zero = tabellone.
// Sono tutte foto riprese da davanti e stese in modo che da centrocampo si vedano come nella foto.
// "Finche' vedrai" fa eccezione: bandiere vere che sventolano in tutto lo stadio, di fotografato c'e' lo striscione.
// I lati oltre la foto continuano con pezzi della foto stessa (strumenti/coreografie).
// Foto: asroma.com (1999, 2015), asrtalenti.altervista.org (1994, 2010, 2017, 2024, aprile e settembre 2025),
// vocegiallorossa.it (2020), Federico Farcomeni per terraceedition.com (gennaio 2025), asromaultras.org (maggio 2025),
// rivistalaroma.it, romagiallorossa.it e tuttoasroma.it (aprile 2024), fornita dal gruppo (marzo 2025),
// corrieredellosport.it (2013, 2014, gennaio 2026), romatoday.it (maggio 2026).
// Bandiera di Mancini (public/img/topo.webp): foto fornita dal gruppo.
import * as THREE from 'three'
import { foto as scarica } from './immagini.js'
import * as P from './pianta.js'
import { creaSventolata } from './sventolata.js'

const GRADI = 124, Y0 = P.quota(1), ALTO = P.quota(75) - Y0

// foto = nome del file, anno = scritta sul tasto
export const COREOGRAFIE = [
  { foto: '1994', anno: '1994', nome: "C'è solo l'AS Roma", partita: 'Lazio-Roma 0-3, 27 novembre 1994' },
  { foto: '1999', anno: '1999', nome: 'Maggior di Roma', partita: 'Roma-Lazio 4-1, 21 novembre 1999' },
  { foto: '2010', anno: '2010', nome: 'La storia che vi condanna', partita: 'Lazio-Roma 1-2, 18 aprile 2010' },
  { foto: '2013', anno: '2013', nome: 'Il mio nome', partita: 'Roma-Lazio 2-0, 22 settembre 2013' },
  { foto: '2014', anno: '2014', nome: "Dell'amor che non ha prezzo", partita: 'Lazio-Roma 0-0, 9 febbraio 2014' },
  { foto: '2015', anno: '2015', nome: 'Figli di Roma', partita: 'Roma-Lazio 2-2, 11 gennaio 2015' },
  { foto: '2017', anno: '2017', nome: "L'Urbe siamo noi", partita: 'Roma-Lazio 2-1, 18 novembre 2017' },
  { foto: '2020', anno: '2020', nome: 'Questo stemma', partita: 'Roma-Lazio 1-1, 26 gennaio 2020' },
  { foto: '2024', anno: 'Gen 24', nome: 'La scelta di un popolo', partita: 'Lazio-Roma 1-0, 10 gennaio 2024' },
  { foto: '2024-apr', anno: 'Apr 24', nome: "Sei tu l'unica mia sposa", partita: 'Roma-Lazio 1-0, 6 aprile 2024' },
  { foto: '2025-gen', anno: 'Gen 25', nome: 'Anti Lazio', partita: 'Roma-Lazio 2-0, 5 gennaio 2025' },
  { foto: 'finche', anno: 'Mar 25', nome: 'Finché vedrai', partita: 'Roma-Athletic Bilbao 2-1, 6 marzo 2025', bandiere: true },
  { foto: '2025-apr', anno: 'Apr 25', nome: 'Una città, una maglia', partita: 'Lazio-Roma 1-1, 13 aprile 2025' },
  { foto: '2025-mag', anno: 'Mag 25', nome: 'Claudio Ranieri', partita: 'Roma-Milan 3-1, 18 maggio 2025' },
  { foto: '2025-set', anno: 'Set 25', nome: 'Lupus dentibus petit', partita: 'Lazio-Roma 0-1, 21 settembre 2025' },
  { foto: '2026-gen', anno: 'Gen 26', nome: 'Imperitura memoria', partita: 'Roma-Milan 1-1, 25 gennaio 2026' },
  { foto: '2026', anno: 'Mag 26', nome: 'SPQR', partita: 'Roma-Lazio 2-0, 17 maggio 2026' },
]
const PRIMA = 0 // si comincia dal 1994

export function creaCoreografie({ scene, cartella, tempo, leggero }) {
  const vuota = new THREE.Texture(), foto = {}
  // si scarica una coreografia per volta, piu' la successiva
  const prendi = i => foto[i] ||= (() => {
    const f = { pronta: false }
    f.curva = scarica(`${cartella}coreografie/${COREOGRAFIE[i].foto}.webp`, () => { f.pronta = true }, () => { delete foto[i] }); return f
  })()
  const u = { uK: { value: 0 }, uT: tempo }
  const nebbia = 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.044,.0103,.016), 1. - exp(-pow(vD*.0042, 2.)));\n#include <colorspace_fragment>'

  // un cartoncino per posto
  const largo = leggero ? 0.84 : 0.62, pos = [], uv = [], gir = []
  for (let f = 1; f <= 75; f++) {
    if (f === 39 || f === 40) continue
    const r = P.raggio(f), passo = (largo / r) * 57.296
    for (let g = -61.5; g < 61.5; g += passo) {
      if (!P.copribile(g, f)) continue // anche sulle scale: chi sta li' tiene su il suo, cosi' il disegno non si spezza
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

  // la foto intera, distesa sopra la gente
  const telo = (mappa, nu, nv, punto, taglio) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...punto(q.getX(i), q.getY(i)))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...u, uM: { value: mappa } },
      vertexShader: 'uniform float uT; varying vec2 vU; varying float vD; void main(){ vU = uv; vec3 p = position; p.y += sin(uv.x*90. + uT*1.7)*.05 + sin(uv.y*26. - uT*2.2 + uv.x*40.)*.05; vec4 m = modelViewMatrix*vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix*m; }',
      fragmentShader: `uniform float uK, uT; uniform sampler2D uM; varying vec2 vU; varying float vD;
        void main(){ vec4 c = texture2D(uM, vU); ${taglio} if (c.a < .75) discard;
          vec2 q = floor(vU*vec2(250., 74.)); float h = fract(sin(dot(q, vec2(12.98, 78.23)))*43758.5);
          gl_FragColor = vec4(c.rgb * (.93 + .12*h + .03*sin(vU.x*260. + sin(vU.y*20. + uT)*1.6)), 1.); ${nebbia} }`,
    }))
    m.frustumCulled = false; return m
  }
  const filaDaV = v => { let f = 1; while (f < 75 && (P.quota(f) - Y0) / ALTO < v) f++; return f === 39 || f === 40 ? 41 : f }
  const disteso = telo(vuota, 124, 48, (a, v) => { const f = filaDaV(v); return P.punto((a - 0.5) * GRADI, P.raggio(f) - 0.15, Y0 + v * ALTO + 2.45) }, 'if (vU.y > (uK - .5)*2.1 + sin(vU.x*70.)*.02) discard;')
  const sventolata = creaSventolata({ u, nebbia, leggero })
  const gruppo = new THREE.Group(); gruppo.add(cartoncini, disteso, sventolata.gruppo); gruppo.visible = false; scene.add(gruppo)

  function monta(i) {
    const f = foto[i], b = !!COREOGRAFIE[i].bandiere; sventolata.gruppo.visible = b; cartoncini.visible = disteso.visible = !b
    if (b) { sventolata.striscione(f.curva); return }
    cartoncini.material.uniforms.uM.value = disteso.material.uniforms.uM.value = f.curva
  }

  // giro: si alzano, restano su, si abbassano, tocca alla prossima
  let k = 0, su = false, attesa = 0, prossima = PRIMA
  const api = {
    ora: -1, cambia: null, get k() { return k },
    get copre() { return COREOGRAFIE[api.ora]?.bandiere ? 0 : k }, // quanto il telo copre la gente: le bandiere non coprono
    prepara() { prendi(PRIMA) }, // si scarica quando si e' quasi arrivati su
    scegli(i) { if (i === api.ora && su) { attesa = 0; return } prossima = i; su = false },
    aggiorna(dt, attivo) {
      if (!attivo) su = false
      else if (k <= 0 && !su) { if (prendi(prossima).pronta) { api.ora = prossima; prossima = (prossima + 1) % COREOGRAFIE.length; monta(api.ora); prendi(prossima); su = true; attesa = 0; api.cambia?.(api.ora) } }
      else if (su && k >= 1 && (attesa += dt) > (COREOGRAFIE[api.ora].bandiere ? 16 : 8)) su = false
      k = THREE.MathUtils.clamp(k + (su ? dt / 2.8 : -dt / (attivo ? 1.5 : 0.7)), 0, 1)
      u.uK.value = k; gruppo.visible = k > 0.001
    },
  }
  return api
}
