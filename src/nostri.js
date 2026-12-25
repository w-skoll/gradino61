// Le cose nostre: il gruppo al 61 con cappellini, sciarpe e magliette, il seggiolino con gli adesivi, le scritte sui gradini.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as P from './pianta.js'
import { creaStacca } from './stacca.js'
import { CHI } from '../strumenti/persone/chi.mjs'
import { viso } from './veri.js'
import { SCALA, vestito, occhi, occhiali, soloOmbra, unisci } from './persone.js'

const v3 = (x, y, z) => new THREE.Vector3(x, y, z)
const { lerp, clamp } = THREE.MathUtils
const NERO = '#17181c', JEANS = ['#27324a', '#1c1f28', '#38445c', '#20242e'], PELLE = ['#d6a583', '#c99477', '#b98062', '#dbb091'], CAPELLI = ['#1b1310', '#2c1d15', '#3f2b1e', '#5c5652']

// ---------- seggiolino in plastica: una scocca sola, schienale curvo e seduta scavata ----------
const profilo = new THREE.CatmullRomCurve3([[0.8, -0.215], [0.7, -0.2], [0.57, -0.172], [0.47, -0.135], [0.425, -0.07], [0.418, 0.03], [0.432, 0.13], [0.43, 0.185], [0.395, 0.212]].map(([y, z]) => v3(0, y, z)))
export const LUNGO = profilo.getLength()
export function scocca(s, w, fuori = 0) { // s lungo il profilo (0 in cima allo schienale), w da -1 a 1 in larghezza
  const p = profilo.getPointAt(clamp(s, 0, 1)), t = profilo.getTangentAt(clamp(s, 0, 1)), n = v3(0, t.z, -t.y)
  if (n.z < 0 && n.y < 0) n.negate()
  const bordo = Math.max(0, Math.min(s, 1 - s)) / 0.11, stretto = bordo < 1 ? 1 - 0.3 * (1 - Math.sqrt(1 - (1 - bordo) ** 2)) : 1
  return v3(w * 0.225 * stretto, p.y, p.z).addScaledVector(n, 0.045 * w ** 4 + 0.012 * w * w + fuori)
}
export function foglio(nu, nv, f, uv) { // superficie da una funzione (u, v) -> punto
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
const tinta = (g, c) => { const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), m = n.attributes.position.count, a = new Float32Array(m * 3); for (let i = 0; i < m; i++) a.set([k.r, k.g, k.b], i * 3); n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n }
const palla = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 12) => new THREE.SphereGeometry(r, d, Math.ceil(d * 0.7)).scale(sx, sy, sz).translate(x, y, z)
function nastro(punti, larghi, u0 = 0, u1 = 1) { // striscia di stoffa lungo una linea
  const n = punti.length - 1
  return foglio(n * 3, 1, (a, b) => { const t = a * n, i = Math.min(n - 1, Math.floor(t)), k = t - i; return punti[i].clone().lerp(punti[i + 1], k).addScaledVector(larghi[i].clone().lerp(larghi[i + 1], k), b - 0.5) }, (a, b) => [lerp(u0, u1, a), b])
}

export function creaNostri({ cartella, carica, sporca, tempo, modelli, prepara, leggero }) {
  const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.ridipingi = () => { x.clearRect(0, 0, w, h); f(x, w, h); t.needsUpdate = true; sporca() }; return t }
  const immagine = (n, poi) => { const i = new Image(); i.onload = () => poi(i); i.src = cartella + n; return i }

  // sciarpa con le frange
  const lana = n => { let im; const t = tela(1536, 200, (x, w, h) => { x.fillStyle = '#7b2e35'; x.fillRect(80, 0, w - 160, h); if (im) x.drawImage(im, 80, 0, w - 160, h); x.strokeStyle = '#e79f12'; x.lineWidth = 5; for (let i = 0; i < 26; i++) for (const s of [0, 1]) { x.beginPath(); x.moveTo(s ? w - 82 : 82, i * 8 + 3); x.lineTo(s ? w - 4 - (i % 3) * 7 : 4 + (i % 3) * 7, i * 8 + 3 + ((i % 5) - 2) * 2); x.stroke() } }); immagine(n, i => { im = i; t.ridipingi() }); return t }
  const onda = m => { m.onBeforeCompile = sh => { sh.uniforms.uT = tempo; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(uv.x*15. + uT*4.)*.014;') }; return m }
  const stoffaA = lana('sciarpa-a.webp'), stoffaB = lana('sciarpa-b.webp')
  const lato = (map, side, f = x => x) => f(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }))
  const mat = {
    corpo: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), nulla: new THREE.MeshBasicMaterial({ visible: false }),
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
  const mRicamo = new THREE.MeshLambertMaterial({ map: ricamo, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, emissive: '#ffffff', emissiveMap: ricamo, emissiveIntensity: 0.18 })

  // o.posa: su (sciarpa tesa), pugno, batte, giu, asta. Il corpo arriva quando i modelli sono scaricati
  const MANI = { su: [v3(0.47, 1.92, 0.1), v3(-0.47, 1.92, 0.1)] }
  const figure = [] // ogni persona: corpo a tre livelli, ombra semplice, particolari che da lontano non si vedono
  function omino(o) {
    const G = new THREE.Group(), figura = { G, corpo: null, ombra: null, minuti: [], livello: -1 }, parti = []; figure.push(figura)
    const metti = (g, c) => parti.push(tinta(g, c)), mani = MANI[o.posa]
    const stoffa = vestito({ maglia: o.maglia || NERO, pelle: o.pelle, calzoni: o.corti || o.jeans, scarpe: o.scarpe || '#e8e4dc', capelli: o.capelli, labbra: '#a5685a', suola: '#d9d5cc', sciarpa: o.calze || o.fascia || o.pelle, bocca: '#2a0c0c' }, { barba: o.barba ? 1 : 0.22, petto: o.maglia ? null : petto, schiena: o.maglia ? null : schiena })
    modelli.then(f => {
      const nomi = [o.canta && !o.fascia ? 'canta' : 'testa', o.fascia && 'fascia', 'capelli', o.corti ? 'corti' : 'calzoni', o.posa].filter(Boolean)
      const componi = nomi => unisci(nomi.map(n => (n === 'capelli' && o.cappello ? [f[n], 0.95, 0.985, 0.95] : [f[n]])))
      // chi alza la sciarpa ha due corpi: braccia giu' finche' non si arriva, poi braccia alzate
      const forma = componi(o.sciarpa === 'su' ? [...nomi.slice(0, -1), 'giu'] : nomi), alzata = o.sciarpa === 'su' && componi(nomi), corpo = new THREE.Mesh(forma, stoffa), ombra = soloOmbra(forma.livelli.at(-1)), viso = o.occhiali ? occhiali() : occhi()
      corpo.scale.setScalar(SCALA); ombra.scale.setScalar(SCALA); corpo.receiveShadow = true; corpo.visible = false; for (const m of viso) m.visible = false
      G.add(corpo, ombra, ...viso)
      if (alzata) { const m = new THREE.Mesh(alzata, stoffa); m.visible = false; G.add(m); figura.pose = [forma.livelli, alzata.livelli] } // nascosta: serve solo a prepararla
      return prepara(G).then(() => { figura.minuti.push(...viso); figura.corpo = corpo; figura.ombra = ombra; figura.livelli = forma.livelli; corpo.visible = true; figura.in = -1; sporca() })
    }).catch(() => {})
    if (o.cappello) {
      const g = v => (o.cappello < 0 ? v.rotateY(Math.PI) : v).rotateX(o.cappello < 0 ? 0.1 : -0.06), su = 1.672
      const alza = geo => g(geo.scale(0.885, 0.97, 0.9)).translate(0, su, -0.009)
      metti(alza(new THREE.SphereGeometry(0.121, 28, 12, 0, 6.3, 0, 1.571).scale(0.92, 1, 1.07)), '#1c1d22'); metti(alza(palla(0.011, 0, 0.12, 0, 1, 0.6, 1, 6)), '#26272d')
      for (let i = 0; i < 6; i++) metti(alza(new THREE.TorusGeometry(0.1215, 0.0011, 4, 14, 1.5).rotateY((i * Math.PI) / 3).scale(0.92, 1, 1.07)), '#111216') // cuciture
      metti(alza(foglio(18, 6, (a, t) => { const k = lerp(-1.15, 1.15, a); return v3(Math.sin(k) * (0.111 + t * 0.012), 0.004 - t * t * 0.02 - Math.sin(k) ** 2 * 0.022 * t, Math.cos(k) * (0.128 + t * 0.012) + t * 0.088 * Math.cos(k * 1.2) ** 0.7) })), '#1a1b20')
      const scritta = new THREE.Mesh(alza(foglio(12, 6, (a, b) => { const k = lerp(-0.66, 0.66, a), q = lerp(0.12, 0.62, b); return v3(Math.sin(k) * Math.cos(q) * 0.1135, Math.sin(q) * 0.1235, Math.cos(k) * Math.cos(q) * 0.1318) })), mRicamo); figura.minuti.push(scritta); G.add(scritta)
    }
    const tocca = (geo, azione) => { const m = new THREE.Mesh(geo, mat.nulla); m.userData.azione = azione; G.add(m); return m }
    if (!o.maglia) tocca(new THREE.BoxGeometry(0.42, 0.56, 0.28).translate(0, 1.12, 0), 'maglietta')
    if (o.cappello) tocca(new THREE.SphereGeometry(0.17).translate(0, 1.72, 0), 'cappellino')
    // sciarpa: tesa sopra la testa, al collo oppure annodata in vita
    const S = o.sciarpa
    if (S === 'su') {
      const [a, b] = mani, meno = b.clone(), piu = a.clone(), dir = piu.clone().sub(meno).normalize(), da = meno.clone().addScaledVector(dir, -0.2), aa = piu.clone().addScaledVector(dir, 0.2)
      const f = (t, h) => da.clone().lerp(aa, t).add(v3(0, (h - 0.5) * 0.215 - Math.sin(clamp((t - 0.14) / 0.72, 0, 1) * Math.PI) * 0.035 - Math.max(0, Math.abs(t - 0.5) - 0.37) ** 1.5 * 1.1, 0.045))
      const diritto = o.verso > 0 ? mat.Aa : mat.Ba, rovescio = o.verso > 0 ? mat.Ba : mat.Aa
      const tesa = new THREE.Group(), box = tocca(new THREE.BoxGeometry(1.4, 0.32, 0.12).translate(0, mani[0].y, 0.1), 'sciarpa')
      tesa.add(new THREE.Mesh(foglio(28, 2, f), diritto), new THREE.Mesh(foglio(28, 2, (t, h) => f(1 - t, h)), rovescio)); tesa.visible = false; G.add(tesa); Object.assign(figura, { tesa, box, k: 0, in: -1 })
    }
    if (S === 'collo' || S === 'su') {
      const p = [], l = [], orizz = v3(0.125, 0, 0), davanti = (x, y) => v3(x, y, Math.sqrt(Math.max(0, 1 - (x / (largoBusto(y) * 1.12)) ** 2)) * largoBusto(y) * 0.74 + 0.022)
      for (const y of [0.98, 1.08, 1.2, 1.32]) { p.push(davanti(0.085, y)); l.push(orizz.clone()) }
      for (let i = 0; i <= 8; i++) { const a = lerp(0.75, Math.PI * 2 - 0.75, i / 8); p.push(v3(Math.sin(a) * 0.1, 1.46 - Math.cos(a) * 0.02 - (i === 0 || i === 8 ? 0.03 : 0), Math.cos(a) * 0.092 + 0.008)); l.push(v3(-Math.sin(a) * 0.03, 0.115, -Math.cos(a) * 0.03)) }
      for (const y of [1.32, 1.2, 1.08, 0.94]) { p.push(davanti(-0.075, y)); l.push(orizz.clone().negate()) }
      const giro = new THREE.Mesh(nastro(p, l), o.verso > 0 ? mat.A : mat.B); G.add(giro)
      if (S === 'su') figura.giro = giro; else tocca(new THREE.BoxGeometry(0.3, 0.2, 0.3).translate(0, 1.46, 0.02), 'sciarpa')
    } else if (S === 'vita') {
      const p = [], l = []
      for (let i = 0; i <= 16; i++) { const a = 0.7 + (i / 16) * Math.PI * 2; p.push(v3(Math.sin(a) * 0.222, 0.9 + Math.cos(a) * 0.012, Math.cos(a) * 0.158)); l.push(v3(0, -0.13, 0)) }
      G.add(new THREE.Mesh(nastro(p, l, 0.12, 0.88), o.verso > 0 ? mat.A : mat.B))
      G.add(new THREE.Mesh(nastro([v3(0.16, 0.9, 0.13), v3(0.185, 0.74, 0.15), v3(0.19, 0.52, 0.13)], [v3(0.1, 0, -0.06), v3(0.12, 0, -0.07), v3(0.12, 0, -0.06)], 0.7, 1), mat.B)); tocca(new THREE.BoxGeometry(0.5, 0.22, 0.4).translate(0, 0.9, 0), 'sciarpa')
    }
    if (parti.length) G.add(new THREE.Mesh(mergeGeometries(parti), mat.corpo))
    G.traverse(m => { if (m.isMesh && m.material !== mat.nulla) { m.receiveShadow = true; m.castShadow = m.material !== mRicamo } }); return G
  }

  // ---------- il gruppo al 61: [metri dalla scala, fila, sciarpa, verso, cappellino (1 dritto, -1 al contrario)] ----------
  const elenco = [
    [-0.32, 63, 'su', 1, 1], [0.36, 63, 'collo', 1, 0], [0.02, 64, 'su', -1, 1],
    [-1, 62, 'su', -1, 1], [-1.62, 62, 'collo', -1, -1], [1.06, 62, 'collo', 1, 1], [1.68, 62, 'su', 1, 0],
    [-0.98, 61, 'collo', 1, -1], [-1.6, 61, 'su', 1, 0], [1.98, 61, 'collo', -1, 1],
    [-1.05, 60, 'collo', -1, 1], [-1.7, 60, null, 1, 1], [2.1, 60, 'collo', 1, 0],
    [1.62, 59, null, 1, -1], [2.75, 62, 'su', -1, 1],
  ]
  const gruppo = new THREE.Group(), persone = elenco.map(([x, f, sciarpa, verso, cappello], i) => {
    const r = P.raggio(f) + 0.34, g = P.NOI.scalaSopra + (x / r) * 57.296, su = sciarpa === 'su', pugno = !su && i % 3 === 1
    const o = omino({ pelle: PELLE[i % 4], capelli: CAPELLI[(i * 3) % 4], jeans: JEANS[i % 4], barba: i % 3 !== 0, fascia: ['#6d1626', '#15151a', '#6d1626', '#c98a08'][i % 4], occhiali: i % 4 === 1, sciarpa, verso, cappello, scarpe: ['#e8e4dc', '#22242a', '#8a1c30'][i % 3],
      posa: su ? 'su' : pugno ? 'pugno' : i % 4 === 0 ? 'batte' : 'giu' })
    o.position.set(...P.punto(g, r, P.quota(f))); o.rotation.y = Math.PI - g / 57.296 + ((i * 37) % 10 - 5) * 0.03; const s = 0.96 + ((i * 13) % 7) * 0.013; o.scale.setScalar(s)
    o.userData = { y: P.quota(f), f: i * 1.7, k: su || pugno ? 1 : 0.35 }; gruppo.add(o); return o
  })
  // ---------- le persone vere prendono il posto delle figure scolpite appena sono pronte (src/veri.js) ----------
  const MAGLIE = ['#26262c', '#212126', '#2b2b31'], BORD = '#6e1a30'
  const FANNO = ['m_idle_breathe_01', 'm_claphands_01', 'm_idle_neutral_01', 'm_idle_breathe_01', 'm_claphands_02', 'm_cheer_03', 'm_idle_neutral_03', 'm_cheer_01', 'm_idle_breathe_01', 'm_cheer_04', 'm_claphands_01', 'm_idle_look_around_01', 'm_cheer_05', 'm_idle_neutral_01', 'm_idle_breathe_01']
  async function vesti(veri) {
    // prima chi si incontra per primo salendo
    for (const i of elenco.map((_, i) => i).sort((a, b) => elenco[a][1] - elenco[b][1])) {
      const [, , sciarpa, verso] = elenco[i], o = persone[i], f = figure.find(q => q.G === o), maglia = [6, 11].includes(i) ? BORD : MAGLIE[i % 3]
      const p = await veri.persona(CHI[i].nome, { maglia, maniche: [4, 5].includes(i) ? BORD : maglia, scritte: 1, alza: sciarpa === 'su' ? verso : 0 })
      if (/clap/.test(FANNO[i])) p.accosta(FANNO[i])
      p.muovi(FANNO[i], i * 1.7); await prepara(p.G)
      for (const m of [...o.children]) if (m.material !== mat.nulla) { m.visible = false; o.remove(m) }
      o.userData.k = 0; o.rotation.z = 0; o.position.y = o.userData.y; o.add(p.G); Object.assign(f, { vera: p, i, corpo: null, ombra: null, minuti: [], in: -1 }); sporca()
    }
  }
  const polso = v3(), dita = v3(), palmo = v3(0, 0, 1), presa = { L: v3(), R: v3() }
  function anima(f, t, passo) {
    const { vera: p, i } = f, u = f.G.userData.f, su = f.k || 0; if ((passo + i) % (f.vede === false ? 8 : f.salta)) return // chi e' fuori campo muove solo l'ombra, e piano
    p.muovi(FANNO[i], t * (0.92 + (i % 4) * 0.05) + i * 1.7); viso(p, t, u, f.tesa ? 0.55 + 0.45 * su : [0.9, 0.5, 0.2][i % 3])
    if (!p.stesa) return
    if (su > 0) { // sciarpa tesa: braccia alzate, un'onda leggera a tempo
      const h = Math.sin(t * 1.5 + u), y = 1.9 * p.alto + Math.sin(t * 3 + u) * 0.018, x = 0.4
      p.O.base.position.y += Math.abs(Math.sin(t * 3 + u)) * 0.012 * su
      for (const [l, k] of [['L', 1], ['R', -1]]) { polso.set(k * x + h * 0.045, y + k * h * 0.02 - (1 - su) * 0.25, 0.1); p.braccio(l, polso, dita.set(-k * 0.35, 0.93, 0.1), palmo, su, 0.95, 0.35) }
      f.G.updateWorldMatrix(true, true); for (const l of ['L', 'R']) f.G.worldToLocal(presa[l].setFromMatrixPosition(p.O[l + '_Finger2'].matrixWorld)); const { L, R } = presa, dx = L.x - R.x
      p.stesa.position.set((L.x + R.x) / 2, (L.y + R.y) / 2 + 0.01, (L.z + R.z) / 2 + 0.028); p.stesa.rotation.z = Math.atan2(L.y - R.y, dx); p.stesa.scale.set(Math.max(0.2, Math.hypot(dx, L.y - R.y)), 1, 1)
    }
  }
  const occupato = (g, f) => elenco.some(([x, q]) => { const r = P.raggio(f), d = ((g - P.NOI.scalaSopra) * r) / 57.296 - x; return q === f ? Math.abs(d) < 0.56 : Math.abs(q - f) === 1 && Math.abs(d) < 0.12 && q < f })

  // ---------- il posto 1D con gli adesivi ----------
  const posto = { g: P.NOI.scalaSopra + (0.98 / P.raggio(61)) * 57.296, r: P.raggio(61) + 0.5, y: P.quota(61) }
  const sedia = new THREE.Group(); sedia.position.set(...P.punto(posto.g, posto.r, posto.y)); sedia.rotation.y = Math.PI - posto.g / 57.296
  const plastica = new THREE.MeshPhongMaterial({ color: '#2f6fb8', specular: '#34465c', shininess: 24, side: THREE.DoubleSide })
  { const m = new THREE.Mesh(seggiolino(18, 30), plastica); m.castShadow = m.receiveShadow = true; sedia.add(m) }
  const adesivi = creaStacca({ gruppo, sedia, cartella, sporca })
  const incolla = (s, w, l, h, ang, foto, id, i) => {
    const c = Math.cos(ang), n = Math.sin(ang), sotto = 0.0022 + i * 0.0003
    adesivi.aggiungi({ id, foto, l, h, map: carica(`mini/${foto}.webp`), ordine: i, azione: (id.startsWith('logo-') ? 'logo:' : 'adesivo:') + id, tondo: /^(disgrace|adesivo-(asr|tondo))/.test(foto), posa: (x, y, su) => scocca(s - (x * n + y * c) / LUNGO, w + (x * c - y * n) / 0.225, sotto + su) })
  }
  // [id, altezza, lato, inclinazione, larghezza, altezza foglio, immagine se diversa]: pochi adesivi, tanti loghi in stili diversi
  const pose = [
    ['logo-curva-sud-giallorosso', 0.09, -0.52, -0.08, 0.15, 0.06], ['disgrace-mou-silenzio', 0.105, 0.06, 0.07], ['logo-orizzontale-nero', 0.095, 0.62, 0.1, 0.15, 0.06],
    ['io-ci-saro-rosso', 0.235, -0.58, 0.09], ['logo-asr', 0.245, 0.02, -0.06, 0.128, 0.128, 'adesivo-asr'], ['thats-roma', 0.235, 0.6, -0.1],
    ['disgrace-mou-manette', 0.38, -0.58, 0.14], ['logo-curva-sud-rosso', 0.385, 0.02, 0.05, 0.15, 0.0614], ['logo-curva-sud', 0.385, 0.64, -0.12, 0.15, 0.0696, 'adesivo-curva-sud'],
    ['logo-orizzontale', 0.61, -0.56, 0.1, 0.15, 0.0696, 'adesivo-orizzontale'], ['logo-tondo', 0.625, 0.04, 0.08, 0.128, 0.128, 'adesivo-tondo'], ['disgrace-mou-taylor', 0.62, 0.62, 0.14],
    ['logo-asr-bordeaux', 0.8, -0.42, -0.12, 0.135, 0.0955], ['logo-curva-sud-giallo', 0.81, 0.36, 0.08, 0.16, 0.0655],
  ]
  pose.forEach(([id, s, w, a, l = 0.122, h = 0.122, img = id], i) => incolla(s, w, l, h, a, img, id, i + 1))
  gruppo.add(sedia)

  const RAD = Math.PI / 180
  const avanti = v3(Math.sin(posto.g * RAD), 0, -Math.cos(posto.g * RAD)), scoccaCentro = sedia.position.clone().setY(posto.y + 0.545)
  const vicino = (aspetto, fov) => { const t = Math.tan((fov * RAD) / 2), d = Math.max(0.78, 0.262 / (t * aspetto)); return { occhio: scoccaCentro.clone().addScaledVector(avanti, d * 0.75).add(v3(0, d * 0.66, 0)), mira: scoccaCentro } }

  const tronco = new THREE.Frustum(), vista = new THREE.Matrix4(), sfera = new THREE.Sphere(v3(), 1.7)
  let giri = 0; const LONTANO = leggero ? [2.4, 5.5, 9] : [3, 7, 13]
  return {
    // da vicino tutto il dettaglio, da lontano una figura piu' semplice
    dettaglio(camera, stringi = 1) {
      tronco.setFromProjectionMatrix(vista.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const f of figure) {
        const d = f.G.position.distanceTo(camera.position) / stringi, k = d < LONTANO[0] ? 0 : d < LONTANO[1] ? 1 : 2, vede = d < LONTANO[2]
        if (f.vera) { sfera.center.copy(f.G.position).y += 1.1; f.vede = tronco.intersectsSphere(sfera); f.salta = d < 9 ? 1 : d < 20 ? 2 : 4; for (const m of f.vera.minuti) m.visible = d < 14; f.vera.taglia(d < LONTANO[0] ? 0 : d < 8 ? 1 : 2); continue }
        if (f.corpo && f.livello !== k) { f.livello = k; f.corpo.geometry = f.livelli[k] }
        for (const m of f.minuti) m.visible = vede
      }
    },
    // k da 0 a 1: le sciarpe salgono dal collo alle mani alzate, uno dopo l'altro
    alza(k) {
      let i = 0
      for (const f of figure) {
        if (!f.tesa) continue
        const r = ((i++ * 3) % 7) / 7 * 0.45, u = clamp((k - r) / 0.55, 0, 1), su = u * u * (3 - 2 * u), alta = su > (f.vera ? 0.4 : 0.12) ? 1 : 0
        if (f.k !== su) { f.k = su; f.tesa.position.y = (su - 1) * 0.3; f.tesa.scale.x = 0.4 + 0.6 * su }
        if (f.in === alta) continue
        f.in = alta; f.tesa.visible = !!alta; f.giro.visible = !alta; if (f.vera) { f.vera.stesa.visible = !!alta; f.vera.taglia(undefined, alta) } f.box.position.y = alta ? 0 : -0.46
        if (f.corpo && f.pose) { f.livelli = f.pose[alta]; f.corpo.geometry = f.livelli[Math.max(0, f.livello)]; f.ombra.geometry = f.livelli.at(-1) }
        sporca()
      }
    },
    ombre(si) { for (const f of figure) if (f.vera) f.vera.ombra.visible = si; else if (f.ombra) f.ombra.visible = si },
    vesti, figure, gruppo, adesivi, omino, vicino, occupato, posto, sedia, elenco, persone,
    muovi(t) { giri++; for (const f of figure) if (f.vera) anima(f, t, giri); for (const o of persone) { const u = o.userData; o.position.y = u.y + Math.abs(Math.sin(t * 3 + u.f)) * 0.045 * u.k; o.rotation.z = Math.sin(t * 1.5 + u.f) * 0.03 * u.k } },
  }
}
