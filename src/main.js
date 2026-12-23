import * as THREE from 'three'
import { creaOlimpico } from './olimpico.js'
import * as P from './pianta.js'
import { creaStriscione } from './striscione.js'

const $ = s => document.querySelector(s)
const radice = document.documentElement
const fermo = matchMedia('(prefers-reduced-motion: reduce)')
const leggero = matchMedia('(max-width: 760px), (pointer: coarse)').matches
const { clamp, lerp, smoothstep } = THREE.MathUtils

// Percorso: T va da 0 (bordo campo) a 5 (seduti al 61, girati verso il campo)
// 0-1 dal campo alla scala 19B, 1-2 file 1-38, 2-3 ballatoio, 3-4 file 41-61, 4-5 ci si gira
const tappe = [
  ['#ingresso', [[0, 0], [0.2, 0], [2, 1]], [-1, 0.5]],
  ['#tappa-chi', [[0.5, 1.3], [1.6, 1.42]], [0.55, 1.6]],
  ['#tappa-coro', [[0.6, 1.68], [1.6, 1.78]], [0.6, 1.6]],
  ['#tappa-materiale', [[0.05, 2], [0.65, 3], [1.35, 3.3], [2.4, 3.42]], [1.4, 2.4]],
  ['#tappa-arrivo', [[0.6, 4], [1.6, 5], [9, 5]], [3.1, 99]],
].map(([id, nodi, vista]) => ({ el: $(id), quadro: $(id + ' .quadro'), nodi, vista }))

let vh = 1, punti = [], T = 0, s = scrollY, stadio, attivo3d = false
const giro = { x: 0, y: 0, vx: 0 }

function misura() {
  const prova = document.createElement('div'); prova.style.cssText = 'position:absolute;height:100svh'; document.body.append(prova)
  vh = prova.offsetHeight; prova.remove()
  punti = tappe.flatMap(t => { t.cima = t.el.offsetTop; return t.nodi.map(([u, v]) => [t.cima + u * vh, v]) })
}
function daScroll(y) {
  for (let i = 1; i < punti.length; i++) if (y <= punti[i][0]) return lerp(punti[i - 1][1], punti[i][1], clamp((y - punti[i - 1][0]) / (punti[i][0] - punti[i - 1][0]), 0, 1))
  return 5
}

// ---------- camera ----------
const pos = new THREE.Vector3(), mira = new THREE.Vector3(), tmp = new THREE.Vector3()
const OCCHI = 1.72, RAD = Math.PI / 180, r61 = P.raggio(61) + 0.36
const G1 = P.NOI.scalaSotto, G2 = P.NOI.scalaSopra, RB = 81.8
const morbido = x => x * x * (3 - 2 * x)

function camera(t) {
  let g = G1, r = 51.5, gira = 0, alza = 0.42
  if (t < 1) {
    const e = morbido(t), a = tmp.set(-4, 10, 50), b = P.punto(G1, 51.5, P.pavimento(51.5) + OCCHI)
    pos.set(lerp(a.x, b[0], e), lerp(a.y, b[1], e) - Math.sin(e * Math.PI) * 1.2, lerp(a.z, b[2], e))
    const m = P.punto(G1, 62, b[1] + 10.5 * 0.42)
    mira.set(lerp(innerWidth < innerHeight ? -13 : -3, m[0], e), lerp(17.5, m[1], e), lerp(128, m[2], e)); return 1
  }
  if (t < 2) r = lerp(51.5, RB, t - 1)
  else if (t < 3) { r = RB; g = lerp(G1, G2, morbido(t - 2)); const k = Math.sin((t - 2) * Math.PI); alza = lerp(0.42, 0.02, k); gira = k * 1.62 }
  else if (t < 4) { g = G2; r = lerp(RB, r61, t - 3); alza = 0.44 }
  else { const e = morbido(clamp(t - 4, 0, 1)); r = r61; g = G2 + (e * 0.98) / r61 / RAD; gira = e * Math.PI; alza = lerp(0.44, -0.3, e) }
  const passo = t < 3.98 && (t < 2 || t > 3) ? Math.abs(Math.sin((r - 50) * Math.PI / 0.7)) * 0.045 : 0
  pos.set(...P.punto(g, r, P.pavimento(r) + OCCHI + passo))
  gira += giro.x; alza += giro.y + (1 - Math.cos(giro.x)) * 0.36 // voltandosi verso l'alto della curva si alza la testa
  const c = Math.cos(gira), d = Math.sin(gira), a = g * RAD
  mira.set(pos.x + (-Math.sin(a) * c - Math.cos(a) * d) * 10, pos.y + alza * 10, pos.z + (Math.cos(a) * c - Math.sin(a) * d) * 10)
  return P.filaDa(r)
}

// ---------- cartellini ----------
const contenitore = $('#etichette'); let cartelli = []
function creaCartelli() {
  cartelli = [{ nome: 'Noi siamo qui', v: stadio.noi, noi: true }, ...stadio.punti].map(p => {
    const el = document.createElement('span'); el.textContent = p.nome; if (p.noi) el.className = 'noi'
    contenitore.append(el); return { ...p, el, w: el.offsetWidth, h: el.offsetHeight }
  })
}
function cartellini(mostraTutti, mostraNoi, W, H) {
  const messi = [], visti = []
  for (const c of cartelli) {
    let vis = c.noi ? mostraNoi : mostraTutti
    if (vis) {
      tmp.copy(c.v).project(stadio.camera)
      const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H - c.h - 18
      vis = tmp.z < 1 && x > c.w / 2 + 6 && x < W - c.w / 2 - 6 && y > 64 && y < H - 90
      if (vis) visti.push({ c, x, y })
    }
    c.el.style.opacity = vis ? 1 : 0
  }
  // dal piu' basso al piu' alto: chi si sovrappone sale, e il filo si allunga fino al suo posto
  for (const { c, x, y: y0 } of visti.sort((a, b) => b.y - a.y)) {
    let y = y0
    for (let k = 0; k < 9; k++) { const u = messi.find(m => Math.abs(m.x - x) < (m.w + c.w) / 2 + 6 && Math.abs(m.y - y) < c.h + 5); if (!u) break; y = u.y - c.h - 7 }
    messi.push({ x, y, w: c.w })
    c.el.style.transform = `translate(${x - c.w / 2}px,${y}px)`; c.el.style.setProperty('--filo', `${y0 - y + 18}px`)
  }
}

// ---------- ciclo ----------
const numero = $('#numero'), guarda = $('#guarda'), telo = creaStriscione($('#striscione'))
let prima = 0, tempo = 0, lenti = 0, conta = 0, resa = 1
function quadro(ora) {
  if (!attivo3d) return
  requestAnimationFrame(quadro)
  const passato = Math.min(0.3, (ora - prima) / 1000 || 0.016), dt = Math.min(0.05, passato); prima = ora; tempo += dt
  s += (scrollY - s) * (1 - Math.exp(-passato * 9)); if (Math.abs(scrollY - s) < 0.3) s = scrollY
  T = daScroll(s)
  // se il dispositivo fatica, si abbassa la risoluzione del 3D
  if (passato < 0.25) { conta++; if (passato > 0.026) lenti++ }
  if (conta === 90) { if (lenti > 45 && resa > 0.5) { resa -= 0.17; stadio.qualita(resa) } conta = lenti = 0 }
  const libero = T > 4.97
  document.body.classList.toggle('gira', libero)
  if (!trascina) { giro.x += giro.vx * dt; giro.vx *= Math.exp(-dt * 3) }
  if (!libero) { const k = Math.exp(-dt * 6); giro.x = Math.atan2(Math.sin(giro.x), Math.cos(giro.x)) * k; giro.y *= k; giro.vx = 0 }
  const fila = camera(T)
  stadio.camera.position.copy(pos); stadio.camera.lookAt(mira)
  if (numero.textContent !== String(fila)) numero.textContent = fila

  let finale = 0
  for (const t of tappe) {
    const u = (s - t.cima) / vh, [a, b] = t.vista
    const entra = smoothstep(u, a - 0.4, a), esce = smoothstep(u, b, b + 0.4), o = entra * (1 - esce)
    t.quadro.style.opacity = o; t.quadro.classList.toggle('attivo', o > 0.6)
    t.quadro.style.visibility = ''
    const ingresso = t.el.id === 'ingresso', arrivo = t.el.id === 'tappa-arrivo'
    t.quadro.style.transform = ingresso || arrivo ? '' : `translateY(${(1 - entra) * -38 + esce * 55}vh) scale(${0.55 + entra * 0.45 + esce * 0.25})`
    if (arrivo) finale = o
  }
  const cima = tappe[4].cima, sguardo = libero && s > cima + 1.55 * vh && finale < 0.25
  guarda.style.opacity = sguardo ? 1 : 0
  stadio.disegna(tempo, T < 1 ? 0.95 : T < 3.4 ? 0.55 : 1, finale > 0.3 ? 1 : T > 1.55 && T < 1.9 ? 0.9 : 0.4)
  cartellini(sguardo, sguardo ? false : T < 0.25, innerWidth, stadio.renderer.domElement.clientHeight)
  if (finale > 0.02) telo.disegna(tempo, finale)
}

// ---------- sguardo libero ----------
let trascina = null
addEventListener('pointerdown', e => {
  if (!document.body.classList.contains('gira') || !attivo3d || e.target.closest('a,button') || e.button) return
  trascina = { x: e.clientX, y: e.clientY, t: performance.now() }; giro.vx = 0
  if (e.pointerType === 'mouse') { e.preventDefault(); document.body.classList.add('trascina') }
})
addEventListener('pointermove', e => {
  if (!trascina) return
  const dx = e.clientX - trascina.x, dy = e.clientY - trascina.y, ora = performance.now(), k = 3.1 / Math.max(innerWidth, 700)
  giro.x -= dx * k; giro.vx = (-dx * k) / Math.max(0.008, (ora - trascina.t) / 1000)
  if (e.pointerType === 'mouse') giro.y = clamp(giro.y + dy * k * 0.6, -0.5, 0.75)
  trascina = { x: e.clientX, y: e.clientY, t: ora }
})
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => {
  if (trascina && performance.now() - trascina.t > 80) giro.vx = 0
  giro.vx = clamp(giro.vx, -2.5, 2.5); trascina = null; document.body.classList.remove('trascina')
})
addEventListener('keydown', e => {
  if (!attivo3d || T < 4.97) return
  if (e.key === 'ArrowLeft') giro.vx = -1.1
  if (e.key === 'ArrowRight') giro.vx = 1.1
})

// ---------- salita automatica ----------
let corsa = 0
const ferma = () => { cancelAnimationFrame(corsa); corsa = 0 }
for (const n of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(n, ferma, { passive: true })
$('#sali').addEventListener('click', e => {
  if (!attivo3d) return
  e.preventDefault(); ferma()
  const da = scrollY, a = tappe[4].cima + 2 * vh, inizio = performance.now(), durata = 15000
  const vai = ora => {
    const x = clamp((ora - inizio) / durata, 0, 1), k = 0.08
    const e = x < k ? (x * x) / (2 * k * (1 - k)) : x > 1 - k ? 1 - ((1 - x) ** 2) / (2 * k * (1 - k)) : (x - k / 2) / (1 - k)
    scrollTo(0, lerp(da, a, e)); if (x < 1) corsa = requestAnimationFrame(vai)
  }
  corsa = requestAnimationFrame(vai)
})
// chi naviga da tastiera arriva sul riquadro che contiene il link
addEventListener('focusin', e => {
  const t = attivo3d && e.target.matches(':focus-visible') && tappe.find(t => t.quadro.contains(e.target))
  if (t && !t.quadro.classList.contains('attivo')) scrollTo(0, t.cima + Math.max(0, t.vista[0] + 0.1) * vh)
})

// ---------- avvio ----------
function adatta() {
  const canvas = $('#stadio')
  stadio?.taglia(canvas.clientWidth, canvas.clientHeight)
  radice.className = 'sale'; misura()
  const ciSta = tappe.every(t => { const q = t.quadro, st = getComputedStyle(q); return q.firstElementChild.offsetHeight <= vh - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) + 4 })
  const si = !!stadio && !fermo.matches && ciSta
  radice.className = si ? 'sale' : 'piatto'
  telo.taglia()
  if (si && !attivo3d) { attivo3d = true; prima = performance.now(); s = scrollY; requestAnimationFrame(quadro) }
  if (!si) {
    attivo3d = false; telo.disegna(0.6, 1)
    if (stadio) { camera(0.35); stadio.camera.position.copy(pos); stadio.camera.lookAt(mira); stadio.disegna(8, 0.8, 0) }
  }
}
await Promise.all(['16px "Russo One"', '16px Satisfy', '500 16px "Exo 2"', '700 16px "Exo 2"'].map(f => document.fonts.load(f))).catch(() => {})
try { stadio = creaOlimpico($('#stadio'), { leggero }) } catch (e) { console.warn('3D non disponibile, uso la versione ferma', e) }
if (stadio) creaCartelli()
adatta()
if (attivo3d && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
$('#stadio').classList.toggle('pronto', !!stadio)
let lw = innerWidth, lh = innerHeight
addEventListener('resize', () => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 130) { lw = innerWidth; lh = innerHeight; adatta() } })
fermo.addEventListener('change', adatta)
if (import.meta.env.DEV) window.g61 = { stadio, giro, get T() { return T } }
