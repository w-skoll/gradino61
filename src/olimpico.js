import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as P from './pianta.js'
import { GRUPPI } from './gruppi.js'
import { creaNostri, seggiolino } from './nostri.js'
import { creaCoreografie } from './coreografie.js'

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
  constructor() { this.p = []; this.u = []; this.i = [] }
  add(a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const n = this.p.length / 3
    this.p.push(...a, ...b, ...c, ...d); this.u.push(...uv); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  geo() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2))
    g.setIndex(this.i); g.computeVertexNormals(); return g
  }
}

export function creaOlimpico(canvas, { leggero, testi }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, leggero ? 1.5 : 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#170b14')
  scene.fog = new THREE.FogExp2('#3b1a22', 0.0042)
  const camera = new THREE.PerspectiveCamera(60, 1, 0.12, 600)
  scene.add(new THREE.HemisphereLight('#c9bfd0', '#4a2028', 1.25))
  const fari = new THREE.DirectionalLight('#fff3df', 2.1); fari.position.set(30, 70, -60); scene.add(fari)
  const carica = (n, poi) => { const t = new THREE.TextureLoader().load(base + 'img/' + n, t => { poi?.(t); api.sporca() }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
  const tempo = { value: 0 }, salto = { value: 0.3 }, toccabili = []
  const nostri = creaNostri({ cartella: base + 'img/', carica, sporca: () => api.sporca(), tempo, leggero, testi }); scene.add(nostri.gruppo, nostri.parete, ...nostri.dipinte.map(d => d.mesh))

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
    const r = P.raggio(f), y = P.quota(f), sotto = f < 40
    const alz = sotto ? P.ALZATA_SOTTO : P.ALZATA_SOPRA, pas = sotto ? P.PASSO_SOTTO : P.PASSO_SOPRA
    const taglia = f > 40 && f < 44 // qui sotto passano le uscite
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
  const MURO = 16.5, ringhiere = [] // muretto basso in cemento, sopra il vetro
  for (let i = 1; i < tagli.length; i++) {
    const g = tagli[i - 1], h = tagli[i], m = (g + h) / 2; if (h - g < 0.001 || BLOCCHI.some(([a, b]) => m > a && m < b)) continue
    if (varco(m)) { // gradini che salgono dal ballatoio alla fila 41
      for (let i = 0; i < 5; i++) {
        const r = 82.3 + i * 0.14, y = 14.5 + i * 0.34
        arco(cemento, g, h, r, y, r, y + 0.34); arco(cemento, g, h, r, y + 0.34, r + 0.14, y + 0.34)
      }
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
  const uscite = new Quadri(), SOL = P.SOLETTA, porteY = SOL - 0.42
  for (const [g0, g1] of BLOCCHI) {
    const nostra = g0 < P.TUNNEL.g && g1 > P.TUNNEL.g // la nostra e' un'apertura sola, larga come le tre rampe
    const porte = nostra ? [[P.TUNNEL.g0, P.TUNNEL.g1]] : [[g0 + P.PORTE[0], g0 + P.PORTE[1]], [g1 - P.PORTE[1], g1 - P.PORTE[0]]]
    for (const [a, b] of nostra ? [[g0, porte[0][0]], [porte[0][1], g1]] : [[g0, porte[0][0]], [porte[0][1], porte[1][0]], [porte[1][1], g1]]) arco(cemento, a, b, 82.8, 14.5, 82.8, porteY)
    // soletta: la trave davanti sporge, sopra si sta affacciati
    arco(cemento, g0, g1, 82.7, porteY, 82.7, SOL); arco(cemento, g0, g1, 82.7, porteY, 82.8, porteY); arco(cemento, g0, g1, 82.7, SOL, 85.04, SOL)
    for (const g of [g0, g1]) cemento.add(P.punto(g, 82.7, 14.5), P.punto(g, 85.04, 14.5), P.punto(g, 85.04, SOL), P.punto(g, 82.7, SOL))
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
  scene.add(new THREE.Mesh(cemento.geo(), new THREE.MeshLambertMaterial({ map: grana, side: THREE.DoubleSide })))
  const targa = tela(256, 100, (x, w, h) => { x.fillStyle = '#17301f'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef6e6'; x.font = '62px "Russo One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('USCITA', w / 2, h / 2 + 4) })
  scene.add(new THREE.Mesh(uscite.geo(), new THREE.MeshBasicMaterial({ map: targa, side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(blocchi.geo(), new THREE.MeshLambertMaterial({ color: '#4d484a', side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(bui.geo(), new THREE.MeshBasicMaterial({ color: '#0c0709', side: THREE.DoubleSide })))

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

  // ---------- scalinata interna, dal piano terra alla luce ----------
  const N = P.TUNNEL, dentro = new Quadri(), scuro = [], ombra = r => 0.3 + 0.9 * Math.exp(-(r - 82.8) / 4)
  const pannello = (p, uv) => { dentro.add(...p.map(([g, r, y]) => P.punto(g, r, y)), uv); for (const [, r, , k = 1] of p) { const o = ombra(r) * k; scuro.push(o, o * 0.93, o * 0.86) } }
  const sopraTesta = r => Math.min(porteY + 0.12, P.pavimentoTunnel(r) + 3.9)
  // superficie da muro a muro, a spicchi per seguire la curva
  const traverso = (ra, ya, ka, rb, yb, kb, va, vb) => { for (let i = 0; i < 6; i++) { const g = N.g0 + ((N.g1 - N.g0) * i) / 6, h = N.g0 + ((N.g1 - N.g0) * (i + 1)) / 6; pannello([[g, ra, ya, ka], [h, ra, ya, ka], [h, rb, yb, kb], [g, rb, yb, kb]], [i / 2, va, (i + 1) / 2, va, (i + 1) / 2, vb, i / 2, vb]) } }
  const tacche = [82.8, 84.2, 85.2, 86.6, 88, 90, 92, 93.6, 94.8, 96.4, 98, N.fondo]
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
  traverso(94.8, P.pavimentoTunnel(99), 1, N.fondo, P.pavimentoTunnel(99), 1, 0.2, 1)
  const granaMuri = grana.clone(); granaMuri.wrapS = THREE.RepeatWrapping
  const gallerie = dentro.geo(); gallerie.setAttribute('color', new THREE.Float32BufferAttribute(scuro, 3))
  scene.add(new THREE.Mesh(gallerie, new THREE.MeshBasicMaterial({ map: granaMuri, vertexColors: true, side: THREE.DoubleSide })))
  // fascia dipinta, scritte sui muri, corrimano e neon
  const fascia = new Quadri(), coloriFascia = [], lungo = (g, r0, r1, su0, su1, colore, verso) => {
    for (let r = r0, e; r < r1 - 0.01; r = e) {
      e = Math.min(r + 0.6, r1, r < N.cima - 0.01 ? N.cima : r1); const h = r => 14.5 - Math.max(0, Math.min(r - N.cima, N.gradini * N.pedata)) * (N.alzata / N.pedata), q = g + verso * 0.012
      fascia.add(P.punto(q, r, h(r) + su0), P.punto(q, e, h(e) + su0), P.punto(q, e, h(e) + su1), P.punto(q, r, h(r) + su1))
      for (const x of [r, e, e, r]) { const c = new THREE.Color(colore).multiplyScalar(Math.min(1, ombra(x) * 1.5)); coloriFascia.push(c.r, c.g, c.b) }
    }
  }
  for (const [g, v] of [[N.g0, 1], [N.g1, -1]]) { lungo(g, 83, 98, 0.98, 1.16, '#fab906', v); lungo(g, 83, 98, 0.1, 0.98, '#95172e', v); lungo(g, 84.6, 97, 1.0, 1.05, '#e8e2dc', v * 6) }
  const gf = fascia.geo(); gf.setAttribute('color', new THREE.Float32BufferAttribute(coloriFascia, 3))
  scene.add(new THREE.Mesh(gf, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })))
  const neon = new Quadri(); for (const g of [5.45, N.g, 8.75]) for (const r of [87.6, 91, 94.4]) { const h = 1.3, y = r => sopraTesta(r) - 0.06; neon.add(P.punto(g - 0.05, r, y(r)), P.punto(g + 0.05, r, y(r)), P.punto(g + 0.05, r + h, y(r + h)), P.punto(g - 0.05, r + h, y(r + h))) }
  // tubolari di ferro: due file dividono le tre rampe, un corrimano per parete
  const tubi = [], tubo = (a, b, s = 0.027) => { const A = V(a), B = V(b), d = B.clone().sub(A); tubi.push(new THREE.CylinderGeometry(s, s, d.length(), 8, 6, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)) }
  const scende = r => 14.5 - Math.max(0, Math.min(r - N.cima, 9.6)) * (N.alzata / N.pedata), tratti = [83.1, N.cima, 94.8, 98.4]
  for (const [g, quote] of [[N.corsie[0], [0.98, 0.52]], [N.corsie[1], [0.98, 0.52]], [N.g0 + 0.07, [0.92]], [N.g1 - 0.07, [0.92]]]) {
    for (const h of quote) for (let i = 1; i < 4; i++) tubo(P.punto(g, tratti[i - 1], scende(tratti[i - 1]) + h), P.punto(g, tratti[i], scende(tratti[i]) + h))
    if (quote[1]) for (let r = 83.1; r < 98.5; r += 1.53) tubo(P.punto(g, r, scende(r) - 0.1), P.punto(g, r, scende(r) + 0.98))
  }
  { const g = mergeGeometries(tubi), p = g.attributes.position, n = g.attributes.normal, c = []; for (let i = 0; i < p.count; i++) { const o = Math.min(1.15, ombra(Math.hypot(p.getX(i), p.getZ(i) - P.CENTRO)) * 1.3) * (0.55 + 0.4 * Math.max(0, n.getY(i)) + 0.25 * Math.abs(n.getX(i))); c.push(o * 0.8, o * 0.83, o * 0.88) } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }))) }
  scene.add(new THREE.Mesh(neon.geo(), new THREE.MeshBasicMaterial({ color: '#ffe9c4', side: THREE.DoubleSide, toneMapped: false })))
  const scritta = (g, r, y, w, h, verso, testo, px) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, map: tela(1024, Math.round((1024 * h) / w), (x, W, H) => { x.fillStyle = '#e9ddd0'; x.font = `${px}px "Russo One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(testo, W / 2, H / 2) }) }))
    m.position.set(...P.punto(g + verso * 0.02, r, y)); m.rotation.y = -g / 57.296 - verso * Math.PI / 2; m.rotateZ(-verso * 0.515); scene.add(m)
  }
  scritta(N.g0, 92.4, 12.95, 4.2, 0.78, 1, 'CURVA SUD', 160); scritta(N.g1, 91.4, 13.5, 4.6, 0.84, -1, 'SETTORE 19', 150)
  // il nostro tondo dipinto sul muro: da qui si scaricano i loghi
  const murale = new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, color: '#d8cfc8', map: carica('mini/logo-tondo.webp') }))
  const muraleP = V(P.punto(N.g0 + 0.02, 87.7, 15.02)); murale.position.copy(muraleP); murale.rotation.y = -N.g0 / 57.296 - Math.PI / 2; murale.userData.azione = 'loghi'; scene.add(murale); toccabili.push(murale)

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
  scene.add(new THREE.Mesh(numeri.geo(), new THREE.MeshBasicMaterial({ map: scritte, transparent: true, side: THREE.DoubleSide })))
  scene.add(new THREE.Mesh(bordi.geo(), new THREE.MeshLambertMaterial({ color: '#d9a313', side: THREE.DoubleSide })))

  // ---------- campo e pista ----------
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
  const terra = new THREE.Mesh(new THREE.PlaneGeometry(200, 240), new THREE.MeshLambertMaterial({ map: prato }))
  terra.rotation.x = -Math.PI / 2; scene.add(terra)
  // il telo tondo che si stende a centrocampo prima della partita, dritto per chi guarda dalla Sud
  const teloCentro = new THREE.Mesh(new THREE.CircleGeometry(9.35, 72), new THREE.MeshLambertMaterial({ map: carica('centrocampo.webp') }))
  teloCentro.rotation.x = -Math.PI / 2; teloCentro.position.y = 0.05; scene.add(teloCentro)
  const porta = mergeGeometries([[-3.66, 1.22, 0.12, 2.44], [3.66, 1.22, 0.12, 2.44], [0, 2.44, 7.44, 0.12]].map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, 0.12).translate(x, y, 0)))
  for (const z of [52.5, -52.5]) { const m = new THREE.Mesh(porta, new THREE.MeshBasicMaterial({ color: '#f4f4ee' })); m.position.z = z; scene.add(m) }

  // ---------- copertura ----------
  const tetto = new Quadri(), traliccio = new Quadri()
  for (let k = 1; k < giro.length; k++) {
    const a = giro[k - 1], b = giro[k]
    tetto.add(P.suAnello(a, 110, 33.2), P.suAnello(b, 110, 33.2), P.suAnello(b, 65, 36.5), P.suAnello(a, 65, 36.5))
    traliccio.add(P.suAnello(a, 110, 31.4), P.suAnello(b, 110, 31.4), P.suAnello(b, 110, 37), P.suAnello(a, 110, 37))
  }
  const membrana = tela(64, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d8ccc4'); g.addColorStop(1, '#7a6b6c')
    x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(50,34,40,.75)'; x.fillRect(0, 0, 3, h); x.fillStyle = 'rgba(50,34,40,.3)'; x.fillRect(32, 0, 2, h)
    for (const y of [2, 90, 170]) x.fillRect(0, y, w, 3)
  })
  scene.add(new THREE.Mesh(tetto.geo(), new THREE.MeshBasicMaterial({ map: membrana, color: '#a3969a', side: THREE.DoubleSide })))
  const reticolo = tela(128, 128, (x, w, h) => { x.strokeStyle = '#d9d2cf'; x.lineWidth = 7; x.strokeRect(-4, 4, w + 8, h - 8); x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, 0); x.lineTo(w, h); x.stroke() })
  scene.add(new THREE.Mesh(traliccio.geo(), new THREE.MeshBasicMaterial({ map: reticolo, color: '#94888b', alphaTest: 0.4, side: THREE.DoubleSide })))
  const alone = tela(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(255,248,230,.85)'); g.addColorStop(0.45, 'rgba(255,225,180,.16)'); g.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w) })
  const luci = []
  giro.forEach((c, i) => { if (c.t !== undefined ? i % 2 === 0 : c.g !== undefined && Math.abs(c.g) > 34 && i % 3 === 0) luci.push(...P.suAnello(c, 65.5, 35.6)) })
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(luci, 3))
  scene.add(new THREE.Points(gl, new THREE.PointsMaterial({ map: alone, size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })))

  // ---------- tabelloni ----------
  const schermo = tela(1024, 320, (x, w, h) => {
    x.fillStyle = '#0d0508'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = '#fff6e6'; x.font = '74px Satisfy'; x.fillText('Se tu ci sarai...', w / 2, 78)
    x.fillStyle = '#fab906'; x.font = '150px "Russo One"'; x.fillText('IO CI SARÒ!', w / 2, 208)
    x.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 4) x.fillRect(0, y, w, 1)
  })
  for (const s of [1, -1]) {
    const g = new THREE.Group()
    const retro = new THREE.Mesh(new THREE.BoxGeometry(24.6, 8, 0.8), new THREE.MeshLambertMaterial({ color: '#77727a' })); retro.position.z = 0.45 * s
    const lato = new THREE.Mesh(new THREE.PlaneGeometry(24, 7.5), new THREE.MeshBasicMaterial({ map: schermo, toneMapped: false })); if (s > 0) lato.rotation.y = Math.PI
    g.add(retro, lato); g.position.set(0, 28.6, s * (P.CENTRO + 95)); scene.add(g)
  }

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
        outgoingLight *= mix(1., .1, ombra);
        outgoingLight += mix(vec3(.95,.24,.08), vec3(1.,.6,.2), clamp(normal.y,0.,1.)) * bordo * ombra * smoothstep(.8, 6., dc) * (.35 + .65*clamp(normal.y+.35,0.,1.));
        #include <opaque_fragment>`)
    }
    return m
  }
  const pezzo = (g, f) => { const n = g.index ? g.toNonIndexed() : g; f(n); return n }
  const cil = (a, b, h, s, f, k = 1) => pezzo(new THREE.CylinderGeometry(a, b, h, s, k), f)
  const lati = leggero ? 6 : 9
  // busto tornito, schiacciato come un giubbotto; gambe e braccia separate
  const busto = pezzo(new THREE.LatheGeometry([[0.01, 0.74], [0.17, 0.75], [0.185, 0.86], [0.17, 1.02], [0.2, 1.22], [0.215, 1.33], [0.17, 1.41], [0.075, 1.46], [0.06, 1.52]].map(p => new THREE.Vector2(...p)), lati), g => g.scale(1.08, 1, 0.68))
  const gamba = x => cil(0.085, 0.062, 0.78, 5, g => g.rotateZ(x * 0.05).translate(x * 0.095, 0.39, 0))
  const arto = (x0, y0, z0, x1, y1, z1, r0, r1) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 5, 1).toNonIndexed()
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  }
  const arti = {
    giu: x => [arto(x * 0.215, 1.34, 0, x * 0.29, 1.07, 0.02, 0.062, 0.052), arto(x * 0.29, 1.08, 0.02, x * 0.2, 0.9, 0.2, 0.052, 0.042)],
    su: x => [arto(x * 0.2, 1.33, 0, x * 0.36, 1.54, 0.08, 0.062, 0.052), arto(x * 0.36, 1.52, 0.08, x * 0.29, 1.82, 0.12, 0.052, 0.042)],
    pugno: x => [arto(x * 0.2, 1.33, 0, x * 0.3, 1.6, 0.05, 0.062, 0.052), arto(x * 0.3, 1.58, 0.05, x * 0.27, 1.92, 0.1, 0.052, 0.042)],
  }
  const pose = [[arti.giu, arti.giu, []], [arti.su, arti.su, [[0.285, 1.87, 0.12], [-0.285, 1.87, 0.12]]], [arti.pugno, arti.giu, [[0.265, 1.97, 0.1]]]]
  const corpi = pose.map(([d, s]) => mergeGeometries([busto, gamba(1), gamba(-1), ...d(1), ...s(-1)]))
  const sfera = (r, d, f) => pezzo(new THREE.IcosahedronGeometry(r, d), f)
  const teste = pose.map(([, , mani]) => mergeGeometries([sfera(0.1, leggero ? 1 : 2, g => g.scale(0.82, 1.16, 0.96).translate(0, 1.61, 0.012)), ...mani.map(m => sfera(0.052, 0, g => g.scale(0.8, 1.15, 0.8).translate(...m)))]))
  const chioma = pezzo(new THREE.SphereGeometry(0.119, lati + 1, 5, 0, 6.3, 0, 1.62), g => g.scale(0.9, 1.2, 1.08).rotateX(-0.42).translate(0, 1.625, -0.014))
  const sciarpa = mergeGeometries([pezzo(new THREE.TorusGeometry(0.1, 0.042, 6, lati + 2), g => g.rotateX(Math.PI / 2 + 0.15).translate(0, 1.47, 0.015)), pezzo(new THREE.BoxGeometry(0.095, 0.4, 0.03), g => g.rotateX(-0.06).translate(0.05, 1.25, 0.15))])
  const lontano = mergeGeometries([cil(0.21, 0.12, 1.3, 5, g => g.scale(1.1, 1, 0.65).translate(0, 0.68, 0)), cil(0.06, 0.21, 0.13, 5, g => g.scale(1.1, 1, 0.65).translate(0, 1.395, 0))])
  const testina = sfera(0.125, 0, g => g.scale(0.86, 1.15, 0.95).translate(0, 1.6, 0))

  const postoNoi = P.NOI.scalaSopra + (0.98 / P.raggio(61)) * 57.296
  const daScala = (g, f) => ((g - (f < 40 ? P.NOI.scalaSotto : P.NOI.scalaSopra)) * P.raggio(f)) / 57.296 // metri dalla nostra scala
  // posti lasciati al gruppo, e un po' d'aria dove la camera si abbassa sui gradini o sul seggiolino
  const riservato = (g, f) => { const m = daScala(g, f); return nostri.occupato(g, f) || (f === 60 && Math.abs(m - 0.98) < 0.62) || ([12, 27].some(q => f > q - 5 && f < q + 4) && Math.abs(m) < 2.4) || (f > 54 && f < 61 && Math.abs(m) < 3.1) || (f > 32 && f < 39 && Math.abs(g - 12.65) < 1.75) }
  const vicini = [], lontani = [], vuoti = [], limite = leggero ? [3.5, 15.5] : [-1, 18.5]
  const passo = leggero ? 0.54 : 0.5
  for (const f of file) {
    const r = P.raggio(f), dg = (g0) => (g0 / r) * 57.296
    for (let g = -P.ARCO + 1; g < P.ARCO - 1;) {
      const vicino = g > limite[0] && g < limite[1]
      const gg = g + dg((caso() - 0.5) * 0.12)
      if (P.libero(gg, f) && riservato(gg, f) && !nostri.occupato(gg, f) && !(f === 61 && Math.abs(daScala(gg, f) - 0.98) < 0.52)) vuoti.push([gg, f])
      if (P.libero(gg, f) && !riservato(gg, f) && caso() > 0.05 && !(Math.abs(gg - postoNoi) * r / 57.3 < 0.52 && f === 61)) (vicino ? vicini : lontani).push([gg, f])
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
  const gente = vicini.map(persona)
  // chi sale con noi nella scalinata interna, in controluce
  const salgono = [[5.2, 86.2], [8.9, 87.2], [7.75, 85.7], [5.75, 89.4], [8.4, 90.6], [6.6, 87.4]].map(([g, r]) => ({ p: P.punto(g, r, P.pavimentoTunnel(Math.floor((r - N.cima) / N.pedata + 1) * N.pedata + N.cima - 0.001)), a: Math.PI - g / 57.296, s: 0.96 + caso() * 0.08, l: 1.05, b: 'dentro' }))
  // niente braccia alzate subito davanti ai nostri occhi
  const davanti = ([g, f]) => (f > 55 && f < 62 && Math.abs(g - postoNoi) * 1.55 < 2.4) || (f > 28 && f < 39 && Math.abs(g - N.g) < 4)
  const inPosa = [0, 1, 2].map(k => gente.filter((_, i) => (davanti(vicini[i]) ? 0 : [0, 1, 0, 2, 0][i % 5]) === k))
  inPosa.forEach((g, k) => { metti(corpi[k], g, GIACCHE); metti(teste[k], g, PELLE) })
  salgono.forEach((e, i) => { const k = i % 3 === 1 ? 2 : 0; metti(corpi[k], [e], ['#15161c', '#7b1a2a', '#24262e']); metti(teste[k], [e], PELLE) }); metti(chioma, salgono, CAPELLI); metti(sciarpa, salgono, ['#95172e', '#d99a08'])
  metti(chioma, gente, CAPELLI)
  metti(sciarpa, gente.filter(() => caso() < 0.55), ['#7b1a2a', '#95172e', '#fab906', '#d99a08', '#fff6e6'])
  const laggiu = lontani.map(persona)
  metti(lontano, laggiu, GIACCHE); metti(testina, laggiu, [...PELLE, ...CAPELLI])
  // seggiolini azzurri nella zona che attraversiamo
  const posti = [...vicini, ...vuoti, ...nostri.elenco.filter(([x]) => Math.abs(x) > 0.7).map(([x, f]) => [P.NOI.scalaSopra + (x / P.raggio(f)) * 57.296, f])], accanto = ([g, f]) => Math.abs(daScala(g, f)) < 3.6
  const plastica = new THREE.MeshPhongMaterial({ color: '#2f6fb8', specular: '#2c3d52', shininess: 22, side: THREE.DoubleSide })
  for (const [elenco, forma] of [[posti.filter(accanto), seggiolino(leggero ? 6 : 8, leggero ? 10 : 14)], [posti.filter(p => !accanto(p)), seggiolino(2, 5, false)]]) {
    const sedie = new THREE.InstancedMesh(forma, plastica, elenco.length)
    elenco.forEach(([g, f], i) => { tmp.position.set(...P.punto(g, P.raggio(f) + 0.5, P.quota(f))); tmp.rotation.set(0, Math.PI - g / 57.296, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); sedie.setMatrixAt(i, tmp.matrix) })
    sedie.frustumCulled = false; scene.add(sedie)
  }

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
  scene.add(new THREE.Mesh(sagome.geo(), new THREE.MeshBasicMaterial({ map: folla, color: '#b9aeb2', alphaTest: 0.5, side: THREE.DoubleSide })))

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

  // ---------- bandiere ----------
  const vento = m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = tempo
      sh.vertexShader = 'uniform float uT; varying float vPiega;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float k = uv.x, o = uT*5.2 + modelMatrix[3].x*1.7, giu = 1. - uv.y;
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
    topo: dipinta(640, 400, null, (x, w, h) => { // la bandiera del derby del 6 aprile 2024
      x.fillStyle = '#eef1f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#6fb6e6'; x.fillRect(w * 0.52, 0, w, h); x.fillStyle = '#15171a'; x.strokeStyle = '#15171a'; x.lineCap = 'round'
      x.beginPath(); x.moveTo(500, 196); x.bezierCurveTo(470, 90, 300, 76, 236, 140); x.bezierCurveTo(200, 146, 150, 180, 116, 222); x.bezierCurveTo(150, 246, 200, 244, 240, 236); x.bezierCurveTo(300, 282, 450, 284, 500, 196); x.fill()
      for (const [a, b] of [[226, 128], [258, 112]]) { x.beginPath(); x.ellipse(a, b, 27, 33, -0.4, 0, 7); x.fill() }
      x.lineWidth = 13; x.beginPath(); x.moveTo(488, 214); x.bezierCurveTo(560, 270, 590, 170, 540, 110); x.bezierCurveTo(520, 80, 560, 50, 610, 66); x.stroke()
      x.lineWidth = 15; for (const [a, b, c, d] of [[262, 240, 240, 296], [300, 256, 296, 306], [416, 262, 436, 306], [450, 246, 484, 292]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.lineTo(c - 22, d + 6); x.stroke() }
      x.lineWidth = 3; for (const k of [-14, 0, 14]) { x.beginPath(); x.moveTo(134, 218); x.lineTo(76, 212 + k * 1.6); x.stroke() }
      x.fillStyle = '#eef1f2'; x.beginPath(); x.arc(186, 190, 7, 0, 7); x.fill(); x.fillStyle = '#8c1428'; x.fillRect(18, 318, 270, 64); x.fillStyle = '#f7a81b'; x.font = '44px "Russo One"'; x.textAlign = 'center'; x.fillText('ANTI LAZIO', 153, 366) }),
  })
  for (const [tipo, g, f, w, prop] of [['lupetto', 3.4, 19, 3, 1.5], ['asrGiallo', 12.6, 15, 2.6, 1.05], ['spqr', -4.4, 26, 2.9, 1.5], ['ago', 16.4, 29, 2.9, 1.5], ['asrRosso', -15.5, 17, 2.7, 1.05], ['lupetto', 20, 49, 3.1, 1.5], ['asrGiallo', -13, 50, 2.7, 1.05], ['spqr', 26.5, 60, 3, 1.5], ['ago', -27, 47, 3, 1.5], ['asrRosso', 14.6, 53, 2.6, 1.05]]) bandiere.push(bandiera(g, f, tipo, w, w + 2.1, prop, 0.42))
  // Mancini sulla pista, sotto la Sud, con la bandiera del topo
  const mancini = nostri.omino({ pelle: '#d3a27f', capelli: '#2a1c14', barba: true, canta: true, maglia: '#a5182e', corti: '#eeeae6', calze: '#17171b', scarpe: '#d7e02a', mani: [new THREE.Vector3(0.05, 1.36, 0.33), new THREE.Vector3(-0.03, 1.08, 0.31)] })
  mancini.position.set(-14, 0, 83.5); scene.add(mancini)
  { const nome = tela(300, 340, (x, w) => { x.fillStyle = '#f7ead0'; x.textAlign = 'center'; x.font = '46px "Russo One"'; x.fillText('MANCINI', w / 2, 60, 280); x.font = '230px "Russo One"'; x.fillText('23', w / 2, 266) }), m = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.196, 0.42, 14, 1, true, Math.PI - 0.95, 1.9).scale(1.12, 1, 0.76), new THREE.MeshLambertMaterial({ map: nome, transparent: true, emissive: '#ffffff', emissiveMap: nome, emissiveIntensity: 0.2 })); m.position.y = 1.19; mancini.add(m) }
  const delTopo = bandiera(0, 1, 'topo', 3.5, 4.5, 1.6, 0.36); delTopo.position.copy(mancini.position).add(new THREE.Vector3(0, 1.22, 0.33)); delTopo.userData.y = 0.15; bandiere.push(delTopo)
  const coreo = creaCoreografie({ scene, cartella: base + 'img/', tempo, leggero })
  const grandi = bandiere.map(b => b.position.clone())
  for (let i = 0; i < (leggero ? 24 : 44); i++) {
    const f = scegli(file), g = -40 + caso() * 80; if (!P.libero(g, f) || (Math.abs(g - (f < 40 ? 7 : 10.75)) < 2.6) || (f > 34 && f < 40)) continue
    const p = new THREE.Vector3(...P.punto(g, P.raggio(f), P.quota(f))); if (grandi.some(q => q.distanceTo(p) < 5)) continue
    bandiere.push(bandiera(g, f, ['meta', 'meta', 'strisce', 'scacchi'][i % 4], 1.5 + caso() * 1.2, 2.8 + caso() * 1.2))
  }

  // ---------- fumogeni, con gli sbuffi presi dalla nostra foto ----------
  const fuochi = [[-7, 83.5, 17, 1], [15.8, 96, 25, 1], [-19, 62, 5, 0.9], [3, 72, 10, 0.8], [25, 78, 13, 0.8], [13.2, 99.5, 27, 1.1]]
  const sbuffi = [], fumi = carica('sbuffi.webp', () => { for (const s of sbuffi) s.material.map.needsUpdate = true })
  for (let i = 0; i < (leggero ? 30 : 60); i++) {
    const t = fumi.clone(); t.repeat.set(0.5, 0.5); t.offset.set((i % 2) * 0.5, (Math.floor(i / 2) % 2) * 0.5)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, rotation: caso() * 6 }))
    const quota = fuochi[i % fuochi.length][2], sale = Math.min(13, 29.5 - quota)
    s.userData = { sale, cresce: Math.min(17, 2 * (32 - quota - sale) + 5), e: fuochi[i % fuochi.length], f: caso(), v: 0.045 + caso() * 0.03, dx: caso() - 0.5, dz: caso() - 0.5 }
    scene.add(s); sbuffi.push(s)
  }

  // torce accese in mano alla gente
  const fiamma = new THREE.CanvasTexture(alone.image), torce = []
  for (let i = 0; i < 26; i++) {
    const f = scegli(file), g = -36 + caso() * 72; if (!P.libero(g, f) || Math.hypot((g - postoNoi) * 1.5, (f - 61) * 0.7) < 7 || (f < 40 && Math.abs(g - 7) < 3)) continue
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fiamma, color: i % 4 ? '#ff4a26' : '#ffb03a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
    s.position.set(...P.punto(g, P.raggio(f) + 0.2, P.quota(f) + 2.3)); s.userData.f = caso() * 9; scene.add(s); torce.push(s)
  }

  // la luce dello stadio in fondo alla scalinata: si spegne quando ci arrivi
  const luce = new THREE.Sprite(new THREE.SpriteMaterial({ map: fiamma, color: '#ffc890', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }))
  luce.position.set(...P.punto(N.g, 82.9, 15.9)); luce.scale.set(15, 8, 1); scene.add(luce)
  for (const g of [nostri.gruppo, nostri.parete]) g.traverse(m => m.userData.azione && toccabili.push(m))
  const raggio = new THREE.Raycaster(), mirino = new THREE.Vector2(); let fovBase = 60
  const api = {
    renderer, scene, camera, noi, nostri, coreo, muraleP, fovBase: () => fovBase, sporco: true, avvisa: null, sporca() { api.sporco = true; api.avvisa?.() },
    taglia(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; fovBase = camera.fov = w / h < 0.8 ? 72 : 60; camera.updateProjectionMatrix(); nostri.inquadra(w / h, fovBase) },
    zoom(k) { const f = fovBase * k; if (Math.abs(f - camera.fov) > 0.01) { camera.fov = f; camera.updateProjectionMatrix() } },
    // cosa c'e' sotto il dito o il puntatore (coordinate da -1 a 1)
    tocca(x, y, lontano = 9) { raggio.setFromCamera(mirino.set(x, y), camera); raggio.far = lontano; return raggio.intersectObjects(toccabili, false)[0]?.object.userData.azione },
    qualita(k) { renderer.setPixelRatio(Math.min(devicePixelRatio, leggero ? 1.5 : 1.75) * k) },
    disegna(t, fumo, foga) {
      tempo.value = t; salto.value = foga
      const dl = camera.position.distanceTo(luce.position), dietro = Math.hypot(camera.position.x, camera.position.z - P.CENTRO) > 83
      luce.visible = dietro && camera.position.y < 17; luce.material.opacity = 0.85 * THREE.MathUtils.smoothstep(dl, 1.5, 9)
      nostri.gruppo.visible = camera.position.distanceToSquared(nostri.gruppo.children[0].position) < 2500; if (nostri.gruppo.visible) nostri.muovi(t)
      for (const s of copribili) s.visible = coreo.k < 0.6
      for (const b of bandiere) { const u = b.userData, q = t * u.v + u.f; b.rotation.set(Math.sin(q * 2) * 0.13, u.y + Math.sin(q - 0.7) * 0.5, Math.sin(q) * u.k); if (b !== delTopo) b.scale.setScalar(Math.max(0.001, 1 - coreo.k * 1.6)) } // con la coreografia su, le bandiere si abbassano
      for (const s of torce) s.scale.setScalar(4.2 + Math.sin(t * 17 + s.userData.f) * 0.5 + Math.sin(t * 29 + s.userData.f * 3) * 0.4)
      for (const s of sbuffi) {
        const u = s.userData, k = (u.f + t * u.v) % 1, [g, r, y, forza] = u.e, p = P.punto(g, r, y)
        s.position.set(p[0] + u.dx * (2 + k * 14), p[1] + 1 + k * u.sale, p[2] + u.dz * (2 + k * 8) - k * 5)
        s.scale.setScalar(2 + k * u.cresce)
        const d = s.position.distanceTo(camera.position)
        s.material.opacity = Math.sin(Math.PI * Math.pow(k, 0.6)) * 0.95 * fumo * (1 - 0.8 * coreo.k) * forza * THREE.MathUtils.smoothstep(d, 3, 11)
      }
      renderer.render(scene, camera)
    },
  }
  return api
}
