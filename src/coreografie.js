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

const GRADI = 124, VETRO = 4.22, TESTE = 2.45 // bordo della vetrata, e quanto sta alto il telo sopra i gradoni
// quale altezza della foto va a quale altezza vera: il bordo basso della foto tocca la pista, da meta' in su niente si sposta
const META = 0.52, ALTO = P.quota(75) - P.quota(1), SOPRA = P.quota(1) + TESTE, Y_META = SOPRA + META * ALTO
const inFoto = y => (y >= Y_META ? (y - SOPRA) / ALTO : Math.max(0, (y - 0.12) / (Y_META - 0.12)) * META)
const ONDA = `float onda(vec2 q){ return .2*sin(q.x*.33 + uT*1.1 + 1.3*sin(q.y*.23 + uT*.4)) + .12*sin(q.y*.55 - q.x*.19 + uT*1.4) + .06*sin(q.x*1.3 + q.y*.7 + uT*2.1 + sin(q.y*.9)) + .025*sin(q.x*2.6 - q.y*1.1 + uT*2.8); }`

// foto = nome del file, telo = da dove a dove, nella foto, il telo scavalca la vetrata e scende fino alla pista (il resto si ferma sul bordo della vetrata)
export const COREOGRAFIE = [
  { foto: '1994', telo: [0.29, 0.765], anno: '1994', nome: "C'è solo l'AS Roma", partita: 'Lazio-Roma 0-3, 27 novembre 1994' },
  { foto: '1999', telo: [0.185, 0.82], anno: '1999', nome: 'Maggior di Roma', partita: 'Roma-Lazio 4-1, 21 novembre 1999' },
  { foto: '2010', telo: [0.09, 0.8], anno: '2010', nome: 'La storia che vi condanna', partita: 'Lazio-Roma 1-2, 18 aprile 2010' },
  { foto: '2013', telo: [0.205, 0.78], anno: '2013', nome: 'Il mio nome', partita: 'Roma-Lazio 2-0, 22 settembre 2013' },
  { foto: '2014', telo: [0.155, 0.9], anno: '2014', nome: "Dell'amor che non ha prezzo", partita: 'Lazio-Roma 0-0, 9 febbraio 2014' },
  { foto: '2015', telo: [0.243, 0.79], anno: '2015', nome: 'Figli di Roma', partita: 'Roma-Lazio 2-2, 11 gennaio 2015' },
  { foto: '2017', telo: [0.29, 0.84], anno: '2017', nome: "L'Urbe siamo noi", partita: 'Roma-Lazio 2-1, 18 novembre 2017' },
  { foto: '2020', telo: [0.13, 0.94], anno: '2020', nome: 'Questo stemma', partita: 'Roma-Lazio 1-1, 26 gennaio 2020' },
  { foto: '2024', telo: [0.3, 0.675], anno: '2024', nome: 'La scelta di un popolo', partita: 'Lazio-Roma 1-0, 10 gennaio 2024' },
  { foto: '2024-apr', telo: [0.27, 0.73], anno: '2024', nome: "Sei tu l'unica mia sposa", partita: 'Roma-Lazio 1-0, 6 aprile 2024' },
  { foto: '2025-gen', telo: [0.41, 0.64], anno: '2025', nome: 'Anti Lazio', partita: 'Roma-Lazio 2-0, 5 gennaio 2025' },
  { foto: 'finche', anno: '2025', nome: 'Finché vedrai', partita: 'Roma-Athletic Bilbao 2-1, 6 marzo 2025', bandiere: true },
  { foto: '2025-apr', telo: [0.378, 0.628], anno: '2025', nome: 'Una città, una maglia', partita: 'Lazio-Roma 1-1, 13 aprile 2025' },
  { foto: '2025-mag', telo: [0.338, 0.645], anno: '2025', nome: 'Claudio Ranieri', partita: 'Roma-Milan 3-1, 18 maggio 2025' },
  { foto: '2025-set', telo: [0.19, 0.82], anno: '2025', nome: 'Lupus dentibus petit', partita: 'Lazio-Roma 0-1, 21 settembre 2025' },
  { foto: '2026-gen', telo: [0.4, 0.612], anno: '2026', nome: 'Imperitura memoria', partita: 'Roma-Milan 1-1, 25 gennaio 2026' },
  { foto: '2026', telo: [0.315, 0.662], anno: '2026', nome: 'SPQR', partita: 'Roma-Lazio 2-0, 17 maggio 2026' },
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
      pos.push(...P.punto(g, r + 0.25, P.quota(f))); uv.push((g + 62) / GRADI, inFoto(P.quota(f) + TESTE - 0.2)); gir.push(Math.PI - g / 57.296, Math.random())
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
  // onde e luce sulle pieghe: tecnica presa da Virage FC di Valentin Lungenstrass (licenza MIT, github.com/byvlstr/viragefc)
  const telo = (mappa, nu, nv, punto) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv
    for (let i = 0; i < p.count; i++) { const [dove, v] = punto(q.getX(i), q.getY(i)); p.setXYZ(i, ...dove); q.setY(i, v) }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...u, uM: { value: mappa }, uTelo: { value: new THREE.Vector2(0.3, 0.7) } },
      vertexShader: `uniform float uT; varying vec2 vU, vS; varying float vD, vY; ${ONDA}
        void main(){ vU = uv; vY = position.y; vS = vec2((uv.x - .5)*130., uv.y*48.); float giu = 1. - smoothstep(4., 6., vY); vec3 fuori = normalize(vec3(-position.x, 0., ${P.CENTRO} - position.z));
          float o = onda(vS); vec3 p = position + fuori*mix(o*.3, o*.5 + .32, giu)*step(.2, vY); p.y += o*.55*(1. - giu); vec4 m = modelViewMatrix*vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix*m; }`,
      fragmentShader: `uniform float uK, uT; uniform vec2 uTelo; uniform sampler2D uM; varying vec2 vU, vS; varying float vD, vY; ${ONDA}
        void main(){
          vec4 c = texture2D(uM, vU); if (c.a < .75) discard;
          float dentro = min(vU.x - uTelo.x, uTelo.y - vU.x)*130. + sin(vY*2.3 + vU.x*40.)*.12, su = (uK - .5)*2.1;
          if (vY < ${VETRO.toFixed(2)}) { if (dentro < 0. || (${VETRO.toFixed(2)} - vY)/4. > su*3.) discard; } else if (vU.y > su + ${inFoto(VETRO).toFixed(3)} + sin(vU.x*70.)*.02) discard; // prima scende sulla vetrata, poi sale fino in cima
          vec2 q = floor(vU*vec2(250., 74.)); float h = fract(sin(dot(q, vec2(12.98, 78.23)))*43758.5), o = onda(vS), panno = smoothstep(-1., 2., dentro)*(1. - smoothstep(.34, .5, vU.y));
          vec2 pende = vec2(onda(vS + vec2(.2, 0.)) - o, onda(vS + vec2(0., .2)) - o)/.2; float luce = 1. + (pende.x*.75 - pende.y*.45)*mix(.35, 1., panno);
          float orlo = vY < ${VETRO.toFixed(2)} ? min(smoothstep(0., .14, dentro), smoothstep(.12, .3, vY)) : 1.; // la cucitura e l'ombra del bordo della vetrata
          float bordo = 1. - .22*panno*exp(-pow((vY - ${(VETRO - 0.35).toFixed(2)})*2.6, 2.));
          gl_FragColor = vec4(c.rgb*(.94 + .1*h*(1. - panno))*clamp(luce, .62, 1.3)*bordo*(.72 + .28*orlo), 1.); ${nebbia} }`,
    }))
    m.frustumCulled = false; return m
  }
  // il telo visto di fianco: dalla pista su per la vetrata, sopra il bordo, poi disteso sulle teste [raggio, altezza]
  const fianco = [[53.24, 0.12], [53.3, 1.2], [53.27, 2.4], [53.33, 3.4], [53.38, 4.05], [53.5, VETRO], [53.9, VETRO + 0.12]]
  for (let f = 1; f <= 75; f++) if (f !== 39 && f !== 40) fianco.push([P.raggio(f) - 0.15, P.quota(f) + TESTE])
  const disteso = telo(vuota, 124, fianco.length - 1, (a, v) => { const [r, y] = fianco[Math.round(v * (fianco.length - 1))]
    const g = (a - 0.5) * GRADI, scalini = Math.max(0, 1 - Math.max(0, Math.abs(g - 7) - 1.1) / 1.4) * Math.max(0, 1 - y / 2.3) * 3.3 // davanti al cancello il telo passa sopra gli scalini
    return [P.punto(g, r - scalini, y), inFoto(y)]
  })
  const sventolata = creaSventolata({ u, nebbia, leggero })
  const gruppo = new THREE.Group(); gruppo.add(cartoncini, disteso, sventolata.gruppo); gruppo.visible = false; scene.add(gruppo)

  function monta(i) {
    const f = foto[i], b = !!COREOGRAFIE[i].bandiere; sventolata.gruppo.visible = b; cartoncini.visible = disteso.visible = !b
    if (b) { sventolata.striscione(f.curva); return }
    cartoncini.material.uniforms.uM.value = disteso.material.uniforms.uM.value = f.curva; disteso.material.uniforms.uTelo.value.set(...COREOGRAFIE[i].telo)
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
