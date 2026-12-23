// Le cose nostre: il gruppo al 61 con cappellini, sciarpe e magliette, il seggiolino con gli adesivi, le scritte sui gradini.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as P from './pianta.js'
import { ADESIVI } from './scaricabili.js'

const v3 = (x, y, z) => new THREE.Vector3(x, y, z)
const { lerp, clamp } = THREE.MathUtils
const NERO = '#17181c', JEANS = ['#27324a', '#1c1f28', '#38445c', '#20242e'], PELLE = ['#d6a583', '#c99477', '#b98062', '#dbb091'], CAPELLI = ['#1b1310', '#2c1d15', '#3f2b1e', '#5c5652']

// ---------- seggiolino in plastica: una scocca sola, schienale curvo e seduta scavata ----------
const profilo = new THREE.CatmullRomCurve3([[0.8, -0.215], [0.7, -0.2], [0.57, -0.172], [0.47, -0.135], [0.425, -0.07], [0.418, 0.03], [0.432, 0.13], [0.43, 0.185], [0.395, 0.212]].map(([y, z]) => v3(0, y, z)))
export const LUNGO = profilo.getLength()
export function scocca(s, w, fuori = 0) { // s lungo il profilo (0 in cima allo schienale), w da -1 a 1 in larghezza
  const p = profilo.getPointAt(clamp(s, 0, 1)), t = profilo.getTangentAt(clamp(s, 0, 1)), n = v3(0, t.z, -t.y)
  if (n.z < 0 && n.y < 0) n.negate()
  const bordo = Math.min(s, 1 - s) / 0.11, stretto = bordo < 1 ? 1 - 0.3 * (1 - Math.sqrt(1 - (1 - bordo) ** 2)) : 1
  return v3(w * 0.225 * stretto, p.y, p.z).addScaledVector(n, 0.045 * w ** 4 + 0.012 * w * w + fuori)
}
function foglio(nu, nv, f, uv) { // superficie da una funzione (u, v) -> punto
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv
  for (let i = 0; i < p.count; i++) { const a = q.getX(i), b = q.getY(i), k = f(a, b); p.setXYZ(i, k.x, k.y, k.z); if (uv) q.setXY(i, ...uv(a, b)) }
  g.computeVertexNormals(); return g
}
export function seggiolino(nu, nv, staffa = true) {
  const g = [foglio(nu, nv, (a, b) => scocca(1 - b, a * 2 - 1)).toNonIndexed()]
  if (staffa) g.push(new THREE.BoxGeometry(0.05, 0.05, 0.3).translate(0, 0.37, -0.12).toNonIndexed(), new THREE.BoxGeometry(0.34, 0.03, 0.04).translate(0, 0.4, 0.04).toNonIndexed(), new THREE.BoxGeometry(0.09, 0.22, 0.04).translate(0, 0.31, -0.25).toNonIndexed())
  return mergeGeometries(g)
}

// ---------- persone ----------
const BUSTO = [[0.8, 0.178], [0.86, 0.182], [1, 0.174], [1.16, 0.19], [1.3, 0.205], [1.39, 0.17], [1.45, 0.085], [1.52, 0.056]]
const largoBusto = y => { for (let i = 1; i < BUSTO.length; i++) if (y <= BUSTO[i][0]) return lerp(BUSTO[i - 1][1], BUSTO[i][1], clamp((y - BUSTO[i - 1][0]) / (BUSTO[i][0] - BUSTO[i - 1][0]), 0, 1)); return 0.056 }
const sulBusto = (a, y, fuori = 0.006) => { const r = largoBusto(y) + fuori; return v3(Math.sin(a) * r * 1.12, y, Math.cos(a) * r * 0.74) }
const tinta = (g, c) => { const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), m = n.attributes.position.count, a = new Float32Array(m * 3); for (let i = 0; i < m; i++) a.set([k.r, k.g, k.b], i * 3); n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n }
const palla = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new THREE.SphereGeometry(r, d, Math.ceil(d * 0.7)).scale(sx, sy, sz).translate(x, y, z)
const osso = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2) }
function nastro(punti, larghi, u0 = 0, u1 = 1) { // striscia di stoffa lungo una linea
  const n = punti.length - 1
  return foglio(n * 3, 1, (a, b) => { const t = a * n, i = Math.min(n - 1, Math.floor(t)), k = t - i; return punti[i].clone().lerp(punti[i + 1], k).addScaledVector(larghi[i].clone().lerp(larghi[i + 1], k), b - 0.5) }, (a, b) => [lerp(u0, u1, a), b])
}

export function creaNostri({ cartella, carica, sporca, tempo, leggero, testi }) {
  const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.ridipingi = () => { x.clearRect(0, 0, w, h); f(x, w, h); t.needsUpdate = true; sporca() }; return t }
  const immagine = (n, poi) => { const i = new Image(); i.onload = () => poi(i); i.src = cartella + n; return i }

  // sciarpa con le frange
  const lana = n => { let im; const t = tela(1536, 200, (x, w, h) => { x.fillStyle = '#7b2e35'; x.fillRect(80, 0, w - 160, h); if (im) x.drawImage(im, 80, 0, w - 160, h); x.strokeStyle = '#e79f12'; x.lineWidth = 5; for (let i = 0; i < 26; i++) for (const s of [0, 1]) { x.beginPath(); x.moveTo(s ? w - 82 : 82, i * 8 + 3); x.lineTo(s ? w - 4 - (i % 3) * 7 : 4 + (i % 3) * 7, i * 8 + 3 + ((i % 5) - 2) * 2); x.stroke() } }); immagine(n, i => { im = i; t.ridipingi() }); return t }
  const onda = m => { m.onBeforeCompile = sh => { sh.uniforms.uT = tempo; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(uv.x*15. + uT*4.)*.014;') }; return m }
  const stoffaA = lana('sciarpa-a.webp'), stoffaB = lana('sciarpa-b.webp')
  const lato = (map, side, f = x => x) => f(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }))
  const mat = {
    corpo: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), nulla: new THREE.MeshBasicMaterial({ visible: false }),
    A: lato(stoffaA, THREE.DoubleSide), B: lato(stoffaB, THREE.DoubleSide), Aa: lato(stoffaA, THREE.FrontSide, onda), Ba: lato(stoffaB, THREE.FrontSide, onda),
  }
  // ricami: logo.svg com'e' sul petto; sul cappellino una barra sola, mezza gialla e mezza bordeaux
  let logo
  const petto = tela(396, 160, (x, w, h) => logo && x.drawImage(logo, 0, 0, w, h))
  const ricamo = tela(792, 320, (x, w, h) => {
    if (!logo) return
    x.drawImage(logo, 0, 0, w, h); const d = x.getImageData(0, 0, w, h)
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 2] < 175) d.data[i + 3] = 0
    x.putImageData(d, 0, 0); x.fillStyle = '#f2ab0c'; x.fillRect(4, 216, 222, 42); x.fillStyle = '#a02646'; x.fillRect(226, 216, 222, 42)
  })
  logo = immagine('logo.svg', () => { petto.ridipingi(); ricamo.ridipingi() })
  const schiena = tela(512, 600, (x, w) => {
    x.textAlign = 'center'; x.fillStyle = '#cfc6b4'; x.strokeStyle = '#d99a08'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, 46, 36, 0, 7); x.stroke(); x.font = '34px "Russo One"'; x.fillText('61', w / 2, 58); x.font = '56px Satisfy'
    ;['Nella buona sorte e', 'nelle avversità', 'Nelle gioie e nelle', 'difficoltà', 'Se tu ci sarai...'].forEach((t, i) => x.fillText(t, w / 2, 148 + i * 66)); x.font = '78px "Russo One"'; x.fillText('IO CI SARÒ!', w / 2, 520)
  })
  const stampa = (map, poly = -2) => new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: poly, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 })
  const mPetto = stampa(petto), mSchiena = stampa(schiena), mRicamo = stampa(ricamo)
  const pezza = (a0, a1, y0, y1) => foglio(8, 4, (a, b) => sulBusto(lerp(a0, a1, a), lerp(y0, y1, b), 0.009))
  const gPetto = pezza(0.2, 0.95, 1.24, 1.3), gSchiena = pezza(Math.PI - 0.95, Math.PI + 0.95, 0.94, 1.36)

  function omino(o) {
    const G = new THREE.Group(), pelle = o.pelle, parti = [], metti = (g, c) => parti.push(tinta(g, c)), maglia = o.maglia || NERO
    for (const s of [1, -1]) { // gambe e scarpe
      const anca = v3(s * 0.09, 0.84, 0), ginocchio = v3(s * 0.12, 0.45, 0.02), piede = v3(s * 0.13, 0.07, -0.01)
      const corti = o.corti, sotto = o.calze || o.jeans
      metti(osso(anca, ginocchio, 0.1, corti ? 0.098 : 0.07), corti || o.jeans)
      if (corti) metti(palla(0.06, ginocchio.x, 0.45, 0.02), pelle)
      metti(osso(ginocchio, piede, corti ? 0.058 : 0.07, corti ? 0.043 : 0.058), sotto); if (o.calze) for (const y of [0.36, 0.33]) metti(new THREE.CylinderGeometry(0.0575, 0.0565, 0.014, 9).translate(s * 0.121, y, 0.013), '#f2b21b')
      metti(palla(0.06, s * 0.135, 0.045, 0.05, 0.85, 0.75, 2, 10), o.scarpe || '#e8e4dc')
    }
    metti(palla(0.15, 0, 0.85, 0, 1.18, 0.6, 0.86), o.corti || o.jeans)
    metti(new THREE.LatheGeometry(BUSTO.map(([y, r]) => new THREE.Vector2(r, y)), 18).scale(1.12, 1, 0.74), maglia)
    metti(osso(v3(0, 1.42, 0), v3(0, 1.57, 0.012), 0.056, 0.052), pelle)
    // braccia: spalla e mano date, il gomito si ricava
    const mani = o.mani || [v3(0.27, 0.86, 0.1), v3(-0.27, 0.86, 0.1)]
    mani.forEach((m, i) => {
      const s = i ? -1 : 1, sp = v3(s * 0.2, 1.36, 0), d = m.clone().sub(sp), l = d.length(), k = Math.sqrt(Math.max(0.0001, 0.29 ** 2 - (l / 2) ** 2))
      const piega = v3(s * 0.9, m.y > 1.4 ? -0.15 : 0, -0.55).projectOnPlane(d.clone().normalize()).normalize(), go = sp.clone().addScaledVector(d, 0.5).addScaledVector(piega, k), meta = sp.clone().lerp(go, 0.68)
      metti(palla(0.077, sp.x, sp.y, 0), maglia); metti(osso(sp, meta, 0.074, 0.074), maglia); metti(osso(meta, go, 0.05, 0.045), pelle); metti(palla(0.046, go.x, go.y, go.z, 1, 1, 1, 8), pelle); metti(osso(go, m, 0.044, 0.032), pelle); metti(palla(0.043, m.x, m.y, m.z, 0.9, 1.15, 0.9, 9), pelle)
    })
    // testa
    metti(palla(0.105, 0, 1.64, 0.008, 0.87, 1.13, 1, 18), pelle); metti(palla(0.074, 0, 1.573, 0.032, 0.95, 0.85, 1), pelle); metti(palla(0.02, 0, 1.623, 0.116, 0.75, 1.25, 1, 8), pelle)
    for (const s of [1, -1]) { metti(palla(0.026, s * 0.092, 1.628, 0.005, 0.45, 1.1, 0.8, 8), pelle); metti(palla(0.0145, s * 0.035, 1.645, 0.0935, 1.15, 0.8, 0.6, 8), '#f1ece4'); metti(palla(0.0085, s * 0.035, 1.645, 0.1015, 1, 1, 0.6, 6), '#1a1210'); metti(new THREE.BoxGeometry(0.036, 0.008, 0.012).rotateZ(s * -0.12).translate(s * 0.037, 1.667, 0.1), o.capelli) }
    if (o.barba) metti(palla(0.079, 0, 1.562, 0.03, 0.98, 0.78, 1), o.capelli)
    metti(palla(0.02, 0, 1.572, o.barba ? 0.1 : 0.094, 1.2, o.canta ? 1 : 0.35, 0.7, 8), '#5a1a1c')
    if (o.cappello) {
      const g = v => (o.cappello < 0 ? v.rotateY(Math.PI) : v).rotateX(o.cappello < 0 ? 0.1 : -0.06), su = 1.668
      const alza = geo => g(geo).translate(0, su, 0.002)
      metti(alza(new THREE.SphereGeometry(0.121, 20, 8, 0, 6.3, 0, 1.571).scale(0.92, 1, 1.07)), '#1c1d22'); metti(alza(palla(0.011, 0, 0.12, 0, 1, 0.6, 1, 6)), '#26272d')
      metti(alza(foglio(14, 5, (a, t) => { const k = lerp(-1.15, 1.15, a); return v3(Math.sin(k) * (0.111 + t * 0.012), 0.004 - t * t * 0.02 - Math.sin(k) ** 2 * 0.022 * t, Math.cos(k) * (0.128 + t * 0.012) + t * 0.088 * Math.cos(k * 1.2) ** 0.7) })), '#1a1b20')
      G.add(new THREE.Mesh(alza(foglio(12, 6, (a, b) => { const k = lerp(-0.66, 0.66, a), q = lerp(0.12, 0.62, b); return v3(Math.sin(k) * Math.cos(q) * 0.1135, Math.sin(q) * 0.1235, Math.cos(k) * Math.cos(q) * 0.1318) })), mRicamo))
      if (o.cappello < 0) metti(new THREE.SphereGeometry(0.108, 14, 6, 0, 6.3, 0, 1.7).scale(0.9, 1.1, 1).rotateX(-0.35).translate(0, 1.632, -0.006), o.capelli)
    } else metti(new THREE.SphereGeometry(0.113, 18, 8, 0, 6.3, 0, 1.62).scale(0.9, 1.16, 1.05).rotateX(-0.42).translate(0, 1.65, -0.008), o.capelli)
    const tocca = (geo, azione) => { const m = new THREE.Mesh(geo, mat.nulla); m.userData.azione = azione; G.add(m) }
    if (!o.maglia) { G.add(new THREE.Mesh(gPetto, mPetto), new THREE.Mesh(gSchiena, mSchiena)); tocca(new THREE.BoxGeometry(0.42, 0.56, 0.28).translate(0, 1.12, 0), 'maglietta') }
    if (o.cappello) tocca(new THREE.SphereGeometry(0.17).translate(0, 1.72, 0), 'cappellino')
    // sciarpa: tesa sopra la testa, al collo oppure annodata in vita
    const S = o.sciarpa
    if (S === 'su') {
      const [a, b] = mani, meno = b.clone(), piu = a.clone(), dir = piu.clone().sub(meno).normalize(), da = meno.clone().addScaledVector(dir, -0.2), aa = piu.clone().addScaledVector(dir, 0.2)
      const f = (t, h) => da.clone().lerp(aa, t).add(v3(0, (h - 0.5) * 0.215 - Math.sin(clamp((t - 0.14) / 0.72, 0, 1) * Math.PI) * 0.035 - Math.max(0, Math.abs(t - 0.5) - 0.37) ** 1.5 * 1.1, 0.045))
      const diritto = o.verso > 0 ? mat.Aa : mat.Ba, rovescio = o.verso > 0 ? mat.Ba : mat.Aa
      G.add(new THREE.Mesh(foglio(28, 2, f), diritto), new THREE.Mesh(foglio(28, 2, (t, h) => f(1 - t, h)), rovescio)); tocca(new THREE.BoxGeometry(1.4, 0.32, 0.12).translate(0, mani[0].y, 0.1), 'sciarpa')
    } else if (S === 'collo') {
      const p = [], l = [], orizz = v3(0.125, 0, 0), davanti = (x, y) => v3(x, y, Math.sqrt(Math.max(0, 1 - (x / (largoBusto(y) * 1.12)) ** 2)) * largoBusto(y) * 0.74 + 0.022)
      for (const y of [0.98, 1.08, 1.2, 1.32]) { p.push(davanti(0.085, y)); l.push(orizz.clone()) }
      for (let i = 0; i <= 8; i++) { const a = lerp(0.75, Math.PI * 2 - 0.75, i / 8); p.push(v3(Math.sin(a) * 0.1, 1.46 - Math.cos(a) * 0.02 - (i === 0 || i === 8 ? 0.03 : 0), Math.cos(a) * 0.092 + 0.008)); l.push(v3(-Math.sin(a) * 0.03, 0.115, -Math.cos(a) * 0.03)) }
      for (const y of [1.32, 1.2, 1.08, 0.94]) { p.push(davanti(-0.075, y)); l.push(orizz.clone().negate()) }
      G.add(new THREE.Mesh(nastro(p, l), o.verso > 0 ? mat.A : mat.B)); tocca(new THREE.BoxGeometry(0.3, 0.2, 0.3).translate(0, 1.46, 0.02), 'sciarpa')
    } else if (S === 'vita') {
      const p = [], l = []
      for (let i = 0; i <= 16; i++) { const a = 0.7 + (i / 16) * Math.PI * 2; p.push(v3(Math.sin(a) * 0.222, 0.9 + Math.cos(a) * 0.012, Math.cos(a) * 0.158)); l.push(v3(0, -0.13, 0)) }
      G.add(new THREE.Mesh(nastro(p, l, 0.12, 0.88), o.verso > 0 ? mat.A : mat.B))
      G.add(new THREE.Mesh(nastro([v3(0.16, 0.9, 0.13), v3(0.185, 0.74, 0.15), v3(0.19, 0.52, 0.13)], [v3(0.1, 0, -0.06), v3(0.12, 0, -0.07), v3(0.12, 0, -0.06)], 0.7, 1), mat.B)); tocca(new THREE.BoxGeometry(0.5, 0.22, 0.4).translate(0, 0.9, 0), 'sciarpa')
    }
    G.add(new THREE.Mesh(mergeGeometries(parti), mat.corpo)); return G
  }

  // ---------- il gruppo al 61: [metri dalla scala, fila, sciarpa, verso, cappellino (1 dritto, -1 al contrario)] ----------
  const elenco = [
    [-0.32, 63, 'su', 1, 1], [0.36, 63, 'collo', 1, -1], [0.02, 64, 'su', -1, -1],
    [-1, 62, 'su', -1, 1], [-1.62, 62, 'collo', -1, -1], [1.06, 62, 'collo', 1, 1], [1.68, 62, 'su', 1, 0],
    [-0.98, 61, 'vita', 1, -1], [-1.6, 61, 'su', 1, 0], [1.98, 61, 'vita', -1, 1],
    [-1.05, 60, 'collo', -1, 1], [-1.7, 60, null, 1, 1], [2.1, 60, 'collo', 1, -1],
    [1.62, 59, 'vita', 1, -1], [2.75, 62, 'su', -1, 1],
  ]
  const gruppo = new THREE.Group(), persone = elenco.map(([x, f, sciarpa, verso, cappello], i) => {
    const r = P.raggio(f) + 0.34, g = P.NOI.scalaSopra + (x / r) * 57.296, su = sciarpa === 'su', pugno = !su && i % 3 === 1
    const o = omino({ pelle: PELLE[i % 4], capelli: CAPELLI[(i * 3) % 4], jeans: JEANS[i % 4], barba: i % 3 !== 0, canta: su || pugno, sciarpa, verso, cappello, scarpe: ['#e8e4dc', '#22242a', '#8a1c30'][i % 3],
      mani: su ? [v3(0.47, 1.9 + (i % 2) * 0.05, 0.1), v3(-0.47, 1.93, 0.1)] : pugno ? [v3(0.27, 1.86, 0.12), v3(-0.27, 0.86, 0.1)] : i % 4 === 0 ? [v3(0.05, 1.12, 0.25), v3(-0.05, 1.12, 0.26)] : null })
    o.position.set(...P.punto(g, r, P.quota(f))); o.rotation.y = Math.PI - g / 57.296 + ((i * 37) % 10 - 5) * 0.03; const s = 0.96 + ((i * 13) % 7) * 0.013; o.scale.setScalar(s)
    o.userData = { y: P.quota(f), f: i * 1.7, k: su || pugno ? 1 : 0.35 }; gruppo.add(o); return o
  })
  const occupato = (g, f) => elenco.some(([x, q]) => { const r = P.raggio(f), d = ((g - P.NOI.scalaSopra) * r) / 57.296 - x; return q === f ? Math.abs(d) < 0.56 : Math.abs(q - f) === 1 && Math.abs(d) < 0.12 && q < f })

  // ---------- il posto 1D con gli adesivi ----------
  const posto = { g: P.NOI.scalaSopra + (0.98 / P.raggio(61)) * 57.296, r: P.raggio(61) + 0.5, y: P.quota(61) }
  const sedia = new THREE.Group(); sedia.position.set(...P.punto(posto.g, posto.r, posto.y)); sedia.rotation.y = Math.PI - posto.g / 57.296
  const plastica = new THREE.MeshPhongMaterial({ color: '#2f6fb8', specular: '#34465c', shininess: 24, side: THREE.DoubleSide })
  sedia.add(new THREE.Mesh(seggiolino(18, 30), plastica))
  const incolla = (s, w, l, h, ang, map, azione, i) => {
    const g = foglio(8, 8, (a, b) => { const x = (a - 0.5) * l, y = (b - 0.5) * h, dx = x * Math.cos(ang) - y * Math.sin(ang), dy = x * Math.sin(ang) + y * Math.cos(ang); return scocca(s - dy / LUNGO, w + dx / 0.225, 0.0022 + i * 0.0003) })
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map, transparent: true, alphaTest: 0.05, specular: '#666', shininess: 60, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.2 })); m.renderOrder = i; m.userData.azione = azione; sedia.add(m)
  }
  const D = Object.fromEntries(ADESIVI.map(a => [a.id, a])), pose = [
    ['disgrace-mou-silenzio', 0.1, -0.58, -0.12], ['io-ci-saro-giallo', 0.1, 0.02, 0.07], ['disgrace-mou-manette', 0.105, 0.6, 0.16],
    ['thats-roma', 0.235, -0.55, 0.1], ['disgrace-mou-taylor', 0.245, 0.04, -0.06], ['io-ci-saro-rosso', 0.24, 0.6, -0.1],
    ['disgrace-taylor', 0.375, -0.6, 0.2], ['disgrace-mou-braccia-incrociate', 0.385, 0, 0.05], ['disgrace-taylor-e-squadra', 0.378, 0.58, -0.18],
    ['disgrace-mou-arrabbiato', 0.62, -0.58, 0.1], ['thats-roma-prima', 0.625, 0.02, -0.12], ['disgrace-mano', 0.62, 0.6, 0.14], ['disgrace-mano-con-prato', 0.81, -0.56, -0.2],
  ]
  pose.forEach(([id, s, w, a], i) => D[id] && incolla(s, w, 0.122, 0.122, a, carica(`mini/${id}.webp`), 'adesivo:' + id, i + 1))
  incolla(0.82, 0.04, 0.122, 0.118, 0.08, carica('mini/logo-tondo-rosso.webp'), 'logo:logo-tondo-rosso', 14); incolla(0.81, 0.6, 0.135, 0.062, -0.12, carica('mini/logo-curva-sud-giallo.webp'), 'logo:logo-curva-sud-giallo', 15)
  gruppo.add(sedia)

  // ---------- il muro del materiale, sul ballatoio subito dopo la nostra scala ----------
  const muro = { g: 12.65, r: 82.77, mezzo: 1.32 }, sulMuro = (x, y, fuori = 0) => v3(...P.punto(muro.g + (x / muro.r) * 57.296, muro.r - fuori, y)), parete = new THREE.Group()
  const attacca = (x, y, w, h, m, azione, fuori = 0.012) => { const q = new THREE.Mesh(foglio(8, 2, (a, b) => sulMuro(x + (a - 0.5) * w, y + (b - 0.5) * h, fuori)), m); q.userData.azione = azione; parete.add(q); return q }
  const manifesto = (nome, prezzo, file) => { // stampato e incollato al muro, con le pieghe della carta
    let im; const t = tela(512, 800, (x, w, h) => {
      x.fillStyle = '#95172e'; x.fillRect(0, 0, w, h); if (im) { const s = Math.min(im.width, im.height); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 18, 18, w - 36, w - 36) }
      x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = '66px "Russo One"'; x.fillText(nome, w / 2, 600, w - 40); x.fillStyle = '#fab906'; x.font = '128px "Russo One"'; x.fillText(prezzo, w / 2, 738)
      for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.07)'; x.save(); x.translate((i * 137) % w, (i * 211) % h); x.rotate(i); x.fillRect(-160, 0, 320, 3); x.restore() }
    }); immagine(file, i => { im = i; t.ridipingi() }); return new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 })
  }
  attacca(0, 16.13, 2.3, 0.3, mat.Aa, 'sciarpa', 0.05)
  attacca(-0.85, 15.29, 0.78, 1.19, manifesto('MAGLIETTA', '25 €', 'tshirt.webp'), 'maglietta'); attacca(0, 15.29, 0.78, 1.19, manifesto('CAPPELLINO', '20 €', 'cappellino.webp'), 'cappellino')
  { const t = tela(512, 800, (x, w, h) => { x.fillStyle = '#fab906'; x.fillRect(0, 0, w, h); x.fillStyle = '#95172e'; x.textAlign = 'center'; x.lineWidth = 26; x.strokeStyle = '#95172e'; x.beginPath(); x.roundRect(136, 90, 240, 240, 66); x.stroke(); x.beginPath(); x.arc(256, 210, 58, 0, 7); x.stroke(); x.beginPath(); x.arc(322, 146, 15, 0, 7); x.fill(); x.font = '66px "Russo One"'; x.fillText('@gradino61', w / 2, 470, w - 50); x.font = '62px Satisfy'; x.fillText('Per ordinare', w / 2, 610); x.fillText('scrivici qui', w / 2, 690) }); attacca(0.85, 15.29, 0.78, 1.19, new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 }), 'instagram') }
  const davantiMuro = (aspetto, fov) => { const t = Math.tan((fov * Math.PI) / 360), d = Math.max(2.3, muro.mezzo / (t * aspetto)); return { occhio: sulMuro(0, 15.6, d), mira: sulMuro(0, 15.42) } }

  // ---------- scritte dipinte sui gradini: tornano dritte dal punto in cui si abbassa la camera ----------
  const FOGLIO = [1.28, 2.15], INCL = 0.87
  const vernice = (sfondo, f) => tela(1024, 1720, (x, w, h) => {
    x.fillStyle = sfondo; x.fillRect(0, 0, w, h); f(x, w, h)
    x.globalCompositeOperation = 'destination-out' // vernice consumata sui bordi
    let k = 7; const caso = () => ((k = (k * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 420; i++) { const lato = i % 4, d = caso() ** 3 * 46, l = caso(); x.globalAlpha = 0.5 + caso() * 0.5; x.beginPath(); x.ellipse(lato < 2 ? (lato ? w - d : d) : l * w, lato < 2 ? l * h : lato === 2 ? d : h - d, 3 + caso() * 9, 2 + caso() * 6, caso() * 3, 0, 7); x.fill() }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
  })
  const aCapo = (x, t, l) => { const r = []; let c = ''; for (const p of t.trim().split(/\s+/)) { const n = c ? c + ' ' + p : p; if (x.measureText(n).width > l && c) { r.push(c); c = p } else c = n } r.push(c); return r }
  let foto
  const storia = vernice('#7b2029', (x, w) => {
    let y = 128; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff6e6'; x.font = '104px "Russo One"'
    for (const r of aCapo(x, testi.titolo, w - 90)) { x.fillText(r, 48, y); y += 108 }
    y -= 62; if (foto) x.drawImage(foto, 0, 40, foto.width, foto.height - 60, 48, y, w - 96, 500); y += 500 + 66
    x.font = '500 47px "Exo 2"'; for (const p of testi.storia) { for (const r of aCapo(x, p, w - 96)) { x.fillText(r, 48, y); y += 58 } y += 22 }
  })
  foto = immagine('gruppo.webp', () => storia.ridipingi())
  const coro = vernice('#f7b50c', (x, w) => {
    x.textAlign = 'center'; x.fillStyle = '#95172e'; let y = 210
    for (const t of testi.coro.slice(0, -1)) { x.font = '138px Satisfy'; for (const r of aCapo(x, t, w - 60)) { x.fillText(r, w / 2, y); y += 152 } y += 26 }
    const [a, b] = [testi.coro.at(-1).replace(/\s+\S+$/, ''), testi.coro.at(-1).split(/\s+/).pop()]; y += 150; for (const t of [a, b]) { x.font = '100px "Russo One"'; const k = Math.min(3.1, (w - 90) / x.measureText(t).width); x.font = `${100 * k}px "Russo One"`; x.fillText(t, w / 2, y); y += 285 }
  })
  const G1 = P.NOI.scalaSotto, RAD = Math.PI / 180, fuori = v3(-Math.sin(G1 * RAD), 0, Math.cos(G1 * RAD)), guarda = fuori.clone().multiplyScalar(Math.cos(INCL)).setY(-Math.sin(INCL))
  const dipinte = [[12, storia], [27, coro]].map(([f0, map]) => {
    const p = [], n = [], mezzo = 0.9
    for (let f = f0 - 3; f <= f0 + 5; f++) {
      const r = P.raggio(f), y = P.quota(f), g = (q, r) => (q * mezzo / r) * 57.296, quad = (a, b, c, d, l) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) n.push(l) }
      const at = (q, r, y) => P.punto(G1 + g(q, r), r, y)
      quad(at(-1, r - 0.024, y - 0.33), at(1, r - 0.024, y - 0.33), at(1, r - 0.024, y + 0.014), at(-1, r - 0.024, y + 0.014), 0.8)
      quad(at(-1, r - 0.024, y + 0.014), at(1, r - 0.024, y + 0.014), at(1, r + 0.71, y + 0.014), at(-1, r + 0.71, y + 0.014), 1)
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aL', new THREE.Float32BufferAttribute(n, 1))
    const centro = v3(...P.punto(G1, P.raggio(f0) + 0.36, P.quota(f0) + 0.01)), proj = new THREE.Matrix4()
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uM: { value: map }, uP: { value: proj } },
      vertexShader: 'uniform mat4 uP; attribute float aL; varying vec4 vQ; varying float vL; void main(){ vQ = uP*vec4(position, 1.); vL = aL; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D uM; varying vec4 vQ; varying float vL; void main(){ vec2 q = vQ.xy/vQ.w*.5 + .5; if (vQ.w < 0. || q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) discard; vec4 c = texture2D(uM, q); if (c.a < .06) discard; gl_FragColor = vec4(c.rgb*vL, c.a);\n#include <colorspace_fragment>\n}` }))
    return { mesh, centro, occhio: v3(0, 0, 0), proj }
  })
  function inquadra(aspetto, fov) { // la distanza giusta dipende dallo schermo
    const t = Math.tan((fov * RAD) / 2), d = Math.max(FOGLIO[1] / 2 / 0.84 / t, FOGLIO[0] / 2 / 0.94 / (t * aspetto))
    for (const q of dipinte) {
      q.occhio.copy(q.centro).addScaledVector(guarda, -d)
      const c = new THREE.PerspectiveCamera(2 * Math.atan(FOGLIO[1] / 2 / d) / RAD, FOGLIO[0] / FOGLIO[1], 0.1, 20); c.position.copy(q.occhio); c.lookAt(q.centro); c.updateMatrixWorld(); q.proj.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    }
  }
  const avanti = v3(Math.sin(posto.g * RAD), 0, -Math.cos(posto.g * RAD)), scoccaCentro = sedia.position.clone().setY(posto.y + 0.545)
  const vicino = (aspetto, fov) => { const t = Math.tan((fov * RAD) / 2), d = Math.max(0.78, 0.262 / (t * aspetto)); return { occhio: scoccaCentro.clone().addScaledVector(avanti, d * 0.75).add(v3(0, d * 0.66, 0)), mira: scoccaCentro } }

  return {
    gruppo, parete, sulMuro, omino, dipinte, inquadra, vicino, davantiMuro, occupato, posto, sedia, elenco, persone,
    muovi(t) { for (const o of persone) { const u = o.userData; o.position.y = u.y + Math.abs(Math.sin(t * 3 + u.f)) * 0.045 * u.k; o.rotation.z = Math.sin(t * 1.5 + u.f) * 0.03 * u.k } },
  }
}
