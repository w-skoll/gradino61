import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as P from './pianta.js'
import { GRUPPI } from './gruppi.js'
import { creaNostri, seggiolino, foglio } from './nostri.js'
import { creaCoreografie } from './coreografie.js'
import { creaGiocatori } from './giocatori.js'
import { creaBraccio } from './cinque.js'
import { creaBagliore } from './bagliore.js'
import { CHI } from '../strumenti/persone/chi.mjs'
import { creaVeri, viso } from './veri.js'
import { creaSchiera } from './schiera.js'
import { SCALA, caricaModelli, folla as vestiFolla, soloOmbra, teste, testaDi, specchia, conCarattere } from './persone.js'
import { RUMORE, uRumore } from './rumore.js'
import { foto, arrivate } from './immagini.js'
import { creaCielo } from './cielo.js'

const base = import.meta.env.BASE_URL
let seme = 61
const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647)
const scegli = a => a[Math.floor(caso() * a.length)]
const V = p => new THREE.Vector3(...p)

const GIACCHE = ['#15161c', '#1b1d26', '#24262e', '#101014', '#2c2f3a', '#7b1a2a', '#8c1f30', '#6a1624', '#d99a08', '#fab906', '#5a5d66', '#d8d2c6']
const PELLE = ['#c99477', '#b98062', '#d6a489', '#9c6a4e']
const CAPELLI = ['#17110e', '#241914', '#3a2a1f', '#111', '#7b1a2a', '#55504c']

function tela(w, h, disegna) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  disegna(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

class Quadri { // accumula quadrilateri in un'unica geometria
  constructor() { this.n = 0; this.p = new Float32Array(1536); this.u = new Float32Array(1024) }
  add(a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const i = this.n++ * 12, j = (i / 3) * 2
    if (i + 12 > this.p.length) for (const k of ['p', 'u']) { const t = new Float32Array(this[k].length * 2); t.set(this[k]); this[k] = t }
    const { p, u } = this
    for (let k = 0; k < 3; k++) { p[i + k] = a[k]; p[i + 3 + k] = b[k]; p[i + 6 + k] = c[k]; p[i + 9 + k] = d[k] }
    for (let k = 0; k < 8; k++) u[j + k] = uv[k]
  }
  geo() {
    const g = new THREE.BufferGeometry(), { n } = this, I = new (n * 4 > 65535 ? Uint32Array : Uint16Array)(n * 6)
    for (let q = 0; q < n; q++) { const v = q * 4; I.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6) }
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 8), 2))
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); return g
  }
}
// fra un pezzo e l'altro della costruzione la pagina torna libera: scorre e risponde ai tocchi
let lavora = 0 // quando e' cominciato il pezzo in corso: sotto i 12 millesimi si tira dritto
const respiro = async () => { if (performance.now() - lavora < 12) return; await (globalThis.scheduler?.yield ? scheduler.yield() : new Promise(f => setTimeout(f))); lavora = performance.now() }

// una forma grande divisa a spicchi intorno alla curva: quelli alle spalle non si disegnano. I punti restano in comune
function aSpicchi(g, n) {
  const p = g.attributes.position.array, I = g.index.array, liste = Array.from({ length: n }, () => []), v = new THREE.Vector3()
  for (let i = 0; i < I.length; i += 6) { const a = I[i] * 3, b = I[i + 2] * 3; liste[Math.min(n - 1, Math.floor((Math.atan2(p[a] + p[b], (p[a + 2] + p[b + 2]) - P.CENTRO * 2) / (Math.PI * 2) + 0.5) * n))].push(i) }
  return liste.filter(l => l.length).map(l => {
    const h = new THREE.BufferGeometry(), J = new I.constructor(l.length * 6), box = new THREE.Box3(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k])
    l.forEach((i, q) => { for (let k = 0; k < 6; k++) { const x = I[i + k]; J[q * 6 + k] = x; box.expandByPoint(v.fromArray(p, x * 3)) } })
    h.setIndex(new THREE.BufferAttribute(J, 1)); h.boundingBox = box; h.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return h
  })
}

export async function creaOlimpico(canvas, { leggero, luce: oraLuce = { giorno: 0, tramonto: 0 } }) {
  lavora = performance.now()
  let api = { sporca() {} } // quella vera arriva in fondo, le immagini possono arrivare prima
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, leggero ? 1.5 : 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const scene = new THREE.Scene(), bagliore = creaBagliore(renderer, { leggero })
  scene.fog = new THREE.FogExp2('#3b1a22', 0.0042)
  const camera = new THREE.PerspectiveCamera(60, 1, 0.12, 600)
  const diffusa = new THREE.HemisphereLight('#c4c0d2', '#5a3632', 1.45); scene.add(diffusa)
  const fari = new THREE.DirectionalLight('#fff1dc', 2.7); fari.position.set(52, 62, -46); scene.add(fari, fari.target)
  // ombre vere solo intorno a chi guarda: la zona illuminata si sposta con la camera
  const VERSO = new THREE.Vector3(52, 62, -46).normalize(), RAGGIO = leggero ? 7 : 10, LATO = leggero ? 1024 : 2048
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; fari.castShadow = true; fari.shadow.mapSize.set(LATO, LATO); fari.shadow.bias = -0.0006; fari.shadow.normalBias = 0.025; fari.shadow.radius = 2.5
  Object.assign(fari.shadow.camera, { left: -RAGGIO, right: RAGGIO, top: RAGGIO, bottom: -RAGGIO, near: 1, far: 90 }); fari.shadow.camera.updateProjectionMatrix()
  const centroOmbra = new THREE.Vector3(), guarda = new THREE.Vector3()
  // la mappa si sposta a passi interi di pixel, visti dalla luce: i bordi non sfarfallano e si ridisegna solo quando il passo cambia
  const DX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), VERSO).normalize(), DY = new THREE.Vector3().crossVectors(VERSO, DX), PASSO = (Math.round((0.5 * LATO) / (RAGGIO * 2)) * RAGGIO * 2) / LATO
  const ombre = () => {
    camera.getWorldDirection(guarda); centroOmbra.copy(camera.position).addScaledVector(guarda, RAGGIO * 0.62)
    const a = Math.round(centroOmbra.dot(DX) / PASSO) * PASSO, b = Math.round(centroOmbra.dot(DY) / PASSO) * PASSO, c = Math.round(centroOmbra.dot(VERSO))
    centroOmbra.set(0, 0, 0).addScaledVector(DX, a).addScaledVector(DY, b).addScaledVector(VERSO, c)
    if (centroOmbra.distanceToSquared(fari.target.position) < 1e-6) return false
    fari.target.position.copy(centroOmbra); fari.position.copy(centroOmbra).addScaledVector(VERSO, 45); return true
  }
  // le immagini arrivano gia' decodificate e passano alla scheda video una per fotogramma
  const daCaricare = [], carica = (n, poi) => foto(base + 'img/' + n, t => { poi?.(t); daCaricare.push(t); api.sporca() })
  // i programmi della scheda video si preparano in sottofondo: quello che arriva dopo si mostra solo quando e' pronto
  const prepara = o => renderer.compileAsync(o, camera, scene)
  const aPezzi = async lista => { // pochi oggetti per volta, lasciando respirare la pagina
    for (let i = 0; i < lista.length; i += 10) { const parte = lista.slice(i, i + 10); renderer.compile({ traverse: f => parte.forEach(f), traverseVisible() {} }, camera, scene); await respiro() }
  }
  const siDisegna = o => o.isMesh || o.isPoints || o.isLine || o.isSprite
  // il primo fotogramma ha la precedenza: gente e resto dello stadio si preparano subito dopo
  let visto; const primo = new Promise(f => { visto = f }).then(() => new Promise(f => setTimeout(f, 60)))
  const tempo = { value: 0 }, cielo = creaCielo({ scene, leggero, tempo }); Object.assign(cielo.q, oraLuce)
  const alSole = [] // cose senza ombra propria che di giorno devono schiarirsi: [materiale, colore di notte, quanto]
  const schiara = (m, k) => { alSole.push([m, m.color.clone(), k]); return m }
  const salto = { value: 0.3 }, alza = { value: 0 }, toccabili = []
  const mFolla = caricaModelli(`${base}modelli/folla${leggero ? '-tel' : ''}.bin`, primo), mGruppo = caricaModelli(`${base}modelli/gruppo${leggero ? '-tel' : ''}.bin`, primo), mGiocatori = caricaModelli(`${base}modelli/giocatori.bin`, mGruppo)
  // le persone vere arrivano dopo tutto il resto: se non arrivano restano le figure scolpite
  const mVeri = Promise.allSettled([mFolla, mGiocatori]).then(() => creaVeri({ renderer, base, leggero, tempo, salto, alza, respiro }))
  const nostri = creaNostri({ cartella: base + 'img/', carica, sporca: () => api.sporca(), tempo, prepara, leggero, modelli: mGruppo }); scene.add(nostri.gruppo)

  await respiro()
  // cemento vissuto: macchie, colature, crepe, bordi consumati. Tutto calcolato sulla posizione, quindi non si ripete mai
  const vissuto = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uRumore = uRumore
      sh.vertexShader = 'varying vec3 vLuogo; varying vec2 vLato;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuogo = position; vLato = uv;')
      sh.fragmentShader = `varying vec3 vLuogo; varying vec2 vLato;
        ${RUMORE}
        float grezzo(vec3 p){ return nube(p*55.)*.5 + nube(p*17.)*.32 + nube(p*150.)*.18; }\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `
          vec3 L = vLuogo; float dv = length(vViewPosition), presso = 1. - smoothstep(9., 26., dv);
          vec3 fg = normalize(cross(dFdx(L), dFdy(L))); float piano = smoothstep(.5, .9, abs(fg.y));
          float macchie = nube(L*.55)*.55 + nube(L*2.1 + 7.)*.3 + nube(L*6.3)*.15, ruvido = presso > 0. ? grezzo(L) : .5, gr = mix(.5, ruvido, presso);
          vec3 cem = mix(vec3(.27, .257, .248), vec3(.46, .443, .425), smoothstep(.22, .8, macchie*.72 + gr*.3));
          float cola = smoothstep(.52, .82, nube(vec3(L.x*7., L.y*.7, L.z*7.)))*(1. - piano); cem *= 1. - .38*cola;
          float v = vLato.y; cem *= mix(1., mix(.52, 1., smoothstep(0., .5, v)), 1. - piano); cem *= mix(1., mix(1., .5, smoothstep(.45, 1., v)), piano);
          cem += .11*presso*(smoothstep(.09, 0., v)*piano + smoothstep(.9, 1., v)*(1. - piano))*smoothstep(.3, .6, nube(L*9.));
          float sporco = smoothstep(.79, .83, nube(L*11.))*piano; cem = mix(cem, vec3(.09, .078, .075), .6*sporco*presso); cem = mix(cem, vec3(.62, .6, .57), .55*presso*piano*step(.9965, caso3(floor(L*24.))));
          diffuseColor.rgb = cem;`)
        .replace('#include <normal_fragment_maps>', `
          if (presso > .02) { float a0 = ruvido; vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
            vec3 gr3 = sign(det)*(dFdx(a0)*r1 + dFdy(a0)*r2); normal = normalize(abs(det)*normal + gr3*.0045*presso*smoothstep(12., 3., dv)); }`)
    }
    return m
  }

  await respiro()
  // ---------- gradinate ----------
  const giro = P.anello(leggero ? 62 : 93, 30)
  const cemento = new Quadri()
  const striscia = (r0, y0, r1, y1, q = cemento, filtro) => {
    for (let k = 1; k < giro.length; k++) {
      const a = giro[k - 1], b = giro[k]
      if (filtro && !filtro(a, b)) continue
      q.add(P.suAnello(b, r0, y0), P.suAnello(a, r0, y0), P.suAnello(a, r1, y1), P.suAnello(b, r1, y1))
    }
  }
  const resto = (a, b) => a.zona !== 'sud' || b.zona !== 'sud' // l'anello senza la Curva Sud
  const arco = (q, g0, g1, r0, y0, r1, y1) => {
    const n = Math.max(1, Math.ceil((g1 - g0) / 1.4))
    for (let i = 0; i < n; i++) {
      const a = g0 + ((g1 - g0) * i) / n, b = g0 + ((g1 - g0) * (i + 1)) / n
      q.add(P.punto(b, r0, y0), P.punto(a, r0, y0), P.punto(a, r1, y1), P.punto(b, r1, y1))
    }
  }
  const BLOCCHI = P.VOMITORI.flatMap(([a, b]) => [[a, b], [-b, -a]]).sort((a, b) => a[0] - b[0])
  const pieni = [] // tratti di curva fra un'uscita e l'altra
  { let g = -P.ARCO; for (const [a, b] of BLOCCHI) { pieni.push([g, a]); g = b } pieni.push([g, P.ARCO]) }
  const fuoriBlocchi = (r0, y0, r1, y1) => { for (const [a, b] of pieni) arco(cemento, a, b, r0, y0, r1, y1) }
  const file = []
  for (let f = 1; f <= 38; f++) file.push(f)
  for (let f = 41; f <= 75; f++) file.push(f)
  for (const f of file) {
    if (f % 12 === 0) await respiro()
    const r = P.raggio(f), y = P.quota(f), sotto = f < 40
    const alz = sotto ? P.ALZATA_SOTTO : P.ALZATA_SOPRA, pas = sotto ? P.PASSO_SOTTO : P.PASSO_SOPRA
    const taglia = f > 40 && f < 46 // qui sotto passano le uscite
    if (f !== 1 && f !== 41) { if (taglia) { striscia(r, y - alz, r, y, cemento, resto); fuoriBlocchi(r, y - alz, r, y) } else striscia(r, y - alz, r, y) }
    if (taglia) { striscia(r, y, r + pas, y, cemento, resto); fuoriBlocchi(r, y, r + pas, y) } else striscia(r, y, r + pas, y)
  }
  // bordo campo: muretto basso, sopra ci va la vetrata. Davanti alla nostra scala c'e' il cancello con i gradini
  for (const [r0, y0, r1, y1] of [[53.6, 0, 53.6, 2.15], [53.6, 2.15, 53.75, 2.15], [53.75, 2, 54.4, 2]]) {
    striscia(r0, y0, r1, y1, cemento, resto)
    arco(cemento, -P.ARCO, P.CANCELLO[0], r0, y0, r1, y1); arco(cemento, P.CANCELLO[1], P.ARCO, r0, y0, r1, y1)
  }
  arco(cemento, ...P.CANCELLO, 53.6, 2, 54.4, 2)
  for (let i = 0; i < 10; i++) {
    const r = 50.6 + i * 0.3, y = i * 0.2
    arco(cemento, ...P.CANCELLO, r, y, r, y + 0.2); arco(cemento, ...P.CANCELLO, r, y + 0.2, r + 0.3, y + 0.2)
    for (const g of P.CANCELLO) cemento.add(P.punto(g, r, 0), P.punto(g, r + 0.3, 0), P.punto(g, r + 0.3, y + 0.2), P.punto(g, r, y + 0.2))
  }
  striscia(P.raggio(38) + 0.71, P.quota(38), P.raggio(38) + 0.71, 14.5)
  striscia(P.raggio(38) + 0.71, 14.5, 83, 14.5)
  // muretto sopra il ballatoio, interrotto dove passano le scale
  const varco = g => P.SCALE_SOPRA.some(s => Math.abs(Math.abs(g) - s) < 0.95)
  const tagli = BLOCCHI.flat(); for (let g = -P.ARCO; g <= P.ARCO; g += 0.5) tagli.push(g)
  tagli.sort((a, b) => a - b)
  const MURO = 15.62, ringhiere = [] // muretto basso in cemento, sopra il vetro
  for (let i = 1; i < tagli.length; i++) {
    const g = tagli[i - 1], h = tagli[i], m = (g + h) / 2; if (h - g < 0.001 || BLOCCHI.some(([a, b]) => m > a && m < b)) continue
    if (varco(m)) { // gradini che salgono dal ballatoio alla fila 41
      const passi = 2, dr = (83 - P.BALLATOIO.scala) / passi, dy = (P.quota(41) - 14.5) / passi
      for (let i = 0; i < passi; i++) {
        const r = P.BALLATOIO.scala + i * dr, y = 14.5 + i * dy
        arco(cemento, g, h, r, y, r, y + dy); arco(cemento, g, h, r, y + dy, r + dr, y + dy)
      }
      for (const e of [g, h]) if (!varco(e + (e === g ? -0.25 : 0.25))) for (let i = 0; i < passi; i++) { const r = P.BALLATOIO.scala + i * dr, y = 14.5 + (i + 1) * dy; cemento.add(P.punto(e, r, 14.5), P.punto(e, 83, 14.5), P.punto(e, 83, y), P.punto(e, r, y)) } // fianchi
    } else {
      for (const r of [82.8, 83]) arco(cemento, g, h, r, 14.5, r, MURO)
      arco(cemento, g, h, 82.8, MURO, 83, MURO)
      const u = ringhiere[ringhiere.length - 1]; if (u && Math.abs(u[1] - g) < 0.001) u[1] = h; else ringhiere.push([g, h])
    }
  }
  striscia(82.9, 14.5, 82.9, MURO, cemento, resto)
  striscia(106.8, 29.8, 106.8, 31.6)
  const grana = tela(256, 256, (x, w, h) => {
    x.fillStyle = '#8d8987'; x.fillRect(0, 0, w, h)
    for (let i = 0; i < 5200; i++) { const v = 105 + caso() * 70; x.fillStyle = `rgba(${v},${v - 3},${v - 5},.35)`; x.fillRect(caso() * w, caso() * h, 1 + caso() * 3, 1 + caso() * 2) }
    x.fillStyle = 'rgba(40,30,30,.28)'; x.fillRect(0, h - 26, w, 26)
  })

  // vomitori: blocchi in cemento con l'uscita buia
  const blocchi = new Quadri(), bui = new Quadri()
  const settore = (q, g0, g1, r0, r1, y0, y1) => {
    const n = Math.max(1, Math.ceil((g1 - g0) / 2))
    for (let i = 0; i < n; i++) {
      const a = g0 + ((g1 - g0) * i) / n, b = g0 + ((g1 - g0) * (i + 1)) / n
      q.add(P.punto(b, r0, y0), P.punto(a, r0, y0), P.punto(a, r0, y1), P.punto(b, r0, y1))
      q.add(P.punto(b, r0, y1), P.punto(a, r0, y1), P.punto(a, r1, y1), P.punto(b, r1, y1))
      q.add(P.punto(a, r1, y0), P.punto(b, r1, y0), P.punto(b, r1, y1), P.punto(a, r1, y1))
    }
    for (const g of [g0, g1]) q.add(P.punto(g, r0, y0), P.punto(g, r1, y0), P.punto(g, r1, y1), P.punto(g, r0, y1))
  }
  const uscite = new Quadri(), SOL = P.SOLETTA, porteY = SOL - 0.42, FONDO = P.raggio(45) + P.PASSO_SOPRA
  for (const [g0, g1] of BLOCCHI) {
    const nostra = g0 < P.TUNNEL.g && g1 > P.TUNNEL.g // la nostra e' un'apertura sola, larga come le tre rampe
    const porte = nostra ? [[P.TUNNEL.g0, P.TUNNEL.g1]] : [[g0 + P.PORTE[0], g0 + P.PORTE[1]], [g1 - P.PORTE[1], g1 - P.PORTE[0]]]
    for (const [a, b] of nostra ? [[g0, porte[0][0]], [porte[0][1], g1]] : [[g0, porte[0][0]], [porte[0][1], porte[1][0]], [porte[1][1], g1]]) arco(cemento, a, b, 82.8, 14.5, 82.8, porteY)
    // soletta: la trave davanti sporge, sopra si sta affacciati
    arco(cemento, g0, g1, 82.7, porteY, 82.7, SOL); arco(cemento, g0, g1, 82.7, porteY, 82.8, porteY); arco(cemento, g0, g1, 82.7, SOL, FONDO, SOL)
    for (const g of [g0, g1]) cemento.add(P.punto(g, 82.7, 14.5), P.punto(g, FONDO, 14.5), P.punto(g, FONDO, SOL), P.punto(g, 82.7, SOL))
    ringhiere.push([g0, g1, 82.78, SOL])
    for (const [a, b] of porte) {
      const c = (a + b) / 2; uscite.add(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => P.punto(c - u * 0.36, 82.68, porteY + 0.07 + v * 0.28)))
      if (nostra) continue // da questa si entra davvero
      for (const g of [a, b]) blocchi.add(P.punto(g, 82.8, 14.5), P.punto(g, 84.3, 14.5), P.punto(g, 84.3, porteY), P.punto(g, 82.8, porteY))
      arco(blocchi, a, b, 82.8, porteY, 84.3, porteY); arco(blocchi, a, b, 82.8, 14.5, 84.3, 14.5); arco(bui, a, b, 84.3, 14.5, 84.3, porteY)
    }
  }
  // area tabellone, senza posti
  for (let f = 51; f <= 75; f += 5) settore(cemento, -P.tabellone(f), P.tabellone(f), P.raggio(f), P.raggio(f + 5), P.quota(f) - 1, P.quota(f + 4) + 0.5)
  { const mat = vissuto(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); for (const g of aSpicchi(cemento.geo(), 14)) { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; scene.add(m) } } // dopo la gente: il cemento coperto non si calcola
  const targa = tela(256, 100, (x, w, h) => { x.fillStyle = '#17301f'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef6e6'; x.font = '62px "Russo One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('USCITA', w / 2, h / 2 + 4) })
  scene.add(new THREE.Mesh(uscite.geo(), new THREE.MeshBasicMaterial({ map: targa, side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(blocchi.geo(), new THREE.MeshLambertMaterial({ color: '#4d484a', side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(bui.geo(), new THREE.MeshBasicMaterial({ color: '#0c0709', side: THREE.DoubleSide })))

  await respiro()
  // ---------- vetrate: lastre, montanti grigi e corrimano ----------
  const vetri = new Quadri(), ferro = new Quadri(), montanti = []
  const lastra = (a, b, y0, y1) => {
    vetri.add([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]])
    ferro.add([a[0], y1, a[2]], [b[0], y1, b[2]], [b[0], y1 + 0.06, b[2]], [a[0], y1 + 0.06, a[2]])
    montanti.push([a, b, y0, y1])
  }
  const vetrata = (g0, g1, r, y0, y1, largo) => {
    const n = Math.max(1, Math.round(((g1 - g0) * r) / 57.296 / largo))
    for (let i = 0; i < n; i++) lastra(P.punto(g0 + ((g1 - g0) * i) / n, r, 0), P.punto(g0 + ((g1 - g0) * (i + 1)) / n, r, 0), y0, y1)
    montanti.push([P.punto(g1, r, 0), P.punto(g0, r, 0), y0, y1])
  }
  for (const [g0, g1, r = 82.9, y = MURO] of ringhiere) vetrata(g0, g1, r, y, y + 1.15, 1.5)
  for (const f of [51, 56]) vetrata(-P.tabellone(f), P.tabellone(f), P.raggio(f) + 0.1, P.quota(f + 4) + 0.5, P.quota(f + 4) + 1.6, 1.5)
  vetrata(-P.ARCO, P.CANCELLO[0], 53.68, 2.15, 4.15, 2); vetrata(P.CANCELLO[1], P.ARCO, 53.68, 2.15, 4.15, 2)
  for (let k = 1; k < giro.length; k++) if (resto(giro[k - 1], giro[k])) {
    lastra(P.suAnello(giro[k - 1], 53.68, 0), P.suAnello(giro[k], 53.68, 0), 2.15, 4.15)
    lastra(P.suAnello(giro[k - 1], 82.9, 0), P.suAnello(giro[k], 82.9, 0), MURO, MURO + 1.15)
  }
  const riflesso = tela(256, 256, (x, w, h) => {
    x.fillStyle = 'rgba(176,214,208,.13)'; x.fillRect(0, 0, w, h)
    for (const [a, l, o] of [[40, 46, 0.16], [104, 14, 0.12], [190, 28, 0.08]]) { x.fillStyle = `rgba(235,248,246,${o})`; x.beginPath(); x.moveTo(a, h); x.lineTo(a + l, h); x.lineTo(a + l + 70, 0); x.lineTo(a + 70, 0); x.fill() }
    x.fillStyle = 'rgba(196,236,222,.5)'; x.fillRect(0, 0, w, 5); x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h)
  })
  const vetro = new THREE.Mesh(vetri.geo(), new THREE.MeshBasicMaterial({ map: riflesso, transparent: true, depthWrite: false, side: THREE.DoubleSide })); vetro.renderOrder = -1; scene.add(vetro)
  const acciaio = new THREE.MeshLambertMaterial({ color: '#b9bfc2', side: THREE.DoubleSide })
  scene.add(new THREE.Mesh(ferro.geo(), acciaio))
  const pali = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1, 0.13).translate(0, 0.5, 0), acciaio, montanti.length), palo = new THREE.Object3D()
  montanti.forEach(([a, b, y0, y1], i) => { palo.position.set(a[0], y0 - 0.12, a[2]); palo.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); palo.scale.y = y1 - y0 + 0.2; palo.updateMatrix(); pali.setMatrixAt(i, palo.matrix) })
  pali.frustumCulled = false; scene.add(pali)
  // cancello giallo spalancato davanti alla scala
  const giallo = new THREE.MeshLambertMaterial({ color: '#e9b414' }), barre = []
  for (const g of P.CANCELLO) {
    const [x, , z] = P.punto(g, 53.68, 0); barre.push(new THREE.BoxGeometry(0.12, 2.5, 0.12).translate(x, 3.25, z))
    for (let i = 0; i < 9; i++) { const [x, , z] = P.punto(g, 53.55 - i * 0.2, 0); barre.push(new THREE.BoxGeometry(0.04, 2, 0.04).translate(x, 3.1, z)) }
    for (const y of [2.1, 4.1]) { const a = V(P.punto(g, 53.68, y)), b = V(P.punto(g, 51.9, y)); barre.push(new THREE.BoxGeometry(0.06, 0.06, 1.78).rotateY(Math.atan2(b.x - a.x, b.z - a.z)).translate((a.x + b.x) / 2, y, (a.z + b.z) / 2)) }
  }
  scene.add(new THREE.Mesh(mergeGeometries(barre), giallo))

  await respiro()
  // ---------- scalinata interna, dal piano terra alla luce ----------
  const N = P.TUNNEL, dentro = new Quadri(), scuro = [], ombra = r => 0.3 + 0.9 * Math.exp(-(r - 82.8) / 4)
  const pannello = (p, uv) => { dentro.add(...p.map(([g, r, y]) => P.punto(g, r, y)), uv); for (const [, r, , k = 1] of p) { const o = ombra(r) * k; scuro.push(o, o * 0.93, o * 0.86) } }
  const sopraTesta = r => Math.min(porteY + 0.12, P.pavimentoTunnel(Math.min(r, 99)) + 3.9)
  // superficie da muro a muro, a spicchi per seguire la curva
  const traverso = (ra, ya, ka, rb, yb, kb, va, vb) => { for (let i = 0; i < 6; i++) { const g = N.g0 + ((N.g1 - N.g0) * i) / 6, h = N.g0 + ((N.g1 - N.g0) * (i + 1)) / 6; pannello([[g, ra, ya, ka], [h, ra, ya, ka], [h, rb, yb, kb], [g, rb, yb, kb]], [i / 2, va, (i + 1) / 2, va, (i + 1) / 2, vb, i / 2, vb]) } }
  const tacche = [82.8, 84.2, 85.2, 86.6, 88, 90, 92, 93.6, 94.8, 96.4, 98, N.piano, 101.2, N.bocca]
  for (let i = 1; i < tacche.length; i++) {
    const a = tacche[i - 1], b = tacche[i], u = a / 3, v = b / 3
    for (const [g, k] of [[N.g0, 1], [N.g1, 0.85]]) pannello([[g, a, P.pavimentoTunnel(a) - 0.2, k], [g, b, P.pavimentoTunnel(b) - 0.2, k], [g, b, sopraTesta(b), k * 0.7], [g, a, sopraTesta(a), k * 0.7]], [u, 0.12, v, 0.12, v, 1, u, 1])
    traverso(a, sopraTesta(a), 0.6, b, sopraTesta(b), 0.6, u, v)
  }
  traverso(82.8, 14.5, 1, N.cima, 14.5, 1, 0.2, 1)
  for (let i = 0; i < N.gradini; i++) {
    const r = N.cima + i * N.pedata, y = 14.5 - i * N.alzata
    traverso(r, y - N.alzata, 0.55, r, y, 0.75, 0.3, 0.4); traverso(r, y - N.alzata, 1.25, r + N.pedata, y - N.alzata, 0.9, 0.4, 0.55)
  }
  traverso(94.8, P.pavimentoTunnel(99), 1, N.piano, P.pavimentoTunnel(99), 1, 0.2, 1)
  // seconda scalinata, dal pianerottolo all'asfalto: fuori dal coperto restano solo i muretti
  for (let i = 0; i < N.gradini2; i++) {
    const r = N.piano + i * N.pedata, y = P.pavimentoTunnel(99) - i * N.alzata
    traverso(r, y - N.alzata, 0.9, r, y, 1.1, 0.3, 0.4); traverso(r, y - N.alzata, 1.2, r + N.pedata, y - N.alzata, 1, 0.4, 0.55)
  }
  for (let r = N.bocca; r < N.fondo - 0.01; r += 1.02) {
    const b = r + 1.02, h = r => P.pavimentoTunnel(r) + 1.3, u = r / 3, v = b / 3
    for (const [g, s] of [[N.g0, -0.16], [N.g1, 0.16]]) { pannello([[g, r, P.pavimentoTunnel(r) - 0.2, 1], [g, b, P.pavimentoTunnel(b) - 0.2, 1], [g, b, h(b), 1], [g, r, h(r), 1]], [u, 0.12, v, 0.12, v, 0.5, u, 0.5]); pannello([[g, r, h(r), 1], [g, b, h(b), 1], [g + s, b, h(b), 1], [g + s, r, h(r), 1]], [u, 0, v, 0, v, 0.1, u, 0.1]) }
  }
  // cemento gettato fra le tavole, illuminato davvero dai neon e dalla luce che entra in cima
  const lampade = []; for (const g of [5.45, N.g, 8.75]) for (const r of [87.6, 91, 94.4, 99.6]) lampade.push([g, r])
  const luciNeon = { value: lampade.map(([g, r]) => V(P.punto(g, r + 0.65, sopraTesta(r + 0.65) - 0.1))) }, luceBocca = { value: V(P.punto(N.g, 83.2, 16.2)) }
  const galleria = dipinta => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'galleria' + dipinta
    m.onBeforeCompile = sh => {
      sh.uniforms.uRumore = uRumore; sh.uniforms.uLuci = luciNeon; sh.uniforms.uBocca = luceBocca
      sh.vertexShader = 'varying vec3 vLuogo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuogo = position;')
      sh.fragmentShader = `varying vec3 vLuogo; uniform vec3 uLuci[12], uBocca; ${RUMORE}\n` + sh.fragmentShader.replace('#include <color_fragment>', `
        vec3 L = vLuogo, n = normalize(cross(dFdx(L), dFdy(L))); if (dot(n, cameraPosition - L) < 0.) n = -n;
        float r = length(L.xz - vec2(0., ${P.CENTRO.toFixed(3)})), ang = atan(L.x, -(L.z - ${P.CENTRO.toFixed(3)})), dv = distance(L, cameraPosition), presso = 1. - smoothstep(5., 16., dv);
        float su = smoothstep(.5, .8, n.y), volta = smoothstep(.3, .6, -n.y), muro = 1. - max(su, volta);
        float macchie = nube(L*.6)*.55 + nube(L*2.3 + 5.)*.3 + nube(L*7.)*.15, fine_ = mix(.5, nube(L*60.)*.6 + nube(L*150.)*.4, presso);
        vec3 c = ${dipinta ? 'vColor.rgb' : 'mix(vec3(.3, .285, .27), vec3(.52, .5, .475), smoothstep(.25, .78, macchie*.75 + fine_*.27))'};
        float dav = ${dipinta ? '1.' : '0.'}, lungo = mix(r, ang*88., volta), alto = mix(L.y, r, volta), liscio = max(muro, volta);
        // tavole del getto, giunti fra i pannelli, fori dei tiranti
        float tav = alto/.21, id = floor(tav), bordo = abs(fract(tav) - .5); c *= 1. + liscio*(1. - dav*.8)*((caso3(vec3(id, floor(lungo/2.4), 3.)) - .5)*.2 - .24*smoothstep(.455, .49, bordo)*mix(.4, 1., presso));
        vec2 pan = vec2(lungo/2.4, alto/1.26), fp = abs(fract(pan) - .5); float giunto = max(smoothstep(.494, .497, fp.x), smoothstep(.49, .495, fp.y)); c *= 1. - .5*liscio*giunto*(1. - dav*.5);
        vec2 foro = (abs(fract(pan) - .5) - vec2(.28, .22))*vec2(2.4, 1.26); c *= 1. - .6*liscio*(1. - dav)*smoothstep(.03, .022, length(foro));
        // colature di umido, sporco al passaggio, gradini consumati al centro delle rampe
        float cola = smoothstep(.55, .82, nube(vec3(lungo*3.2, L.y*.45, 2.)))*muro; c *= 1. - .34*cola;
        float consumo = su*smoothstep(.3, .75, nube(vec3(ang*88.*1.3, 1., 4.))*.6 + nube(L*3.)*.4); c *= 1. + .22*consumo;
        c *= 1. - .5*su*smoothstep(.72, .8, nube(L*9.))*presso; c = mix(c, vec3(.5, .48, .45), .5*presso*su*step(.997, caso3(floor(L*26.))));
        ${dipinta ? 'float scrosta = smoothstep(.7, .76, nube(L*5.)*.6 + nube(L*19.)*.4); c = mix(c, vec3(.36, .34, .32), scrosta*.85); c *= .82 + .3*macchie; c *= 1. - .3*smoothstep(.55, .8, nube(vec3(lungo*2., L.y*5., 9.)));' : ''}
        // spigolo del gradino chiaro in alto, scuro nella piega
        float passo_ = fract((r - (r > 98. ? ${N.piano.toFixed(2)} : ${N.cima.toFixed(2)}))/${N.pedata.toFixed(2)}), dentroScala = step(${N.cima.toFixed(2)}, r)*step(r, ${(N.cima + N.gradini * N.pedata).toFixed(2)}) + step(${N.piano.toFixed(2)}, r);
        c *= 1. - .5*dentroScala*su*smoothstep(.3, 0., passo_); c *= 1. + .35*dentroScala*su*smoothstep(.9, .99, passo_);
        vec3 luce = vec3(.075, .07, .068)*(.7 + .3*n.y);
        for (int i = 0; i < 12; i++) { vec3 d = uLuci[i] - L; float q = dot(d, d); luce += vec3(1., .85, .64)*(max(0., dot(n, d)/sqrt(q))*.9 + .1)*1.05/(1. + q*.62); }
        vec3 b = uBocca - L; float q = length(b); luce += vec3(1., .9, .76)*(max(0., dot(n, b)/q)*.75 + .25)*exp(-q/4.2)*1.5;
        luce += vec3(.5, .4, .3)*smoothstep(100.5, 107., r)*(.45 + .55*max(0., n.y)); // la luce dei lampioni, da fuori
        float lato = min(abs(ang*57.296 - ${N.g0.toFixed(2)}), abs(ang*57.296 - ${N.g1.toFixed(2)}))*1.54; luce *= mix(1., .55 + .45*smoothstep(0., .7, lato), max(su, volta));
        diffuseColor.rgb = c*luce*(.94 + .12*fine_);`)
    }
    return m
  }
  const gallerie = dentro.geo(); gallerie.setAttribute('color', new THREE.Float32BufferAttribute(scuro, 3)); scene.add(new THREE.Mesh(gallerie, galleria(false)))
  // fascia dipinta, scritte sui muri, corrimano e neon
  const fascia = new Quadri(), coloriFascia = [], lungo = (g, r0, r1, su0, su1, colore, verso) => {
    for (let r = r0, e; r < r1 - 0.01; r = e) {
      e = Math.min(r + 0.6, r1, r < N.cima - 0.01 ? N.cima : r < N.piano - 0.01 ? N.piano : r1); const h = P.pavimentoTunnel, q = g + verso * 0.012
      fascia.add(P.punto(q, r, h(r) + su0), P.punto(q, e, h(e) + su0), P.punto(q, e, h(e) + su1), P.punto(q, r, h(r) + su1))
      for (const x of [r, e, e, r]) { const c = new THREE.Color(colore); coloriFascia.push(c.r, c.g, c.b) }
    }
  }
  for (const [g, v] of [[N.g0, 1], [N.g1, -1]]) { lungo(g, 83, N.fondo, 0.98, 1.16, '#fab906', v); lungo(g, 83, N.fondo, 0.1, 0.98, '#95172e', v); lungo(g, 84.6, N.fondo, 1.0, 1.05, '#e8e2dc', v * 6) }
  const gf = fascia.geo(); gf.setAttribute('color', new THREE.Float32BufferAttribute(coloriFascia, 3))
  scene.add(new THREE.Mesh(gf, galleria(true)))
  const neon = new Quadri(), plafoni = new Quadri(), listello = (q, g, r, h, l, giu) => { const y = r => sopraTesta(r) - giu; q.add(P.punto(g - l, r, y(r)), P.punto(g + l, r, y(r)), P.punto(g + l, r + h, y(r + h)), P.punto(g - l, r + h, y(r + h))) }
  for (const [g, r] of lampade) { listello(plafoni, g, r - 0.06, 1.42, 0.12, 0.04); listello(neon, g - 0.045, r, 1.3, 0.022, 0.07); listello(neon, g + 0.045, r, 1.3, 0.022, 0.07) }
  scene.add(new THREE.Mesh(plafoni.geo(), new THREE.MeshBasicMaterial({ color: '#8d857a', side: THREE.DoubleSide })))
  // tubolari di ferro: due file dividono le tre rampe, un corrimano per parete
  const tubi = [], tubo = (a, b, s = 0.027) => { const A = V(a), B = V(b), d = B.clone().sub(A); tubi.push(new THREE.CylinderGeometry(s, s, d.length(), 8, 6, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)) }
  const scende = P.pavimentoTunnel, tratti = [83.1, N.cima, 94.8, 96, N.piano - 0.9, N.piano, N.fondo, N.fondo + 0.5]
  for (const [g, quote] of [[N.corsie[0], [0.98, 0.52]], [N.corsie[1], [0.98, 0.52]], [N.g0 + 0.07, [0.92]], [N.g1 - 0.07, [0.92]]]) {
    for (const h of quote) for (let i = 1; i < tratti.length; i++) if (i !== 4 || !quote[1]) tubo(P.punto(g, tratti[i - 1], scende(tratti[i - 1]) + h), P.punto(g, tratti[i], scende(tratti[i]) + h))
    if (quote[1]) for (const r of [83.1, 84.6, 86.2, 87.7, 89.2, 90.75, 92.3, 93.8, 95.3, 96, N.piano - 0.9, 99.9, 101.4, 102.9, 104.4, 105.9, 107.4, N.fondo + 0.5]) tubo(P.punto(g, r, scende(r) - 0.1), P.punto(g, r, scende(r) + 0.98))
  }
  { const g = mergeGeometries(tubi), p = g.attributes.position, n = g.attributes.normal, c = []; for (let i = 0; i < p.count; i++) { const o = Math.min(1.15, ombra(Math.hypot(p.getX(i), p.getZ(i) - P.CENTRO)) * 1.3) * (0.55 + 0.4 * Math.max(0, n.getY(i)) + 0.25 * Math.abs(n.getX(i))); c.push(o * 0.8, o * 0.83, o * 0.88) } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }))) }
  scene.add(new THREE.Mesh(neon.geo(), new THREE.MeshBasicMaterial({ color: '#ffe9c4', side: THREE.DoubleSide, toneMapped: false })))
  const scritta = (g, r, y, w, h, verso, testo, px) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, map: tela(1024, Math.round((1024 * h) / w), (x, W, H) => { x.fillStyle = '#e9ddd0'; x.font = `${px}px "Russo One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(testo, W / 2, H / 2); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = caso() * 0.8; x.beginPath(); x.arc(caso() * W, caso() * H, caso() ** 4 * 9 + 0.6, 0, 7); x.fill() } }) }))
    m.position.set(...P.punto(g + verso * 0.02, r, y)); m.rotation.y = -g / 57.296 - verso * Math.PI / 2; m.rotateZ(-verso * 0.515); scene.add(m)
  }
  scritta(N.g0, 92.4, 12.95, 4.2, 0.78, 1, 'CURVA SUD', 160); scritta(N.g1, 91.4, 13.5, 4.6, 0.84, -1, 'SETTORE 19', 150)
  // fuori: l'asfalto da cui si arriva, con cancellata, lampioni e pini. Si vede voltandosi, non ci si cammina
  const fuori = new THREE.Group(), YF = P.pavimentoTunnel(N.fondo); fuori.position.set(...P.punto(N.g, N.fondo, YF)); fuori.lookAt(V(P.punto(N.g, 200, YF))); scene.add(fuori)
  {
    const LAMPIONI = [[-10, 5], [10, 5], [-15, 21], [15, 21], [-6, 40], [9, 42], [-30, 34], [31, 36]], W = 110, L = 74, S = 1024
    const suolo = tela(S, S, x => {
      const X = u => (u / W + 0.5) * S, Y = v => ((v + 8) / L) * S; x.fillStyle = '#1d1b1c'; x.fillRect(0, 0, S, S)
      for (let i = 0; i < 9000; i++) { x.fillStyle = caso() > 0.5 ? 'rgba(255,240,220,.035)' : 'rgba(0,0,0,.12)'; const d = 1 + caso() ** 5 * 26; x.beginPath(); x.arc(caso() * S, caso() * S, d, 0, 7); x.fill() }
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; for (let i = 0; i < 26; i++) { let a = caso() * S, b = caso() * S; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 7; k++) x.lineTo(a += (caso() - 0.5) * 50, b += (caso() - 0.5) * 50); x.stroke() }
      x.fillStyle = 'rgba(226,220,208,.6)'; for (let i = -4; i <= 4; i++) x.fillRect(X(i * 1.5 - 0.35), Y(13), X(0.7) - X(0), Y(3.2) - Y(0)) // strisce pedonali
      x.fillStyle = 'rgba(226,190,60,.45)'; for (const v of [2.2, 28.4]) x.fillRect(0, Y(v), S, 2)
      x.globalCompositeOperation = 'lighter'
      if (cielo.q.giorno < 0.6) for (const [u, v] of LAMPIONI) { x.save(); x.translate(X(u), Y(v)); x.scale(1, W / L); const r = X(13) - X(0), g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,190,110,.42)'); g.addColorStop(0.4, 'rgba(255,170,90,.17)'); g.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore() }
    }); suolo.anisotropy = 8; suolo.flipY = false; suolo.needsUpdate = true
    const asfalto = schiara(new THREE.MeshBasicMaterial({ map: suolo, side: THREE.DoubleSide }), 9); asfalto.customProgramCacheKey = () => 'asfalto'
    asfalto.onBeforeCompile = sh => {
      sh.uniforms.uRumore = uRumore
      sh.vertexShader = 'varying vec3 vLuogo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuogo = position;')
      sh.fragmentShader = `varying vec3 vLuogo; ${RUMORE}\n` + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= .62 + .5*nube(vLuogo*38.) + .28*nube(vLuogo*1.3);')
    }
    const terra = new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2).translate(0, 0, L / 2 - 8); { const p = terra.attributes.position, u = terra.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / W + 0.5, (p.getZ(i) + 8) / L) }
    fuori.add(new THREE.Mesh(terra, asfalto))
    // cancellata col varco aperto, pali dei lampioni
    const ferro = [], palo = (x, y, z, w, h, d) => ferro.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z))
    for (let x = -46; x <= 46; x += 0.3) if (Math.abs(x) > 4.4) palo(x, 0.1, 29, 0.04, 2.7, 0.04)
    for (const s of [-1, 1]) { for (const y of [0.25, 2.55]) palo(s * 25.2, y, 29, 41.6, 0.07, 0.07); for (let x = 4.4; x < 47; x += 4.2) palo(s * x, 0, 29, 0.16, 3.1, 0.16) }
    for (const [x, z] of LAMPIONI) { palo(x, 0, z, 0.14, 6.4, 0.14); palo(x, 6.35, z, 0.9, 0.12, 0.3) }
    fuori.add(new THREE.Mesh(mergeGeometries(ferro), schiara(new THREE.MeshBasicMaterial({ color: '#3d3a3a' }), 1.4)))
    const lumi = new THREE.BufferGeometry(); lumi.setAttribute('position', new THREE.Float32BufferAttribute(LAMPIONI.flatMap(([x, z]) => [x, 6.25, z]), 3))
    fuori.userData.lumi = lumi
    // pini di Roma, con la chioma a ombrello schiarita da sotto
    const pini = [], tinta = []
    const pezzo = (g, sotto, sopra) => { const p = g.attributes.position; g.computeBoundingBox(); const a = g.boundingBox.min.y, b = g.boundingBox.max.y, A = new THREE.Color(sotto), B = new THREE.Color(sopra); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const c = A.clone().lerp(B, (q.getY(i) - a) / (b - a)); tinta.push(c.r, c.g, c.b) } pini.push(g); return p }
    for (const [x, z, h] of [[-21, 33, 11], [-13, 38, 12.5], [14, 35, 12], [23, 32, 10.5], [3, 47, 13], [-33, 44, 13], [35, 46, 12], [-4, 56, 12]]) {
      pezzo(new THREE.CylinderGeometry(0.16, 0.3, h, 7).translate(x, h / 2, z), '#4a3524', '#251a14')
      for (let k = 0; k < 7; k++) { const a = k * 2.4, d = k ? 2 + caso() : 0; pezzo(new THREE.IcosahedronGeometry(1.9 + caso() * 0.8, 2).scale(1.25, 0.5, 1.25).translate(x + Math.cos(a) * d, h + caso() * 0.7, z + Math.sin(a) * d), '#23291a', '#0a0f0b') }
    }
    { const g = mergeGeometries(pini); g.setAttribute('color', new THREE.Float32BufferAttribute(tinta, 3)); fuori.add(new THREE.Mesh(g, schiara(new THREE.MeshBasicMaterial({ vertexColors: true }), 4.5))) }
    // Monte Mario sullo sfondo, con le finestre accese
    const colle = tela(2048, 256, (x, w, h) => {
      x.fillStyle = '#' + cielo.tinta('#120d14', '#47593f', '#3a2c35', '#4c5650').getHexString(); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 128; i++) x.lineTo((i / 128) * w, h * (0.42 - 0.2 * Math.sin(i / 21) - 0.05 * Math.sin(i / 5) - 0.025 * caso())); x.lineTo(w, h); x.fill()
      for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,${190 + caso() * 50 | 0},130,${(0.25 + caso() * 0.6) * (1 - cielo.q.giorno)})`; x.fillRect(caso() * w, h * (0.55 + caso() * 0.4), 2, 2) }
    })
    const sfondo = new THREE.Mesh(new THREE.CylinderGeometry(66, 66, 20, 40, 1, true, -1.2, 2.4), new THREE.MeshBasicMaterial({ map: colle, transparent: true, side: THREE.DoubleSide, fog: false })); sfondo.position.y = 9.5; fuori.add(sfondo)
  }
  // il nostro tondo dipinto sul muro: da qui si scaricano i loghi
  const murale = new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, color: '#d8cfc8', map: carica('mini/logo-tondo.webp') }))
  const muraleP = V(P.punto(N.g0 + 0.02, 87.7, 15.02)); murale.position.copy(muraleP); murale.rotation.y = -N.g0 / 57.296 - Math.PI / 2; murale.userData.azione = 'loghi'; scene.add(murale); toccabili.push(murale)

  await respiro()
  // ---------- numeri di fila e bordi gialli sulle nostre due scale ----------
  const numeri = new Quadri(), bordi = new Quadri(), COL = 10, RIG = 8
  const scritte = tela(1280, 512, x => {
    x.textAlign = 'center'; x.textBaseline = 'middle'
    for (let f = 1; f <= 75; f++) {
      const cx = (f % COL) * 128 + 64, cy = Math.floor(f / COL) * 64 + 33
      if (f === 61) { x.fillStyle = '#95172e'; x.fillRect(cx - 62, cy - 32, 124, 62) }
      x.fillStyle = '#fab906'; x.font = '54px "Russo One"'; x.fillText(f, cx, cy + 2)
    }
  })
  for (const f of file) {
    const g = f < 40 ? P.NOI.scalaSotto : P.NOI.scalaSopra, r = P.raggio(f), y = P.quota(f), m = (180 / Math.PI) / r
    const nostro = f === 61, w = (nostro ? 0.42 : 0.3) * m, h = nostro ? 0.4 : 0.3, u = (f % COL) / COL, v = 1 - (Math.floor(f / COL) + 1) / RIG
    numeri.add(P.punto(g - w, r - 0.03, y - h), P.punto(g + w, r - 0.03, y - h), P.punto(g + w, r - 0.03, y), P.punto(g - w, r - 0.03, y), [u, v, u + 1 / COL, v, u + 1 / COL, v + 1 / RIG, u, v + 1 / RIG])
    const l = 0.6 * m
    bordi.add(P.punto(g - l, r - 0.03, y + 0.006), P.punto(g + l, r - 0.03, y + 0.006), P.punto(g + l, r + 0.06, y + 0.006), P.punto(g - l, r + 0.06, y + 0.006))
  }
  { const g = P.NOI.scalaSopra, r = P.BALLATOIO.scala, l = 0.6 * 57.296 / r // i due scalini dal ballatoio
    for (const [a, y] of [[r, 14.9], [r + P.PASSO_SOPRA, 15.3]]) bordi.add(P.punto(g - l, a - 0.03, y + 0.006), P.punto(g + l, a - 0.03, y + 0.006), P.punto(g + l, a + 0.06, y + 0.006), P.punto(g - l, a + 0.06, y + 0.006)) }
  scene.add(new THREE.Mesh(numeri.geo(), new THREE.MeshBasicMaterial({ map: scritte, transparent: true, side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(bordi.geo(), new THREE.MeshLambertMaterial({ color: '#d9a313', side: THREE.DoubleSide })))

  await respiro()
  // ---------- campo e pista ----------
  // fili d'erba e taglio del prato quando si e' vicini, grana del telo blu sulla pista
  const erba = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uRumore = uRumore; sh.uniforms.uBagnato = cielo.uBagnato; sh.uniforms.uCielo = cielo.uCielo
      sh.vertexShader = 'varying vec3 vLuogo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuogo = (modelMatrix*vec4(position, 1.)).xyz;')
      sh.fragmentShader = `varying vec3 vLuogo; uniform float uBagnato; uniform vec3 uCielo; float lustro = 0.; ${RUMORE} float n2(vec2 x){ return nube(vec3(x, 0.)); }\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 E = vLuogo.xz; float dv = length(vViewPosition), vic = 1. - smoothstep(6., 45., dv), verde = smoothstep(1.05, 1.5, diffuseColor.g/max(.001, diffuseColor.b));
        float fili = n2(vec2(E.x*70., E.y*22.))*.6 + n2(vec2(E.x*31. + 5., E.y*48.))*.4, usura = n2(E*.35)*.6 + n2(E*1.7)*.4;
        diffuseColor.rgb *= mix(1., .62 + .78*fili, vic*mix(.35, 1., verde)) * (.8 + .4*usura);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.25, 1.05, .7), verde*smoothstep(.55, .85, usura)*.4);
        if (uBagnato > 0.) { float pozza = smoothstep(.3, .8, n2(E*vec2(.5, .12) + 3.)*.6 + n2(E*.9)*.4); lustro = uBagnato*mix(.16 + .26*pozza, .06, verde); diffuseColor.rgb *= 1. - uBagnato*mix(.42, .18, verde); }`)
        .replace('#include <opaque_fragment>', 'if (uBagnato > 0.) outgoingLight += uCielo*lustro*pow(1. - abs(normalize(vViewPosition).y*viewMatrix[1].y + normalize(vViewPosition).z*viewMatrix[1].z + normalize(vViewPosition).x*viewMatrix[1].x), 2.5);\n#include <opaque_fragment>')
    }
    return m
  }
  const M = 6, prato = tela(200 * M, 240 * M, (x, w, h) => {
    x.fillStyle = '#26402c'; x.fillRect(0, 0, w, h); x.translate(w / 2, h / 2); x.scale(M, M)
    const pista = r => { x.beginPath(); x.arc(0, 42.2, r, 0, Math.PI); x.arc(0, -42.2, r, Math.PI, 0); x.closePath() }
    pista(48.5); x.fillStyle = '#1d2a63'; x.fill() // la pista durante le partite e' coperta da un telo d'erba sintetica blu
    x.save(); x.clip(); for (let i = 0; i < 16000; i++) { x.fillStyle = i % 2 ? 'rgba(80,104,190,.22)' : 'rgba(8,12,40,.25)'; x.fillRect(-49 + caso() * 98, -92 + caso() * 184, 0.35, 0.18) }
    x.strokeStyle = 'rgba(8,12,38,.55)'; x.lineWidth = 0.12; for (let i = 1; i < 4; i++) { pista(36.5 + i * 3.1); x.stroke() } x.restore()
    pista(36.5); x.fillStyle = '#2f6b35'; x.fill()
    for (let i = 0; i < 18; i++) { x.fillStyle = i % 2 ? '#3f8a3f' : '#367a38'; x.fillRect(-34, -52.5 + i * 5.834, 68, 5.9) }
    x.strokeStyle = '#f4f4ee'; x.lineWidth = 0.22; x.strokeRect(-34, -52.5, 68, 105)
    x.beginPath(); x.moveTo(-34, 0); x.lineTo(34, 0); x.stroke(); x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke()
    for (const s of [1, -1]) {
      x.strokeRect(-20.16, s > 0 ? 36 : -52.5, 40.32, 16.5); x.strokeRect(-9.16, s > 0 ? 47 : -52.5, 18.32, 5.5)
      x.beginPath(); x.arc(0, s * 41.5, 9.15, s > 0 ? -2.5 : 0.64, s > 0 ? -0.64 : 2.5); x.stroke()
    }
  })
  const terra = new THREE.Mesh(new THREE.PlaneGeometry(200, 240), erba(new THREE.MeshLambertMaterial({ map: prato })))
  terra.rotation.x = -Math.PI / 2; scene.add(terra)
  // il telo tondo che si stende a centrocampo prima della partita, dritto per chi guarda dalla Sud
  const teloCentro = new THREE.Mesh(new THREE.CircleGeometry(9.35, 72), new THREE.MeshLambertMaterial({ map: carica('centrocampo.webp') }))
  teloCentro.rotation.x = -Math.PI / 2; teloCentro.position.y = 0.05; scene.add(teloCentro)
  const porta = mergeGeometries([[-3.66, 1.22, 0.12, 2.44], [3.66, 1.22, 0.12, 2.44], [0, 2.44, 7.44, 0.12]].map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, 0.12).translate(x, y, 0)))
  for (const z of [52.5, -52.5]) { const m = new THREE.Mesh(porta, new THREE.MeshBasicMaterial({ color: '#f4f4ee' })); m.position.z = z; scene.add(m) }

  // reti, bandierine e tabelloni luminosi a bordo campo
  const maglia = tela(64, 64, (x, w, h) => { x.strokeStyle = 'rgba(245,245,240,.85)'; x.lineWidth = 5; x.strokeRect(0, 0, w, h) }); maglia.wrapS = maglia.wrapT = THREE.RepeatWrapping
  const rete = new Quadri(), F = 5
  for (const s of [1, -1]) {
    const z = 52.5 * s, d = z + 2 * s, e = z + 0.9 * s, A = [-3.66, 0, d], B = [3.66, 0, d], C = [3.66, 2.44, e], D = [-3.66, 2.44, e]
    rete.add(A, B, C, D, [0, 0, 7.3 * F, 0, 7.3 * F, 2.7 * F, 0, 2.7 * F]); rete.add(D, C, [3.66, 2.44, z], [-3.66, 2.44, z], [0, 0, 7.3 * F, 0, 7.3 * F, 0.9 * F, 0, 0.9 * F])
    for (const x of [-3.66, 3.66]) rete.add([x, 0, z], [x, 0, d], [x, 2.44, e], [x, 2.44, z], [0, 0, 2 * F, 0, 0.9 * F, 2.44 * F, 0, 2.44 * F])
  }
  scene.add(new THREE.Mesh(rete.geo(), new THREE.MeshBasicMaterial({ map: maglia, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })))
  const led = tela(2048, 64, (x, w, h) => {
    x.fillStyle = '#5c0d1c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fab906'; x.fillRect(w / 2, 0, w / 2, h); x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = '46px "Russo One"'
    for (const [t, c, k] of [['GRADINO 61', '#ffc21a', 0.125], ['CURVA SUD', '#fff4dc', 0.375], ['SETTORE 19AD', '#7b1022', 0.625], ['IO CI SARÒ!', '#7b1022', 0.875]]) { x.fillStyle = c; x.fillText(t, w * k, h / 2 + 3) }
    x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 1, h); for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1)
  }); led.wrapS = THREE.RepeatWrapping
  const luminosi = new Quadri(), dorsi = new Quadri()
  for (const [a, b] of [[[30, 57], [5, 57]], [[5, 57], [-5, 57]], [[-5, 57], [-30, 57]], [[-30, -57], [30, -57]], [[-35.9, 50], [-35.9, -50]], [[35.9, -50], [35.9, 50]]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, o = -0.12, k = (a[0] + a[1]) / 29, u = [k, 0, k + l / 29, 0, k + l / 29, 1, k, 1]
    luminosi.add([a[0], 0.06, a[1]], [b[0], 0.06, b[1]], [b[0], 0.96, b[1]], [a[0], 0.96, a[1]], u)
    dorsi.add([a[0] + nx * o, 0, a[1] + nz * o], [b[0] + nx * o, 0, b[1] + nz * o], [b[0] + nx * o, 0.98, b[1] + nz * o], [a[0] + nx * o, 0.98, a[1] + nz * o])
  }
  scene.add(new THREE.Mesh(luminosi.geo(), new THREE.MeshBasicMaterial({ map: led, side: THREE.DoubleSide })), new THREE.Mesh(dorsi.geo(), new THREE.MeshBasicMaterial({ color: '#3d3f48', side: THREE.DoubleSide })))
  const angoli = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6).translate(0, 0.75, 0), new THREE.BoxGeometry(0.42, 0.3, 0.02).translate(0.22, 1.33, 0)]), new THREE.MeshLambertMaterial({ color: '#fab906' }), 4)
  ;[[34, 52.5], [-34, 52.5], [34, -52.5], [-34, -52.5]].forEach(([x, z], i) => angoli.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z))); scene.add(angoli)

  const partita = creaGiocatori({ scene, modelli: mGiocatori, leggero, sporca: () => api.sporca() })

  await respiro()
  // ---------- copertura ----------
  const tetto = new Quadri(), traliccio = new Quadri()
  for (let k = 1; k < giro.length; k++) {
    const a = giro[k - 1], b = giro[k]
    tetto.add(P.suAnello(a, 110, 33.2), P.suAnello(b, 110, 33.2), P.suAnello(b, 65, 36.5), P.suAnello(a, 65, 36.5))
    traliccio.add(P.suAnello(a, 110, 31.4), P.suAnello(b, 110, 31.4), P.suAnello(b, 110, 37), P.suAnello(a, 110, 37))
  }
  // membrana tesa fra le costole, illuminata da sotto: spicchi gonfi e travi in ombra
  const membrana = tela(256, 1024, (x, w, h) => {
    const d = x.createImageData(w, h), a = d.data
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = i / w, v = j / h, sp = (v * 9) % 1, gonfio = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.05) / 0.9))), 0.55) * (0.55 + 0.45 * Math.pow(Math.sin(Math.PI * sp), 0.5)), trave = u < 0.05 || u > 0.955, traversa = sp < 0.035
      const l = (trave ? 52 + 40 * (u < 0.05 ? u / 0.05 : 1) : traversa ? 78 : 70 + 150 * gonfio * (0.55 + 0.45 * (1 - v))) * (0.96 + caso() * 0.06), k = (j * w + i) * 4
      a[k] = l * 1.02; a[k + 1] = l * 0.965; a[k + 2] = l * 0.93; a[k + 3] = 255
    }
    x.putImageData(d, 0, 0)
  })
  scene.add(new THREE.Mesh(tetto.geo(), schiara(new THREE.MeshBasicMaterial({ map: membrana, color: '#a89ca0', side: THREE.DoubleSide }), 0.75)))
  const reticolo = tela(128, 128, (x, w, h) => { x.strokeStyle = '#d9d2cf'; x.lineWidth = 7; x.strokeRect(-4, 4, w + 8, h - 8); x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, 0); x.lineTo(w, h); x.stroke() })
  scene.add(new THREE.Mesh(traliccio.geo(), new THREE.MeshBasicMaterial({ map: reticolo, color: '#94888b', alphaTest: 0.4, side: THREE.DoubleSide })))
  // travi a raggiera sotto la membrana e anello di bordo
  const travi = new Quadri(), anelli = new Quadri()
  for (let k = 1; k < giro.length; k++) {
    const a = giro[k - 1], b = giro[k]
    travi.add(P.suAnello(a, 109, 31.7), P.suAnello(a, 65.4, 34.9), P.suAnello(a, 65.4, 36.4), P.suAnello(a, 109, 33.2), [0, 0, 22, 0, 22, 1, 0, 1])
    for (const [r, y, d] of [[65.2, 36.4, 0.35], [65.2, 34.8, 0.22], [80, 33.75, 0.16], [95, 32.7, 0.16]]) anelli.add(P.suAnello(a, r, y - d), P.suAnello(b, r, y - d), P.suAnello(b, r, y + d), P.suAnello(a, r, y + d))
  }
  const graticcio = tela(64, 64, (x, w, h) => { x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.moveTo(0, 5); x.lineTo(w, 5); x.moveTo(0, h - 5); x.lineTo(w, h - 5); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, 0); x.lineTo(w, h); x.stroke() }); graticcio.wrapS = THREE.RepeatWrapping
  scene.add(new THREE.Mesh(travi.geo(), new THREE.MeshBasicMaterial({ map: graticcio, color: '#8f8587', alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide })), new THREE.Mesh(anelli.geo(), new THREE.MeshBasicMaterial({ color: '#a39a99', side: THREE.DoubleSide })))
  const alone = tela(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(255,248,230,.85)'); g.addColorStop(0.45, 'rgba(255,225,180,.16)'); g.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w) })
  const luci = []
  giro.forEach((c, i) => { if (c.t !== undefined ? i % 2 === 0 : c.g !== undefined && Math.abs(c.g) > 34 && i % 3 === 0) {
    const p = P.suAnello(c, 65.5, 35.6), q = P.suAnello(giro[(i + 1) % giro.length], 65.5, 35.6), l = Math.max(0.1, Math.hypot(q[0] - p[0], q[2] - p[2])) // batterie da cinque fari
    for (let k = -2; k <= 2; k++) luci.push(p[0] + ((q[0] - p[0]) * k * 0.62) / l, p[1], p[2] + ((q[2] - p[2]) * k * 0.62) / l)
  } })
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(luci, 3))
  const fanali = new THREE.PointsMaterial({ map: alone, size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); scene.add(new THREE.Points(gl, fanali))

  await respiro()
  // ---------- tabelloni ----------
  // i due sulle curve portano il motto; la prossima partita sta su quello grande di fronte, se il calendario risponde. Poche parole e grandi: devono leggersi da 250 metri
  let gara = null
  const BIANCO = '#efe7d8', GIALLO = '#fab906', S1 = '"Russo One"'
  const testo = (x, t, X, y, alto, largo, colore, font = S1, peso = '') => { x.fillStyle = colore; x.font = `${peso} ${alto}px ${font}`; const m = x.measureText(t).width; if (m > largo) x.font = `${peso} ${Math.floor(alto * largo / m)}px ${font}`; x.fillText(t, X, y) }
  const cartellone = (w, h, partita) => {
    const D = Math.round(w * 0.6)
    const dipingi = x => {
      x.fillStyle = '#0a0406'; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.textAlign = 'center'
      if (!gara || !partita) { testo(x, 'Se tu ci sarai...', w / 2, h * 0.24, h * 0.24, w * 0.9, BIANCO, 'Satisfy'); testo(x, 'IO CI SARÒ!', w / 2, h * 0.65, h * 0.5, w * 0.92, GIALLO); return }
      x.fillStyle = '#7d0f22'; x.fillRect(D, 0, w - D, h); x.fillStyle = GIALLO; x.fillRect(D, 0, h * 0.025, h)
      // a sinistra le squadre, a destra quando si gioca
      const c = (D + w) / 2, l = w - D - h * 0.16
      x.textAlign = 'left'; for (const [t, y] of [[gara.casa, 0.27], [gara.fuori, 0.74]]) testo(x, t.toUpperCase(), h * 0.1, h * y, h * 0.44, D - h * 0.18, t === 'Roma' ? GIALLO : BIANCO)
      const [g, m] = gara.data.split(' '), giorno = `${gara.giorno.slice(0, 3)} ${g} ${m}`; x.textAlign = 'center'
      testo(x, giorno, c, h * (gara.ora ? 0.27 : 0.5), h * 0.27, l, BIANCO); if (gara.ora) testo(x, gara.ora, c, h * 0.68, h * 0.46, l, GIALLO)
    }
    const map = tela(w, h, dipingi); riscrivi.push(() => { dipingi(map.image.getContext('2d')); map.needsUpdate = true }); return new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false })
  }
  const riscrivi = [], K = leggero ? 0.75 : 1, cassa = new THREE.MeshLambertMaterial({ color: '#77727a' })
  for (const s of [1, -1]) {
    const g = new THREE.Group()
    const retro = new THREE.Mesh(new THREE.BoxGeometry(24.6, 8, 0.8), cassa); retro.position.z = 0.45 * s
    const lato = new THREE.Mesh(new THREE.PlaneGeometry(24, 7.5), cartellone(1536 * K, 480 * K, false)); if (s > 0) lato.rotation.y = Math.PI
    g.add(retro, lato); g.position.set(0, 28.6, s * (P.CENTRO + 95)); scene.add(g)
  }
  { // quello grande, sopra la copertura della Nord: si vede uscendo dalla scalinata e dal 61
    const L = 112, H = 29, g = new THREE.Group(), tubo = (x0, y0, z0, x1, y1, z1, r) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), l = a.distanceTo(b); return new THREE.CylinderGeometry(r, r, l, 6).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(x0, y0, z0) }, pezzi = []
    for (let i = -5; i <= 5; i++) { const x = i * L / 10.4; pezzi.push(tubo(x, -H / 2 - 4.5, -0.8, x, H / 2, -0.8, 0.35), tubo(x, -H / 2 - 5, -14, x, H * 0.2, -1, 0.3)); if (i < 5) pezzi.push(tubo(x, -H / 2 - 4.5, -0.8, x + L / 10.4, -H / 2, -0.8, 0.2)) }
    const lato = new THREE.Mesh(new THREE.PlaneGeometry(L, H), cartellone(1984 * K, 512 * K, true)), retro = new THREE.Mesh(new THREE.BoxGeometry(L + 1.6, H + 1.6, 1), cassa); retro.position.z = -0.55
    g.add(new THREE.Mesh(mergeGeometries(pezzi), cassa), retro, lato); g.position.set(leggero ? 12 : 0, 40.6 + H / 2, -(P.CENTRO + 69)); if (leggero) g.scale.x = g.scale.y = 0.86; scene.add(g) // sul telefono piu' stretto e verso destra: cosi' sta tutto nello schermo dritto
  }

  await respiro()
  // ---------- la gente ----------
  const conSalto = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = tempo; sh.uniforms.uS = salto
      sh.vertexShader = 'uniform float uT;uniform float uS;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float fase = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98,78.23)))*43758.5);
        transformed.y += abs(sin(uT*3.4 + fase*.9)) * .17 * uS * step(.25, fase);
        transformed.x += sin(uT*1.3 + fase*6.3) * .03 * smoothstep(.5,1.7,position.y);
        #endif`)
      // chi e' vicino resta in controluce: scuro, con il bordo acceso dai fumogeni
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float dc = length(vViewPosition);
        float ombra = 1. - smoothstep(4., 24., dc);
        float bordo = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 5.);
        outgoingLight *= mix(1., .45, ombra);
        outgoingLight += mix(vec3(.95,.24,.08), vec3(1.,.6,.2), clamp(normal.y,0.,1.)) * bordo * ombra * .45 * smoothstep(.8, 6., dc) * (.35 + .65*clamp(normal.y+.35,0.,1.));
        #include <opaque_fragment>`)
    }
    return m
  }
  const pezzo = (g, f) => { const n = g.index ? g.toNonIndexed() : g; f(n); return n }
  const cil = (a, b, h, s, f, k = 1) => pezzo(new THREE.CylinderGeometry(a, b, h, s, k, true), f)
  const sfera = (r, d, f) => pezzo(new THREE.IcosahedronGeometry(r, d), f)
  const lontano = mergeGeometries([cil(0.21, 0.12, 1.3, 5, g => g.scale(1.1, 1, 0.65).translate(0, 0.68, 0)), cil(0.06, 0.21, 0.13, 5, g => g.scale(1.1, 1, 0.65).translate(0, 1.395, 0))])
  const testina = sfera(0.125, 0, g => g.scale(0.86, 1.15, 0.95).translate(0, 1.6, 0))

  const postoNoi = P.NOI.scalaSopra + (0.98 / P.raggio(61)) * 57.296
  const daScala = (g, f) => ((g - (f < 40 ? P.NOI.scalaSotto : P.NOI.scalaSopra)) * P.raggio(f)) / 57.296 // metri dalla nostra scala
  const vicini = [], lontani = [], limite = leggero ? [3.5, 15.5] : [-1, 18.5]
  const passo = leggero ? 0.54 : 0.5
  for (const f of file) {
    const r = P.raggio(f), dg = (g0) => (g0 / r) * 57.296
    for (let g = -P.ARCO + 1; g < P.ARCO - 1;) {
      const vicino = g > limite[0] && g < limite[1]
      const gg = g + dg((caso() - 0.5) * 0.12)
      if (P.libero(gg, f) && !nostri.occupato(gg, f) && (caso() > 0.05 || (f > 50 && Math.abs(daScala(gg, f)) < 6)) && !(Math.abs(gg - postoNoi) * r / 57.3 < 0.52 && f === 61)) (vicino ? vicini : lontani).push([gg, f])
      g += dg(vicino ? passo : leggero ? 0.95 : 0.6)
    }
  }
  const tmp = new THREE.Object3D(), col = new THREE.Color()
  // a blocchi (zona e altezza): la scheda video salta quelli fuori inquadratura
  const metti = (geo, elenco, colori) => {
    const mat = conSalto(new THREE.MeshLambertMaterial()), blocchi = new Map()
    for (const e of elenco) { if (!blocchi.has(e.b)) blocchi.set(e.b, []); blocchi.get(e.b).push(e) }
    for (const lista of blocchi.values()) {
      const m = new THREE.InstancedMesh(geo, mat, lista.length)
      lista.forEach((e, i) => { tmp.position.set(...e.p); tmp.rotation.y = e.a; tmp.scale.set(e.s * e.l, e.s, e.s * e.l); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, col.set(scegli(colori))) })
      m.computeBoundingSphere(); m.boundingSphere.radius += 1; scene.add(m)
    }
  }
  const persona = ([g, f]) => ({ p: P.punto(g, P.raggio(f) + 0.33 + caso() * 0.12, P.quota(f)), a: Math.PI - g / 57.296 + (caso() - 0.5) * 0.7, s: 0.93 + caso() * 0.11, l: 0.95 + caso() * 0.25, b: `${f < 20 ? 0 : f < 40 ? 1 : f < 62 ? 2 : 3} ${Math.floor((g + 1) / 10)}` })
  const gente = vicini.map(persona), metri = vicini.map(([g, f]) => Math.abs(daScala(g, f)))
  // chi da' il cinque: due per lato, sul bordo della nostra scala
  const danno = new Map(); for (const [f, l] of [[47, 1], [50, -1], [53, 1], [56, -1]]) { let chi = -1, d = 1.7; vicini.forEach(([g, q], i) => { const x = daScala(g, q) * l; if (q === f && x > 0.5 && x < d) { d = x; chi = i } }); if (chi >= 0) { danno.set(chi, l); const [g, q] = vicini[chi], dg = (d - 0.86) * l / P.raggio(q), [x, , z] = gente[chi].p, dz = z - P.CENTRO, c = Math.cos(dg), n = Math.sin(dg); gente[chi].p = [x * c + dz * n, gente[chi].p[1], P.CENTRO + dz * c - x * n] } } // un passo verso la scala
  // chi sale con noi nella scalinata interna
  const salgono = [[5.2, 86.2], [8.9, 87.2], [7.75, 85.7], [5.75, 89.4], [8.4, 90.6], [6.6, 87.4], [5.5, 101.4], [8.8, 102.6], [7, 104.3], [5.3, 105.7], [8.3, 106.9], [7.5, 113], [6.1, 114.6], [9.4, 117], [3.6, 118.5], [7.2, 122], [11.4, 121], [5, 127], [8.6, 131]].map(([g, r]) => ({ p: P.punto(g, r, P.pavimentoTunnel(((o = r > 98 ? N.piano : N.cima) => Math.floor((r - o) / N.pedata + 1) * N.pedata + o - 0.001)())), a: Math.PI - g / 57.296, s: 0.96 + caso() * 0.08, l: 1.05, b: 'dentro' }))
  // ombra di contatto sotto ogni persona, anche dove le ombre vere non arrivano
  { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.66).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tela(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.45, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w) }), color: '#0a0608', transparent: true, depthWrite: false }), gente.length)
    gente.forEach((e, i) => { tmp.position.set(e.p[0], e.p[1] + 0.012, e.p[2]); tmp.rotation.set(0, e.a, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix) }); m.frustumCulled = false; scene.add(m) }
  // niente braccia alzate subito davanti ai nostri occhi
  const davanti = ([g, f]) => (f > 51 && f < 62 && Math.abs(daScala(g, f)) < 3.6) || (f > 28 && f < 39 && Math.abs(g - N.g) < 4)
  const posaDi = i => (davanti(vicini[i]) ? 0 : [0, 1, 0, 2, 0][i % 5]), NOMI = ['giu', 'su', 'pugno']
  // ognuno cambia dettaglio con la distanza (v scolpito, m medio, l leggero, z sagoma) e chi e' fuori inquadratura non si disegna
  const LIVELLI = ['v', 'm', 'l', 'z', 'p'], ACCANTO = (leggero ? 2.4 : 5) ** 2 // p = a un passo, con la testa a parte
  const occhi = { value: new THREE.Vector3() }
 , ABITI = ['#15161c', '#101014', '#1b1d26', '#24262e', '#2c2f3a', '#1d2536', '#3a3d45', '#5f1524', '#6d1a2a', '#7b1a2a', '#4c4a48', '#8f8a82', '#b9790c']
  let schiera = null, stringe = 1
  // ---------- la sciarpata: quando si arriva al 61 il settore alza le sciarpe ----------
  // chi ha le braccia giu' passa alla posa a braccia alzate e la sciarpa sale con le mani, ognuno con un attimo di ritardo diverso
  const sciarpe = []; let suPrima = 0
  // chi sta intorno a noi non le alza: coprirebbe il campo
  const tende = i => { const [g, f] = vicini[i]; return f > 42 && f < 75 && f !== 61 && !(f > 50 && metri[i] < 7) && posaDi(i) !== 2 && !(f > 57 && f < 62 && Math.abs(daScala(g, f)) < 3.6) && (i * 7919) % 100 < 46 }
  const cuciSciarpe = elenco => {
    const u = 1 / SCALA, f = (t, h) => new THREE.Vector3((t - 0.5) * 1.34 * u, (1.92 + (h - 0.5) * 0.215 - Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.14) / 0.72))) * 0.035 - Math.max(0, Math.abs(t - 0.5) - 0.37) ** 1.5 * 1.1) * u, 0.145 * u)
    const forma = mergeGeometries([foglio(12, 1, f), foglio(12, 1, (t, h) => f(1 - t, h))])
    // sciarpe giallorosse qualsiasi: quelle del Gradino le alza solo il gruppo (src/nostri.js)
    const lana = f => tela(768, 100, (x, w, h) => { x.fillStyle = '#7b1a2a'; x.fillRect(40, 0, w - 80, h); f(x, w, h); x.strokeStyle = '#e79f12'; x.lineWidth = 3; for (let i = 0; i < 20; i++) for (const s of [0, 1]) { x.beginPath(); x.moveTo(s ? w - 41 : 41, i * 5 + 2); x.lineTo(s ? w - 3 - (i % 3) * 4 : 3 + (i % 3) * 4, i * 5 + 2); x.stroke() } })
    const comuni = [lana((x, w, h) => { x.fillStyle = '#e8a313'; x.fillRect(40, 8, w - 80, 12); x.fillRect(40, h - 20, w - 80, 12); x.font = '62px "Russo One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ROMA', w * 0.27, h / 2 + 3); x.fillText('ROMA', w * 0.73, h / 2 + 3) }), lana((x, w, h) => { x.fillStyle = '#e8a313'; for (let i = 0; i < 6; i++) x.fillRect(40 + (i * 2 + 1) * (w - 80) / 13, 0, (w - 80) / 13, h) })]
    ;comuni.forEach((map, k) => {
      const lista = elenco.filter((q, i) => i % 2 === k), g = forma.clone(), m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 }), lista.length)
      lista.forEach((q, i) => m.instanceMatrix.array.set(q.m, i * 16)); g.setAttribute('ritardo', new THREE.InstancedBufferAttribute(new Float32Array(lista.map(q => q.r)), 1)); g.setAttribute('carattere', new THREE.InstancedBufferAttribute(new Float32Array(lista.map(q => q.c[0] % 1)), 1))
      m.material.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { uT: tempo, uS: salto, uAlza: alza })
        sh.vertexShader = 'attribute float ritardo, carattere; uniform float uT, uS, uAlza;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float su = smoothstep(0., .4, uAlza - ritardo*.6);
          transformed.z += sin(uv.x*15. + uT*4. + ritardo*20.)*.012;
          transformed.x *= .35 + .65*su; transformed.y -= (1. - su)*.24; transformed *= step(.02, su);
          float fase = carattere;
          transformed.z += sin(uT*3.4 + fase*6.3)*.05*uS;
          transformed.y += abs(sin(uT*3.4 + fase*.9)) * .075 * uS * step(.25, fase); // stesso salto di src/persone.js
          transformed.x += sin(uT*1.3 + fase*6.3) * .014;`)
      }
      m.frustumCulled = false; m.visible = false; scene.add(m); sciarpe.push(m)
    })
  }
  Promise.all([mFolla, mGruppo]).then(([forme, gruppo]) => {
    const stoffa = vestiFolla(tempo, salto, 1, { occhi })
    { const g = mergeGeometries([lontano, testina]), n = lontano.attributes.position.count, p = g.attributes.position, z = new Float32Array(p.count); for (let i = 0; i < p.count; i++) z[i] = i >= n ? (p.getY(i) > 1.62 ? 4 : 1) : p.getY(i) < 0.75 ? 2 : 0
      g.setAttribute('zona', new THREE.BufferAttribute(z, 1)); g.scale(1 / SCALA, 1 / SCALA, 1 / SCALA); for (const n of NOMI) forme['z' + n] = g }
    const quanti = [0, 0, 0], chi = gente.map((e, i) => {
      tmp.position.set(...e.p); tmp.rotation.set(0, e.a, 0); tmp.scale.set(e.s * e.l, e.s, e.s * e.l).multiplyScalar(SCALA); tmp.updateMatrix(); const k = danno.has(i) ? 0 : posaDi(i), r = tende(i) && !danno.has(i) ? ((i * 131) % 97) / 97 : -1, carattere = ((i * 0.6180339) % 1) * 0.996 + 0.002; quanti[k]++; if (r >= 0 && k !== 1) quanti[1]++
      const c = conCarattere(col.set(scegli(ABITI)), carattere)
      return { k, r, base: tmp.clone(), tinta: col.toArray(), m: tmp.matrix.toArray(), c, t: testaDi(c[0]), cinque: danno.get(i) || 0, x: e.p[0], y: e.p[1] + 1, z: e.p[2] }
    })
    const presso = vestiFolla(tempo, salto, 1, { occhi, vicino: true, leggero }), pochi = leggero ? 40 : 110
    const accanto = (g, mat) => { const m = new THREE.InstancedMesh(g, mat, pochi); m.setColorAt(0, col); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.visible = false; scene.add(m); return m }
    const capi = teste(gruppo, forme).map(g => accanto(g, presso)), saluti = [1, -1].map(l => accanto(l > 0 ? forme.pcinque : specchia(forme.pcinque), vestiFolla(tempo, salto, 1, { occhi, vicino: true, cinque: l, leggero })))
    const reti = NOMI.map((n, k) => LIVELLI.map(l => { if (l === 'p') return accanto(forme[l + n], presso); const m = new THREE.InstancedMesh(forme[l + n], stoffa, quanti[k]); m.setColorAt(0, col); m.count = 0; m.frustumCulled = false; m.receiveShadow = l === 'v' || l === 'm'; m.visible = false; scene.add(m); return m }))
    const buie = NOMI.map((n, k) => { const m = soloOmbra(forme['l' + n], quanti[k]); scene.add(m); return m })
    cuciSciarpe(chi.filter(q => q.r >= 0))
    const penombra = vestiFolla(tempo, salto, 0.3, { occhi })
    salgono.forEach((e, i) => { const m = new THREE.InstancedMesh(forme[(i < 6 ? 'v' : 'm') + NOMI[i % 3 === 1 && i < 11 ? 2 : 0]], penombra, 1); tmp.position.set(...e.p); tmp.rotation.set(0, e.a, 0); tmp.scale.setScalar(e.s * SCALA); tmp.updateMatrix(); m.setMatrixAt(0, tmp.matrix); m.setColorAt(0, col.fromArray(conCarattere(col.set(['#15161c', '#7b1a2a', '#24262e'][i % 3]), (i * 0.37 + 0.11) % 1))); m.frustumCulled = false; m.userData.dentro = true; scene.add(m); interni.push(m) })
    const braccio = creaBraccio({ scene, forma: forme.mio, persone: chi.filter(u => u.cinque).map(u => ({ m: u.m, lato: -u.cinque })), leggero })
    return prepara(scene).then(() => { api.braccio = braccio; schiera = { chi, reti, buie, capi, saluti, per: NOMI.map((_, k) => chi.filter(u => u.k === k)) }; ultima.w = 0; api.sporca() }).then(() => mVeri).then(async veri => {
      await nostri.vesti(veri)
      // chi aspetta sulla scala: persone vere, il braccio si alza quando ci si avvicina
      const nuovi = []; for (const [j, u] of chi.filter(u => u.cinque).entries()) {
        const e = gente[chi.indexOf(u)], p = await veri.persona(CHI[15 + j].nome, { maglia: ['#6e1a30', '#26262c', '#2c2f3a', '#6e1a30'][j] }); p.G.position.set(...e.p); p.G.rotation.y = e.a; p.G.scale.setScalar(0.97 + j * 0.015); p.G.visible = false; p.muovi(FERMI[j], j); scene.add(p.G); await prepara(p.G); nuovi.push({ p, u, j, mira: braccio.tutti[j] })
      }
      const m = await veri.mano('#26262c'); m.visible = false; braccio.base.add(m); await prepara(m); braccio.base.remove(m); m.visible = true; braccio.vera(m)
      const resta = u => !u.cinque; schiera.chi = schiera.chi.filter(resta); schiera.per = schiera.per.map(l => l.filter(resta)); aspettano.push(...nuovi); ultima.w = 0; api.sporca()
      // e tutti quelli abbastanza vicini da guardarli in faccia
      const lunga = VERI[3] + 2, folla = schiera.chi.filter(u => { const q = u.base.position, r = Math.hypot(q.x, q.z - P.CENTRO), g = Math.atan2(-q.x, q.z - P.CENTRO) * 57.296, su = r > 82; return Math.abs(g - (su ? P.NOI.scalaSopra : P.NOI.scalaSotto)) * r / 57.3 < lunga })
      for (const u of folla) { const b = u.base; b.scale.x *= 0.95 / Math.max(0.95, b.scale.x / b.scale.y); b.scale.setScalar(b.scale.y / SCALA); b.updateMatrix(); u.vera = { x: u.x, y: u.y, z: u.z, m: b.matrix.toArray(), c: u.tinta, r: u.r } }
      const dove = o => o.getWorldPosition(new THREE.Vector3()).toArray(), presenti = [...nostri.persone.map((o, i) => [i, ...dove(o)]), ...nuovi.map(({ p, j }) => [15 + j, ...dove(p.G)])]
      const reale = await creaSchiera({ veri, scene, gente: folla.map(u => u.vera), presenti, leggero, prepara, respiro }); schiera.reale = reale; ultima.w = 0; api.sporca()
    }).catch(e => console.warn('persone vere non arrivate', e))
  }).catch(e => console.warn('modelli della gente non arrivati', e))
  // ---------- chi aspetta sulla scala: ti guarda arrivare, sorride, alza la mano ----------
  const VERI = leggero ? [2, 4.5, 8, 13] : [2.6, 5.5, 11, 21] // fin dove arriva ogni livello delle persone vere
  const aspettano = [], FERMI = ['m_idle_neutral_01', 'm_idle_look_around_01', 'm_idle_neutral_03', 'm_idle_breathe_01'], pT = new THREE.Vector3(), pN = new THREE.Vector3(), pD = new THREE.Vector3(), Qi = new THREE.Quaternion(), { smoothstep } = THREE.MathUtils
  const saluta = (t, colpo) => {
    const c = camera.position, r = Math.hypot(c.x, c.z - P.CENTRO)
    for (const { p, u, j, mira } of aspettano) {
      const d = mira.r - r, lontano = p.G.position.distanceTo(c); p.G.visible = !coperto && lontano < 45 && lontano > 0.5; if (!p.G.visible || lontano > 25) continue
      for (const m of p.minuti) m.visible = lontano < 14; p.taglia(lontano < 3 ? 0 : lontano < 8 ? 1 : 2)
      const k = (1 - smoothstep(d, 1.9, 3.6)) * smoothstep(d, -1.6, -0.4), attento = (1 - smoothstep(d, 4, 8)) * smoothstep(d, -2, -0.6)
      p.muovi(FERMI[j], t + j * 3); viso(p, t, j * 2.3, 0.35 * (1 - attento)); p.faccia('ride', 0.15 + 0.6 * attento)
      p.G.updateMatrixWorld(true); p.G.getWorldQuaternion(Qi).invert(); pN.copy(mira.n).applyQuaternion(Qi); pD.set(0, 1, -0.2)
      pT.copy(mira.p).addScaledVector(mira.n, -0.05 * colpo); p.G.worldToLocal(pT).addScaledVector(pD.normalize(), -0.085).addScaledVector(pN, -0.018)
      p.braccio(u.cinque > 0 ? 'R' : 'L', pT, pD, pN, k); p.guarda(c, attento * 0.85)
    }
  }
  const interni = [], SOGLIE = (leggero ? [2.2, 5, 11] : [3, 7, 16]).map(d => d * d), tronco = new THREE.Frustum(), pv = new THREE.Matrix4(), palla = new THREE.Sphere(new THREE.Vector3(), 1.4)
  const ultima = { p: new THREE.Vector3(), d: new THREE.Vector3(), w: 0 }, sedili = { elenco: [], reti: [] }
  const LIMITE = leggero ? 40 : 110, vuota = reti => { for (const m of reti) m.count = 0 }, aggiungi = (m, u) => { const i = m.count++; m.instanceMatrix.array.set(u.m, i * 16); if (u.c) m.instanceColor.array.set(u.c, i * 3) }
  const spedisci = reti => { for (const m of reti) { m.visible = m.count > 0; if (m.count) for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true } } }
  let coperto = false // dentro la scalinata interna: dalla bocca si vede solo gente lontana
  const dettaglio = () => { // si rifa' solo quando la camera si e' mossa abbastanza: i margini delle sfere coprono il resto
    camera.updateMatrixWorld(); camera.getWorldDirection(guarda)
    if (ultima.w === camera.projectionMatrix.elements[0] && ultima.p.distanceToSquared(camera.position) < 0.0016 && ultima.d.dot(guarda) > 0.99994) return
    ultima.w = camera.projectionMatrix.elements[0]; ultima.p.copy(camera.position); ultima.d.copy(guarda)
    tronco.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const { x, y, z } = camera.position
    vuota(sedili.reti)
    for (const u of sedili.elenco) {
      palla.center.set(u.x, u.y, u.z); palla.radius = 0.65; if (!tronco.intersectsSphere(palla)) continue
      const d = (u.x - x) ** 2 + (u.y - y) ** 2 + (u.z - z) ** 2; aggiungi(sedili.reti[coperto ? 2 : u.a && d < SOGLIE[1] ? 0 : u.a && d < SOGLIE[2] ? 1 : 2], u)
    }
    spedisci(sedili.reti)
    if (!schiera) return
    const { chi, reti, capi, saluti } = schiera
    const reale = coperto ? null : schiera.reale, fin = VERI.map(d => d * d * stringe); reale?.vuota(); if (!reale) schiera.reale?.vuota()
    for (const r of reti) vuota(r); vuota(capi); vuota(saluti)
    for (const u of chi) {
      const d = (u.x - x) ** 2 + (u.y - y) ** 2 + (u.z - z) ** 2; if ((u.x - x) ** 2 + (u.z - z) ** 2 < 0.33 && Math.abs(u.y - y) < 1.5) continue // la camera gli passa attraverso
      palla.center.set(u.x, u.y, u.z); palla.radius = 1.4; if (!tronco.intersectsSphere(palla)) continue
      const posa = u.r >= 0 && alza.value > u.r * 0.6 + 0.12 ? 1 : u.k
      if (reale && u.vera && d < fin[3] && reale.aggiungi(u.vera, d < fin[0] ? 0 : d < fin[1] ? 1 : d < fin[2] ? 2 : 3, posa === 1 && u.r >= 0)) continue
      if (!coperto && d < (u.cinque ? 36 : ACCANTO) && capi[u.t].count < LIMITE && reti[posa][4].count < LIMITE) { aggiungi(u.cinque && posa === 0 ? saluti[u.cinque > 0 ? 1 : 0] : reti[posa][4], u); aggiungi(capi[u.t], u); continue }
      aggiungi(reti[posa][coperto ? 3 : d < SOGLIE[0] ? 0 : d < SOGLIE[1] ? 1 : d < SOGLIE[2] ? 2 : 3], u)
    }
    for (const r of reti) spedisci(r); spedisci(capi); spedisci(saluti); schiera.reale?.spedisci()
  }
  // chi fa ombra: tutti quelli nella zona illuminata, anche alle spalle, con la figura piu' semplice
  const raccogli = () => {
    const { x, y, z } = fari.target.position, q = (RAGGIO * 1.3) ** 2, vicino = u => (u.x - x) ** 2 + (u.y - y) ** 2 + (u.z - z) ** 2 < q
    const riempi = (m, lista) => { let n = 0; for (const u of lista) if (vicino(u)) m.instanceMatrix.array.set(u.m, n++ * 16); m.userData.quanti = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true }
    if (schiera) { const { reale } = schiera; if (reale) reale.ombre(schiera.chi.filter(u => u.vera && vicino(u)).map(u => u.vera)); schiera.buie.forEach((m, k) => riempi(m, reale ? schiera.per[k].filter(u => !u.vera) : schiera.per[k])) }
    riempi(sedili.ombra, sedili.fanno)
  }
  await respiro()
  const laggiu = lontani.map(persona)
  metti(lontano, laggiu, GIACCHE); metti(testina, laggiu, [...PELLE, ...CAPELLI])
  // seggiolini azzurri nella zona che attraversiamo
  const posti = [...vicini, ...nostri.elenco.filter(([x]) => Math.abs(x) > 0.7).map(([x, f]) => [P.NOI.scalaSopra + (x / P.raggio(f)) * 57.296, f])], accanto = ([g, f]) => Math.abs(daScala(g, f)) < 3.6
  const plastica = new THREE.MeshPhongMaterial({ color: '#2f6fb8', specular: '#2c3d52', shininess: 22, side: THREE.DoubleSide })
  for (const p of posti) { const [g, f] = p, q = P.punto(g, P.raggio(f) + 0.5, P.quota(f)); tmp.position.set(...q); tmp.rotation.set(0, Math.PI - g / 57.296, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); sedili.elenco.push({ m: tmp.matrix.toArray(), x: q[0], y: q[1] + 0.5, z: q[2], a: accanto(p) }) }
  sedili.fanno = sedili.elenco.filter(u => u.a)
  sedili.reti = [[seggiolino(leggero ? 6 : 8, leggero ? 10 : 14), sedili.fanno.length], [seggiolino(4, 8, false), sedili.fanno.length], [seggiolino(2, 5, false), posti.length]].map(([forma, n], i) => { const m = new THREE.InstancedMesh(forma, plastica, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = i < 2; scene.add(m); return m })
  sedili.ombra = soloOmbra(seggiolino(3, 6, false), sedili.fanno.length, THREE.DoubleSide); scene.add(sedili.ombra)

  await respiro()
  // resto dello stadio: una fila di sagome per ogni gradone
  const folla = tela(2048, 128, (x, w, h) => {
    for (let i = 0; i < 74; i++) {
      const cx = i * 27.7 + 12 + caso() * 6, a = 62 + caso() * 10; if (caso() < 0.08) continue
      x.fillStyle = scegli(GIACCHE); x.beginPath(); x.roundRect(cx - 12, h - a, 24, a + 8, 8); x.fill()
      if (caso() < 0.28) { x.lineWidth = 6; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(cx - 9, h - a + 8); x.lineTo(cx - 15, h - a - 34); x.moveTo(cx + 9, h - a + 8); x.lineTo(cx + 15, h - a - 34); x.stroke() }
      x.fillStyle = scegli(PELLE); x.beginPath(); x.ellipse(cx, h - a - 9, 6.5, 8.5, 0, 0, 7); x.fill()
      x.fillStyle = scegli(CAPELLI); x.beginPath(); x.ellipse(cx, h - a - 13, 7, 6, 0, 0, 7); x.fill()
    }
  })
  folla.wrapS = THREE.RepeatWrapping
  const sagome = new Quadri()
  for (const f of file) {
    const r = P.raggio(f) + 0.4, y = P.quota(f); let u = caso()
    for (let k = 1; k < giro.length; k++) {
      const a = giro[k - 1], b = giro[k]; if (a.zona === 'sud' && b.zona === 'sud') continue
      const pa = P.suAnello(a, r, y), pb = P.suAnello(b, r, y), du = Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) / 38
      if (a.zona === 'nord' && f > 50 && Math.abs(a.g) < P.tabellone(f)) { u += du; continue }
      sagome.add(pa, pb, [pb[0], y + 2.35, pb[2]], [pa[0], y + 2.35, pa[2]], [u, 0, u + du, 0, u + du, 1, u, 1]); u += du
    }
  }
  { const mat = schiara(new THREE.MeshBasicMaterial({ map: folla, color: '#b9aeb2', alphaTest: 0.5, side: THREE.DoubleSide }), 0.35); for (const g of aSpicchi(sagome.geo(), 12)) scene.add(new THREE.Mesh(g, mat)) }

  await respiro()
  // ---------- striscioni dei gruppi ----------
  const conPieghe = m => { // telo legato alla ringhiera: pieghe appena mosse dal vento
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = tempo
      sh.fragmentShader = 'uniform float uT;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= .93 + .1*sin(vMapUv.x*41. + sin(vMapUv.y*3.+uT*.9)*.9) + .05*sin(vMapUv.x*97. - uT*1.3);\n#include <opaque_fragment>')
    }
    return m
  }
  // lo striscione segue la curva della balaustra; un lato si legge dal campo, l'altro dai gradoni
  const copribili = [] // striscioni che i teli delle coreografie coprono: intanto si tolgono
  const appendi = (nome, g, r, y, h, sotto) => {
    const teli = [0, 1].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 1)))
    const m = conPieghe(new THREE.MeshBasicMaterial({ color: '#d2c8c5', map: carica(nome, t => {
      const w = (h * t.image.width) / t.image.height
      teli.forEach((s, verso) => {
        const q = s.geometry.attributes.position, uv = s.geometry.attributes.uv, rr = r + verso * 0.05
        for (let i = 0; i < q.count; i++) q.setXYZ(i, ...P.punto(g + (((uv.getX(i) - 0.5) * w * (verso ? -1 : 1)) / rr) * 57.296, rr, y + (uv.getY(i) - 0.5) * h))
        q.needsUpdate = true; s.geometry.computeBoundingSphere(); scene.add(s)
      })
    }) }))
    for (const s of teli) s.material = m
    if (sotto) copribili.push(...teli)
  }
  for (const G of GRUPPI) {
    const alBlocco = P.VOMITORI.some(([a, b]) => Math.abs(G.lato) > a && Math.abs(G.lato) < b)
    const [r, y] = G.livello === 'balaustra' ? [53.45, 3.45 - G.alto / 2] : G.livello === 'muretto' ? [82.6, (alBlocco ? P.SOLETTA + 1.3 : MURO + 1.2) - G.alto / 2] : [P.raggio(G.livello), P.quota(G.livello) + 3]
    appendi(`gruppi/${G.telo}.webp`, G.lato, r, y, G.alto, G.livello !== 'balaustra' && Math.abs(G.lato) < 20)
  }
  const gNoi = P.NOI.scalaSopra + 3.6
  appendi('striscione.webp', gNoi, P.raggio(66), P.quota(66) + 2.9, 1.12)
  const noi = V(P.punto(gNoi, P.raggio(66), P.quota(66) + 3.7))

  await respiro()
  // ---------- bandiere ----------
  const vento = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = tempo
      sh.vertexShader = 'uniform float uT; varying float vPiega;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float dovEx = instanceMatrix[3].x;
        #else
        float dovEx = modelMatrix[3].x;
        #endif
        float k = uv.x, o = uT*5.2 + dovEx*1.7, giu = 1. - uv.y;
        float f1 = k*6. - o + giu*1.4, f2 = k*12. - o*1.55 + uv.y*2.4;
        transformed.z += (sin(f1)*.13 + sin(f2)*.03) * k * (1.6 - .6*k);
        transformed.y += sin(k*4.2 - o*.7)*.1*k - k*k*.16;
        transformed.x -= k*k*.1*(1. + sin(o*.6));
        vPiega = (cos(f1) + cos(f2)*.55) * smoothstep(0., .3, k);`)
      sh.fragmentShader = 'varying float vPiega;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec2 dritto = vec2(gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x, vMapUv.y); vec4 filo = texture2D(map, dritto); diffuseColor *= filo;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= filo.rgb;').replace('#include <opaque_fragment>', 'outgoingLight *= 1. + .34*vPiega;\n#include <opaque_fragment>')
    }
    return m
  }
  const stoffa = map => vento(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22 }))
  const cucita = d => stoffa(tela(384, 256, d))
  const stoffe = {
    meta: cucita((x, w, h) => { x.fillStyle = '#8c1428'; x.fillRect(0, 0, w, h / 2); x.fillStyle = '#f7a81b'; x.fillRect(0, h / 2, w, h / 2) }),
    strisce: cucita((x, w, h) => { for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#f7a81b' : '#8c1428'; x.fillRect((i * w) / 6, 0, w / 6 + 1, h) } }),
    scacchi: cucita((x, w, h) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#f7a81b' : '#8c1428'; x.fillRect((i * w) / 6, (j * h) / 4, w / 6 + 1, h / 4 + 1) } }),
  }
  const drappo = new THREE.PlaneGeometry(1, 1, 22, 8).translate(0.5, 0, 0), asta = new THREE.CylinderGeometry(0.022, 0.03, 1, 6), legno = new THREE.MeshLambertMaterial({ color: '#b98a55' })
  // il perno e' nelle mani di chi la tiene, cosi' l'asta spazza l'aria da una parte all'altra
  const bandiera = (g, f, tipo, w = 2.2, alt = 3.4, prop = 1.5, ampia = 0.32) => {
    const G = new THREE.Group(), a = new THREE.Mesh(asta, legno), h = w / prop
    if (!stoffe[tipo]) stoffe[tipo] = stoffa(carica(tipo))
    const d = new THREE.Mesh(drappo, stoffe[tipo])
    a.scale.y = alt; a.position.y = alt / 2 - 0.3; d.scale.set(w, h, w * 0.75); d.position.y = alt - 0.35 - h / 2; G.add(a, d)
    const [x, y, z] = P.punto(g, P.raggio(f) + 0.35, P.quota(f)); G.position.set(x, y + 1.25, z)
    G.userData = { y: Math.PI - g / 57.296, f: caso() * 6, v: 1.1 + caso() * 0.6, k: ampia }
    scene.add(G); return G
  }
  const PROP = { 'b-royalist': 1.164, 'b-quadraro2': 0.875 }
  const bandiere = [bandiera(P.NOI.scalaSopra + 3.4, 55, 'bandiera.webp', 2.8, 3.6, 1.414)]
  for (const G of GRUPPI) for (const [n, g, f, w] of G.bandiere) bandiere.push(bandiera(g, f, `gruppi/${n}.webp`, w, w + 2.3, PROP[n] || 1, 0.42))
  // bandiere storiche: lupetto, monogramma, SPQR e l'omaggio ad Agostino
  const dipinta = (w, h, nome, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const fai = im => { f(c.getContext('2d'), w, h, im); t.needsUpdate = true; api.sporca() }; if (nome) { const i = new Image(); i.onload = () => fai(i); i.src = base + 'img/' + nome } else { f(c.getContext('2d'), w, h); t.needsUpdate = true } return stoffa(t) }
  const tinto = (im, colore) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d'); k.drawImage(im, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = colore; k.fillRect(0, 0, c.width, c.height); return c }
  const alCentro = (x, w, h, im, k) => { const a = h * k, l = (a * im.width) / im.height; x.drawImage(im, (w - l) / 2, (h - a) / 2, l, a) }
  Object.assign(stoffe, {
    lupetto: dipinta(480, 320, 'lupetto.webp', (x, w, h, im) => { x.fillStyle = '#8c1428'; x.fillRect(0, 0, w, h); alCentro(x, w, h, tinto(im, '#f7a81b'), 0.82) }),
    asrGiallo: dipinta(420, 400, 'asr.webp', (x, w, h, im) => { x.fillStyle = '#f0a51c'; x.fillRect(0, 0, w, h); alCentro(x, w, h, tinto(im, '#7d1429'), 0.8) }),
    asrRosso: dipinta(420, 400, 'asr.webp', (x, w, h, im) => { x.fillStyle = '#7d1429'; x.fillRect(0, 0, w, h); alCentro(x, w, h, tinto(im, '#f0a51c'), 0.8) }),
    spqr: dipinta(480, 320, null, (x, w, h) => { x.fillStyle = '#8c1428'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#f0b429'; x.lineWidth = 10; x.strokeRect(18, 18, w - 36, h - 36); x.font = '148px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SPQR', w / 2, h / 2 + 8, w - 70) }),
    ago: dipinta(480, 320, null, (x, w, h) => { x.fillStyle = '#f4efe4'; x.fillRect(0, 0, w, h); x.fillStyle = '#8c1428'; x.fillRect(0, 0, w, 40); x.fillStyle = '#f0a51c'; x.fillRect(0, h - 40, w, 40); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1b1512'; x.font = '110px Satisfy'; x.fillText('Agostino', w / 2, 116); x.fillStyle = '#8c1428'; x.font = '116px "Russo One"'; x.fillText('10', w / 2, 218) }),
  })
  for (const [tipo, g, f, w, prop] of [['lupetto', 3.4, 19, 3, 1.5], ['asrGiallo', 12.6, 15, 2.6, 1.05], ['spqr', -4.4, 26, 2.9, 1.5], ['ago', 16.4, 29, 2.9, 1.5], ['asrRosso', -15.5, 17, 2.7, 1.05], ['lupetto', 20, 49, 3.1, 1.5], ['asrGiallo', -13, 50, 2.7, 1.05], ['spqr', 26.5, 60, 3, 1.5], ['ago', -27, 47, 3, 1.5], ['asrRosso', 14.6, 53, 2.6, 1.05]]) bandiere.push(bandiera(g, f, tipo, w, w + 2.1, prop, 0.42))
  // Mancini sulla pista, sotto la Sud, con la bandiera del topo
  const mancini = nostri.omino({ pelle: '#d3a27f', capelli: '#2a1c14', barba: true, canta: true, maglia: '#a5182e', corti: '#eeeae6', calze: '#17171b', scarpe: '#d7e02a', posa: 'asta' })
  mancini.position.set(-14, 0, 83.5); scene.add(mancini)
  { const nome = tela(300, 340, (x, w) => { x.fillStyle = '#f7ead0'; x.textAlign = 'center'; x.font = '46px "Russo One"'; x.fillText('MANCINI', w / 2, 60, 280); x.font = '230px "Russo One"'; x.fillText('23', w / 2, 266) }), m = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.196, 0.42, 14, 1, true, Math.PI - 0.95, 1.9).scale(1.12, 1, 0.76), new THREE.MeshLambertMaterial({ map: nome, transparent: true, emissive: '#ffffff', emissiveMap: nome, emissiveIntensity: 0.2 })); m.position.y = 1.19; mancini.add(m) }
  // la bandiera vera, ritagliata dalla foto fornita dal gruppo
  const delTopo = bandiera(0, 1, 'topo.webp', 3.6, 4.7, 768 / 612, 0.36); stoffe['topo.webp'].alphaTest = 0.5; delTopo.position.copy(mancini.position).add(new THREE.Vector3(0, 1.22, 0.33)); delTopo.userData.y = 0.15; bandiere.push(delTopo)
  const coreo = creaCoreografie({ scene, cartella: base + 'img/', tempo, leggero })
  const grandi = bandiere.map(b => b.position.clone())
  for (let i = 0; i < (leggero ? 24 : 44); i++) {
    const f = scegli(file), g = -40 + caso() * 80; if (!P.libero(g, f) || (Math.abs(g - (f < 40 ? 7 : 10.75)) < 2.6) || (f > 34 && f < 40)) continue
    const p = new THREE.Vector3(...P.punto(g, P.raggio(f), P.quota(f))); if (grandi.some(q => q.distanceTo(p) < 5)) continue
    bandiere.push(bandiera(g, f, ['meta', 'meta', 'strisce', 'scacchi'][i % 4], 1.5 + caso() * 1.2, 2.8 + caso() * 1.2))
  }

  // aste e teli uguali si disegnano tutti insieme: qui restano solo le posizioni, che ogni bandiera si calcola da sola
  const mazzi = [], raduna = lista => { if (lista.length < 3) return; const m = new THREE.InstancedMesh(lista[0].geometry, lista[0].material, lista.length); m.frustumCulled = false; scene.add(m); for (const o of lista) o.visible = false; mazzi.push([m, lista]) }
  raduna(bandiere.map(b => b.children[0])); for (const stoffa of new Set(bandiere.map(b => b.children[1].material))) raduna(bandiere.map(b => b.children[1]).filter(d => d.material === stoffa))
  for (const b of bandiere) if (b.children.every(o => !o.visible)) scene.remove(b) // si muovono lo stesso, ma la scena non le attraversa piu'

  await respiro()
  // ---------- fumogeni, con gli sbuffi presi dalla nostra foto ----------
  const fuochi = [[-7, 83.5, 17, 1], [15.8, 96, 25, 1], [-19, 62, 5, 0.9], [3, 72, 10, 0.8], [25, 78, 13, 0.8], [13.2, 99.5, 27, 1.1]]
  const sbuffi = [], fumi = carica('sbuffi.webp')
  for (let i = 0; i < (leggero ? 30 : 60); i++) {
    const s = { p: new THREE.Vector3(), alfa: 0, giro: caso() * 6, u: (i % 2) * 0.5, v: (Math.floor(i / 2) % 2) * 0.5, c: [1, 1, 1], fuoco: 0 }
    const quota = fuochi[i % fuochi.length][2], sale = Math.min(13, 29.5 - quota)
    s.dati = { sale, cresce: Math.min(17, 2 * (32 - quota - sale) + 5), e: fuochi[i % fuochi.length], f: caso(), v: 0.045 + caso() * 0.03, dx: caso() - 0.5, dz: caso() - 0.5 }
    sbuffi.push(s)
  }

  // torce accese in mano alla gente
  const lampioni = new THREE.Points(fuori.userData.lumi, new THREE.PointsMaterial({ map: alone, color: '#ffc27a', size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fuori.add(lampioni)
  const fiamma = new THREE.CanvasTexture(alone.image), torce = []
  for (let i = 0; i < 26; i++) {
    const f = scegli(file), g = -36 + caso() * 72; if (!P.libero(g, f) || Math.hypot((g - postoNoi) * 1.5, (f - 61) * 0.7) < 7 || (f < 40 && Math.abs(g - 7) < 3)) continue
    torce.push({ p: V(P.punto(g, P.raggio(f) + 0.2, P.quota(f) + 2.3)), alfa: 1, giro: 0, u: 0, v: 0, c: new THREE.Color(i % 4 ? '#ff4a26' : '#ffb03a').toArray(), fuoco: 1, f: caso() * 9 })
  }
  // sbuffi e torce insieme, dal piu' lontano al piu' vicino, in un disegno solo. Le torce sommano luce, il fumo copre
  const aria = [...sbuffi, ...torce], ariaDati = new THREE.InstancedInterleavedBuffer(new Float32Array(aria.length * 12), 12)
  { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); for (const k of ['position', 'uv']) g.setAttribute(k, q.attributes[k]); ['aDove', 'aCome', 'aTinta'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ariaDati, 4, i * 4))); ariaDati.setUsage(THREE.DynamicDrawUsage)
    const mat = new THREE.MeshBasicMaterial({ map: fumi, transparent: true, depthWrite: false, premultipliedAlpha: true })
    mat.onBeforeCompile = sh => {
      sh.uniforms.uFiamma = { value: fiamma }
      sh.vertexShader = 'attribute vec4 aDove, aCome, aTinta; varying vec4 vCome, vTinta; varying vec2 vPianta;\n' + sh.vertexShader.replace('#include <project_vertex>', `vCome = aCome; vTinta = aTinta; vPianta = uv; vMapUv = uv*.5 + aCome.zw;
        vec4 mvPosition = viewMatrix*vec4(aDove.xyz, 1.); vec2 q = position.xy*aDove.w; float c = cos(aCome.y), s = sin(aCome.y); mvPosition.xy += vec2(c*q.x - s*q.y, s*q.x + c*q.y); gl_Position = projectionMatrix*mvPosition;`)
      sh.fragmentShader = 'uniform sampler2D uFiamma; varying vec4 vCome, vTinta; varying vec2 vPianta;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', 'vec4 fumo = texture2D(map, vMapUv), fiam = texture2D(uFiamma, vPianta); diffuseColor = vTinta.a > .5 ? vec4(vTinta.rgb, 1.)*fiam : fumo*vec4(1., 1., 1., vCome.x);')
        .replace('#include <fog_fragment>', 'vec3 senza = gl_FragColor.rgb;\n#include <fog_fragment>\nif (vTinta.a > .5) gl_FragColor.rgb = senza;')
        .replace('#include <premultiplied_alpha_fragment>', '#include <premultiplied_alpha_fragment>\nif (vTinta.a > .5) gl_FragColor.a = 0.;')
    }
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.position.set(2, 14, 84); m.updateMatrix(); m.matrixAutoUpdate = false; g.instanceCount = 0; scene.add(m); ariaDati.forma = g }
  const soffia = () => {
    camera.getWorldDirection(guarda); const { x, y, z } = camera.position, a = ariaDati.array; let n = 0
    for (const s of aria) { s.z = (s.p.x - x) * guarda.x + (s.p.y - y) * guarda.y + (s.p.z - z) * guarda.z; s.si = s.alfa > 0.01 && s.z > -s.k }
    aria.sort((a, b) => b.z - a.z)
    for (const s of aria) if (s.si) { const i = n++ * 12; a[i] = s.p.x; a[i + 1] = s.p.y; a[i + 2] = s.p.z; a[i + 3] = s.k; a[i + 4] = s.alfa; a[i + 5] = s.giro; a[i + 6] = s.u; a[i + 7] = s.v; a[i + 8] = s.c[0]; a[i + 9] = s.c[1]; a[i + 10] = s.c[2]; a[i + 11] = s.fuoco }
    ariaDati.forma.instanceCount = n; ariaDati.clearUpdateRanges(); ariaDati.addUpdateRange(0, n * 12); ariaDati.needsUpdate = true
  }

  // finale: si abbassano le luci e si accendono i telefoni in tutto lo stadio
  const lucine = [], quando = []
  for (const f of file) for (let k = 1; k < giro.length; k++) for (let j = 0; j < 3; j++) {
    const a = giro[k - 1], b = giro[k]; if (caso() > (leggero ? 0.22 : 0.34)) continue
    if (a.zona === 'nord' && f > 50 && Math.abs(a.g) < P.tabellone(f) + 2) continue
    if (a.zona === 'sud' && (!P.libero(a.g, f) || Math.hypot((a.g - P.NOI.scalaSopra) * 1.6, (f - 63) * 0.7) < 5)) continue
    const r = P.raggio(f) + 0.3, y = P.quota(f) + 1.7 + caso() * 0.35, pa = P.suAnello(a, r, y), pb = P.suAnello(b, r, y), u = caso()
    lucine.push(pa[0] + (pb[0] - pa[0]) * u, y, pa[2] + (pb[2] - pa[2]) * u); quando.push(caso())
  }
  const telefoni = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: tempo, uK: { value: 0 }, uH: { value: 800 } },
    vertexShader: 'uniform float uT, uK, uH; attribute float quando; varying float vL; void main(){ vec3 p = position; p.x += sin(uT*1.1 + quando*3.)*.12; vec4 m = modelViewMatrix*vec4(p, 1.); vL = smoothstep(quando*.75, quando*.75 + .25, uK) * (.72 + .28*sin(uT*2.3 + quando*80.)); gl_Position = projectionMatrix*m; gl_PointSize = clamp(uH*.26/-m.z, 1.5, 13.) * step(.01, vL); }',
    fragmentShader: 'varying float vL; void main(){ float d = length(gl_PointCoord - .5)*2.; float a = pow(max(0., 1. - d), 3.) + smoothstep(.34, .16, d); gl_FragColor = vec4(vec3(1., .96, .88)*a*vL, 1.); }',
  }))
  telefoni.geometry.setAttribute('position', new THREE.Float32BufferAttribute(lucine, 3)); telefoni.geometry.setAttribute('quando', new THREE.Float32BufferAttribute(quando, 1)); telefoni.frustumCulled = false; telefoni.visible = false; scene.add(telefoni)

  // la luce dello stadio in fondo alla scalinata: si spegne quando ci arrivi
  const luce = new THREE.Sprite(new THREE.SpriteMaterial({ map: fiamma, color: '#ffc890', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }))
  luce.position.set(...P.punto(N.g, 82.9, 15.7)); luce.scale.set(15, 8, 1); scene.add(luce)
  nostri.gruppo.traverse(m => m.userData.azione && toccabili.push(m))
  // un giro di prova invisibile, un punto solo: le forme arrivano tutte alla scheda video adesso e non a meta' della salita
  const scalda = () => {
    const come = [], v = renderer.getViewport(new THREE.Vector4()); scene.traverse(o => { come.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
    renderer.setViewport(0, 0, 1, 1); renderer.render(scene, camera); renderer.setViewport(v); for (const [o, a, b] of come) { o.visible = a; o.frustumCulled = b }
  }
  // l'ora e il tempo di Roma su luci, foschia, fari e colori
  let bruma = 0.0042
  const illumina = nuovo => {
    cielo.imposta(nuovo); const { giorno: g, tramonto: s, nuvole: n, pioggia: p, nebbia: b } = cielo.q, L = THREE.MathUtils.lerp
    scene.fog.color.copy(cielo.tinta('#3b1a22', '#a9bccb', '#a8705c', '#9aa1a5')); bruma = L(0.0042, 0.0026, g) + p * 0.0022 + b * 0.012; scene.fog.density = bruma
    diffusa.color.copy(cielo.tinta('#c4c0d2', '#d6e4f4', '#e2bdb0', '#d3d8dc')); diffusa.groundColor.copy(cielo.tinta('#5a3632', '#8a7a6c', '#6b4238', '#74716e')); diffusa.intensity = L(1.45, 2.5, g) - s * 0.25 + n * g * 0.15 - p * g * 0.35
    fari.color.copy(cielo.tinta('#fff1dc', '#fff6e6', '#ffc58e', '#eef1f4')); fari.intensity = L(2.7, 3.6, g) * (1 - n * g * 0.62)
    fanali.opacity = L(1, 0.12 + 0.5 * p + 0.25 * n, g); lampioni.visible = g < 0.6; luce.material.color.copy(cielo.tinta('#ffc890', '#e8f1ff', '#ffb27a', '#dfe4e8')).multiplyScalar(L(1, 1.5, g))
    const k = g * (1 - n * 0.35); for (const [m, c, forza] of alSole) m.color.copy(c).multiplyScalar(1 + forza * k)
    api.sporca()
  }
  const raggio = new THREE.Raycaster(), mirino = new THREE.Vector2(); let fovBase = 60, giriOmbra = 0, stringi = 1, ognitanto = leggero ? 5 : 3, pronto = false, scaldato = 0
  api = {
    renderer, scene, camera, bagliore, noi, nostri, coreo, partita, muraleP, fovBase: () => fovBase, sporco: true, avvisa: null, sporca() { api.sporco = true; api.avvisa?.() },
    taglia(w, h) { renderer.setSize(w, h, false); telefoni.material.uniforms.uH.value = renderer.domElement.height; camera.aspect = w / h; fovBase = camera.fov = w / h < 0.8 ? 72 : 60; camera.updateProjectionMatrix(); },
    zoom(k) { const f = fovBase * k; if (Math.abs(f - camera.fov) > 0.01) { camera.fov = f; camera.updateProjectionMatrix() } },
    // cosa c'e' sotto il dito o il puntatore (coordinate da -1 a 1)
    tocca(x, y, lontano = 9) { return api.trova(x, y, lontano)?.azione },
    trova(x, y, lontano = 9) { raggio.setFromCamera(mirino.set(x, y), camera); raggio.far = lontano; return raggio.intersectObjects(toccabili, false)[0]?.object.userData },
    // k = risoluzione; economia = ombre che si muovono di rado, niente alone e meno gente scolpita
    economia() { SOGLIE.forEach((d, i) => { SOGLIE[i] = d * 0.4 }); stringe = 0.45; ultima.w = 0; stringi = 0.65; ognitanto = 8; bagliore.attivo = false },
    qualita(k) { renderer.setPixelRatio(Math.min(devicePixelRatio, leggero ? 1.5 : 1.75) * k) },
    alza, gara(g) { gara = g; for (const f of riscrivi) f(); api.sporca() }, illumina, cielo, braccio: null,
    get pronto() { return pronto }, get caldo() { return scaldato === 2 }, dettaglio, ombre, raccogli,
    mostrato: () => visto(), // lo stadio e' sullo schermo: adesso puo' arrivare la gente
    // prima di mostrare lo stadio si preparano i programmi della scheda video, senza bloccare la pagina
    async prepara(avanza = () => {}) {
      camera.updateMatrixWorld(); scene.updateMatrixWorld()
      const vista = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), subito = [], dopo = [], viste = new Set()
      scene.traverse(o => { if (siDisegna(o)) (o.isSprite || !o.frustumCulled || vista.intersectsObject(o) ? subito : dopo).push(o) })
      const figure = lista => { for (const o of lista) for (const m of [o.material].flat()) for (const k of ['map', 'emissiveMap']) if (m?.[k]?.image && !viste.has(m[k])) { viste.add(m[k]); daCaricare.push(m[k]) } }
      // i programmi si lanciano tutti insieme e non si aspettano: aspettarli ritardava la comparsa di quasi un secondo
      await aPezzi(subito); figure(subito)
      while (daCaricare.length) { renderer.initTexture(daCaricare.shift()); await respiro() }
      pronto = true; api.sporca()
      primo.then(() => { figure(dopo); return aPezzi(dopo) }).then(() => { avanza(0.8); return Promise.allSettled([mFolla, mGruppo, mGiocatori, arrivate()]) }).then(() => { avanza(0.92); const tutti = []; scene.traverse(o => { if (siDisegna(o)) tutti.push(o) }); return aPezzi(tutti) }).catch(() => {}).then(() => { scaldato = 1 })
    },
    disegna(t, fumo, foga, buio = 0, abbaglio = 0) {
      if (!pronto) return
      if (daCaricare.length) renderer.initTexture(daCaricare.shift()); else if (scaldato === 1) { scaldato = 2; scalda() }
      if (alza.value !== suPrima) { suPrima = alza.value; ultima.w = 0 } // le pose cambiano mentre le sciarpe salgono
      for (const m of sciarpe) m.visible = alza.value > 0.02 && !coperto
      tempo.value = t; salto.value = foga; occhi.value.copy(camera.position); led.offset.x = Math.floor(t * 40) / 2048
      telefoni.visible = buio > 0.01; telefoni.material.uniforms.uK.value = buio; renderer.toneMappingExposure = (1.15 - (0.62 - 0.22 * cielo.q.giorno) * buio) * (1 + (abbaglio > 0 ? 1.5 : 0.4) * abbaglio); cielo.muovi(camera.position)
      const dl = camera.position.distanceTo(luce.position), dietro = Math.hypot(camera.position.x, camera.position.z - P.CENTRO) > 83
      luce.visible = dietro && camera.position.y < 17; for (const m of interni) m.visible = luce.visible; fuori.visible = camera.position.y < 17.5 && Math.hypot(camera.position.x, camera.position.z - P.CENTRO) > 81; luce.material.opacity = 0.85 * THREE.MathUtils.smoothstep(dl, 1.5, 9)
      nostri.gruppo.visible = !coperto && camera.position.distanceToSquared(nostri.gruppo.children[0].position) < 2500; if (nostri.gruppo.visible) { nostri.muovi(t); nostri.dettaglio(camera, stringi) }
      if (aspettano.length) saluta(t, api.colpo || 0)
      for (const s of copribili) s.visible = coreo.k < 0.6
      for (const b of bandiere) { const u = b.userData, q = t * u.v + u.f; b.rotation.set(Math.sin(q * 2) * 0.13, u.y + Math.sin(q - 0.7) * 0.5, Math.sin(q) * u.k); b.scale.setScalar(b === delTopo ? 1 - coreo.k * 0.45 : Math.max(0.001, 1 - coreo.k * 1.6)) } // con la coreografia su, le bandiere si abbassano
      for (const b of bandiere) b.updateMatrixWorld()
      for (const [m, lista] of mazzi) { lista.forEach((o, i) => o.matrixWorld.toArray(m.instanceMatrix.array, i * 16)); m.instanceMatrix.needsUpdate = true }
      for (const s of torce) s.k = (1 - coreo.k * 0.85) * 4.2 + Math.sin(t * 17 + s.f) * 0.5 + Math.sin(t * 29 + s.f * 3) * 0.4
      for (const s of sbuffi) {
        const u = s.dati, k = (u.f + t * u.v) % 1, [g, r, y, forza] = u.e, p = P.punto(g, r, y)
        s.p.set(p[0] + u.dx * (2 + k * 14), p[1] + 1 + k * u.sale, p[2] + u.dz * (2 + k * 8) - k * 5)
        s.k = 2 + k * u.cresce
        const d = s.p.distanceTo(camera.position)
        s.alfa = Math.sin(Math.PI * Math.pow(k, 0.6)) * 0.95 * fumo * (1 - coreo.k) * forza * THREE.MathUtils.smoothstep(d, 3, 11)
      }
      soffia()
      // le ombre si ridisegnano quando cambia la zona, quando arriva qualcosa di nuovo o, vicino al gruppo che si muove, ogni pochi fotogrammi
      const inTunnel = dietro && camera.position.y < 16.6 && Math.hypot(camera.position.x, camera.position.z - P.CENTRO) > 85; if (coperto !== inTunnel) { coperto = inTunnel; ultima.w = 0 }
      const spostate = !coperto && ombre(), rifai = spostate || api.sporco || (++giriOmbra % ognitanto === 0 && camera.position.distanceToSquared(nostri.sedia.position) < 260)
      if (rifai) { if (spostate || api.sporco) raccogli(); renderer.shadowMap.needsUpdate = true; api.sporco = false }
      nostri.ombre(rifai); for (const { p } of aspettano) p.ombra.visible = rifai; schiera?.reale?.mostraOmbre(rifai); for (const m of [sedili.ombra, ...(schiera?.buie || [])]) m.visible = rifai && m.userData.quanti > 0
      dettaglio(); renderer.render(scene, camera); if (bagliore.attivo) bagliore.passa(t, (1 - nostri.adesivi.buio) * (1 - 0.5 * cielo.q.giorno), Math.max(0, abbaglio))
    },
  }
  illumina({}); return api
}
