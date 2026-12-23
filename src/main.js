import * as THREE from 'three'
import { creaOlimpico } from './olimpico.js'
import * as P from './pianta.js'
import { COREOGRAFIE } from './coreografie.js'
import { creaScheda } from './scheda.js'

const $ = s => document.querySelector(s)
const radice = document.documentElement
const fermo = matchMedia('(prefers-reduced-motion: reduce)')
const leggero = matchMedia('(max-width: 760px), (pointer: coarse)').matches
const { clamp, lerp, smoothstep } = THREE.MathUtils

// Percorso: T va da -3 (in fondo alla scalinata interna) a 5 (al 61, girati verso il campo) e a 6 (finale, sopra il gruppo)
// -3/-2 si sale verso la luce, -2/0 si esce, si scende in campo e ci si gira verso la curva,
// 0-1 dal campo alla scala 19B, 1-2 file 1-38, 2-3 ballatoio, 3-4 file 41-61, 4-5 ci si gira, 5-6 finale
// Soste: murale nel sottopassaggio, coreografie dal campo, gruppo, seggiolino
const stretto = () => innerWidth / innerHeight < 0.8
const SOSTA = { murale: -2.53, gruppo: 3.77, sedia: 4.02 }
const tappe = [
  ['#ingresso', () => [[0, -3], [0.15, -3], [1, -2.57], [1.4, -2.49], [2.1, -2], [2.4, -1.94], [3.5, -1.1], [4.3, -0.55], [6, -0.42], [6.7, 0], [7.7, 1]], [-1, 0.45]],
  ['#tappa-materiale', () => [[0, 2], [0.7, 2.4], [1.35, 3], [1.95, 3.55]]],
  ['#tappa-arrivo', () => [[0.1, SOSTA.gruppo - 0.02], [1.2, SOSTA.gruppo + 0.02], [1.75, 4], [2.05, 4.04], [2.6, 5], [3.9, 5], [5.1, 6], [9, 6]], [4.85, 99]],
].map(([id, nodi, vista]) => ({ el: $(id), quadro: $(id + ' .quadro'), nodi, vista }))

let vh = 1, punti = [], T = 0, s = scrollY, stadio, attivo3d = false
let inCampo = 0, versoCampo = false
const giro = { x: 0, y: 0, vx: 0 }

function misura() {
  const prova = document.createElement('div'); prova.style.cssText = 'position:absolute;height:100svh'; document.body.append(prova)
  vh = prova.offsetHeight; prova.remove()
  punti = tappe.flatMap(t => { t.cima = t.el.offsetTop; return t.nodi().map(([u, v]) => [t.cima + u * vh, v]) })
}
function daScroll(y) {
  for (let i = 1; i < punti.length; i++) if (y <= punti[i][0]) return lerp(punti[i - 1][1], punti[i][1], clamp((y - punti[i - 1][0]) / (punti[i][0] - punti[i - 1][0]), 0, 1))
  return 6
}

// ---------- camera ----------
const pos = new THREE.Vector3(), mira = new THREE.Vector3(), tmp = new THREE.Vector3()
const OCCHI = 1.72, RAD = Math.PI / 180, r61 = P.raggio(61) + 0.36
const G1 = P.NOI.scalaSotto, G2 = P.NOI.scalaSopra, RB = 81.8
const morbido = x => x * x * (3 - 2 * x)

// tappe della camera fuori dalla scala: [T, x, y, z, direzione, inclinazione]; direzione 0 = verso la Sud, PI = verso la Nord
const N = P.TUNNEL, uscita = P.punto(N.g, 81.9, P.BALLATOIO.y + OCCHI)
const volo = [
  [-2, ...uscita, Math.PI + N.g * RAD, -0.02],
  [-1.6, -2.5, 17.5, 82, Math.PI + 0.03, -0.12],
  [-1.1, 0.5, 11.5, 23, Math.PI, -0.46],
  [-0.55, 1.5, 3.6, -17.5, 0.02, 0.05],
  [-0.42, 0.9, 3.7, -16.5, 0.012, 0.06],
  [0, -4, 10, 50, 0, 0.096],
]
function lungoVolo(t, i) { // curva morbida fra le tappe
  let k = 1; while (k < volo.length - 1 && t > volo[k][0]) k++
  const a = volo[k - 1], b = volo[k], h = b[0] - a[0], x = clamp((t - a[0]) / h, 0, 1)
  const pend = j => (j <= 0 || j >= volo.length - 1 ? 0 : (() => { const p = (volo[j][i] - volo[j - 1][i]) / (volo[j][0] - volo[j - 1][0]), q = (volo[j + 1][i] - volo[j][i]) / (volo[j + 1][0] - volo[j][0]); return p * q <= 0 ? 0 : (2 * p * q) / (p + q) })())
  const x2 = x * x, x3 = x2 * x
  return a[i] * (2 * x3 - 3 * x2 + 1) + b[i] * (3 * x2 - 2 * x3) + pend(k - 1) * h * (x3 - 2 * x2 + x) + pend(k) * h * (x3 - x2)
}
const guardaVerso = (f, alza) => mira.set(pos.x - Math.sin(f) * 10, pos.y + alza * 10, pos.z + Math.cos(f) * 10)
const CAMPO = [0, 3, -16] // a centrocampo, con lo stemma davanti e la curva di fronte
const gobba = (t, a, b, c, d) => smoothstep(t, a, b) * (1 - smoothstep(t, c, d))
let viste = {}
function inquadrature() { // punti in cui la camera si ferma a leggere, dipendono dalla forma dello schermo
  const fov = stadio.fovBase(), a = stadio.camera.aspect, k = stretto()
  viste = { sedia: stadio.nostri.vicino(a, fov), finale: { occhio: new THREE.Vector3(...P.punto(G2 + (k ? 0 : 0.35), P.raggio(65.6), P.quota(65.6) + 2.7)), mira: new THREE.Vector3(k ? -11 : -8, k ? -16 : -12, 0) } }
  // sul telefono si arretra, cosi' la curva ci sta quasi tutta
  CAMPO[1] = k ? 7 : 3; CAMPO[2] = k ? -50 : -16
  volo[3][2] = k ? 7.4 : 3.6; volo[3][3] = k ? -51.5 : -17.5; volo[4][2] = k ? 7.6 : 3.7; volo[4][3] = k ? -50 : -16.5
}
const accosta = (v, w) => { if (w > 0) { pos.lerp(v.occhio, w); mira.sub(tmp.copy(pos)).normalize(); mira.lerp(tmp2.copy(v.mira || v.centro).sub(pos).normalize(), w).multiplyScalar(10).add(pos) } }
const tmp2 = new THREE.Vector3()

function camera(t) {
  if (t < -2) {
    const r = lerp(97.6, 81.9, t + 3), passo = Math.abs(Math.sin(((r - 82) * Math.PI) / 0.6)) * 0.05
    pos.set(...P.punto(N.g, r, P.pavimentoTunnel(r) + OCCHI + passo))
    const m = gobba(t, -2.8, -2.57, -2.48, -2.2) // un'occhiata al nostro tondo dipinto sul muro
    guardaVerso(Math.PI + N.g * RAD + m * (stretto() ? 0.95 : 0.72), lerp(lerp(0.34, -0.02, morbido(clamp((97 - r) / 13.5, 0, 1))), 0.26, m)); return 1
  }
  if (t < 0) {
    pos.set(lungoVolo(t, 1), lungoVolo(t, 2), lungoVolo(t, 3))
    guardaVerso(lungoVolo(t, 4), lungoVolo(t, 5)); return 1
  }
  let g = G1, r = 51.5, gira = 0, alza = 0.42
  if (t < 1) {
    const e = morbido(t), a = volo[5], b = P.punto(G1, 51.5, P.pavimento(51.5) + OCCHI)
    pos.set(lerp(a[1], b[0], e), lerp(a[2], b[1], e) - Math.sin(e * Math.PI) * 1.2, lerp(a[3], b[2], e))
    guardaVerso(lerp(a[4], G1 * RAD, e), lerp(a[5], alza, e)); return 1
  }
  // arrivando sul ballatoio ci si volta subito lungo le vetrate, poi si torna verso la scala
  const k = gobba(t, 1.84, 2.08, 2.3, 2.56); alza = lerp(0.42, 0.02, k); gira = k * 1.62
  if (t < 2) r = lerp(51.5, RB, t - 1)
  else if (t < 3) { r = RB; g = lerp(G1, G2, smoothstep(t, 2.08, 2.6)) }
  else if (t < 4) { g = G2; r = lerp(RB, r61, t - 3); alza = lerp(0.44, 0.22, gobba(t, 3.45, 3.7, 3.9, 4.1)) }
  else { const e = morbido(clamp(t - 4, 0, 1)); r = r61; g = G2 + (e * 0.98) / r61 / RAD; gira = e * Math.PI; alza = lerp(0.44, -0.3, e) }
  const passo = t < 3.98 && (t < 2 || t > 3) ? Math.abs(Math.sin((r - 50) * Math.PI / 0.7)) * 0.045 : 0
  pos.set(...P.punto(g, r, P.pavimento(r) + OCCHI + passo))
  const c = morbido(inCampo) // 0 seduti al 61, 1 a centrocampo
  if (c > 0) pos.set(lerp(pos.x, CAMPO[0], c), lerp(pos.y, CAMPO[1], c) + Math.sin(c * Math.PI) * 5, lerp(pos.z, CAMPO[2], c))
  // voltandosi verso l'alto della curva si alza la testa
  guardaVerso(lerp(g * RAD + gira, 0, c) + giro.x, lerp(alza, 0.06, c) + giro.y + (1 - Math.cos(giro.x)) * 0.36 * (1 - c))
  accosta(viste.sedia, gobba(t, SOSTA.gruppo + 0.06, 4, 4.04, 4.4))
  // finale: si sale all'indietro sopra le teste del gruppo, con tutto lo stadio davanti
  if (t > 5) { const e = morbido(clamp(t - 5, 0, 1)); accosta(viste.finale, e); pos.y += Math.sin(e * Math.PI) * 0.9; mira.y += Math.sin(e * Math.PI) * 0.9 }
  return P.filaDa(r)
}

// ---------- cartellino "Noi siamo qui", solo in apertura ----------
const noi = $('#noi')
function cartellino(mostra, W, H) {
  if (mostra) {
    tmp.copy(stadio.noi).project(stadio.camera)
    const w = noi.offsetWidth, x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H - noi.offsetHeight - 18
    mostra = x > w / 2 + 6 && x < W - w / 2 - 6 && y > 64
    noi.style.transform = `translate(${x - w / 2}px,${y}px)`
  }
  noi.style.opacity = mostra ? 1 : 0
}

// ---------- oggetti da toccare: un bottone che segue ogni cosa, piu' il tocco diretto sull'oggetto ----------
const scheda = creaScheda($('#scheda')), agganci = []
for (const b of document.querySelectorAll('[data-apri]')) b.addEventListener('click', () => scheda.apri(b.dataset.apri))
// nello stadio il materiale si apre in finestra; senza 3D il link porta alla lista nella pagina
$('#voce-materiale').addEventListener('click', e => { if (attivo3d) { e.preventDefault(); ferma(); scheda.apri('materiale') } })
function creaAgganci() {
  const N = stadio.nostri, sopra = (i, y) => { const o = N.persone[i]; return new THREE.Vector3(o.position.x, o.userData.y + y, o.position.z) }, S = N.sedia.position
  const elenco = [
    ['Scarica i loghi', 'loghi', stadio.muraleP.clone().setY(stadio.muraleP.y - 0.75), -2.68, -2.35],
    ['Sciarpa', 'sciarpa', sopra(4, 1.28), 3.62, 3.84], ['Cappellino', 'cappellino', sopra(5, 1.98), 3.62, 3.84],
    ['Scegli il tuo adesivo', 'adesivi', S.clone().setY(S.y + 0.02), 3.97, 4.1],
  ]
  for (const [testo, azione, p, da, a] of elenco) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'aggancio'; b.textContent = testo; b.hidden = true
    b.addEventListener('click', () => scheda.apri(azione)); $('#agganci').append(b); agganci.push({ b, p, da, a })
  }
}
function segui(W, H) {
  for (const { b, p, da, a } of agganci) {
    const vede = T > da && T < a; if (b.hidden === vede) b.hidden = !vede
    if (!vede) continue
    tmp.copy(p).project(stadio.camera); let x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H
    const w = b.offsetWidth / 2 + 8; x = clamp(x, w, W - w); y = clamp(y, 84, vh - b.offsetHeight / 2 - 12)
    b.style.translate = `${x}px ${y}px`
  }
}
const sotto = e => stadio.tocca((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / $('#stadio').clientHeight) * 2)
let premuto = null
addEventListener('pointerdown', e => { premuto = e.target.closest('a,button,dialog') ? null : [e.clientX, e.clientY] })
addEventListener('click', e => {
  if (!attivo3d || !premuto || e.target.closest('a,button,dialog') || Math.hypot(e.clientX - premuto[0], e.clientY - premuto[1]) > 8) return
  const c = sotto(e); if (c) { ferma(); scheda.apri(c) }
})
let ultimo = 0
addEventListener('pointermove', e => {
  if (!attivo3d || e.pointerType !== 'mouse' || e.timeStamp - ultimo < 90) return; ultimo = e.timeStamp
  document.body.classList.toggle('tocca', !e.buttons && !e.target.closest('a,button,dialog') && !!sotto(e))
})

// ---------- coreografie: partono da sole, oppure si scelgono ----------
const barra = $('#coreografie'), anni = COREOGRAFIE.map((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = c.anno; b.setAttribute('aria-label', `${c.anno}, ${c.nome}`); b.addEventListener('click', () => { stadio.coreo.scegli(i); accendi(i) }); $('#coreo-anni').append(b); return b
})
function accendi(i) { anni.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); $('#coreo-nome').textContent = COREOGRAFIE[i].nome; $('#coreo-partita').textContent = COREOGRAFIE[i].partita }

// ---------- ciclo ----------
const numero = $('#numero'), contatore = $('#contatore'), guarda = $('#guarda'), scorri = $('#scorri')
let prima = 0, tempo = 0, lenti = 0, conta = 0, somma = 0, resa = 1, risparmio = false, basta = false, mediaPrima = 0
function quadro(ora) {
  if (!attivo3d) return
  requestAnimationFrame(quadro)
  const passato = Math.min(0.3, (ora - prima) / 1000 || 0.016), dt = Math.min(0.05, passato); prima = ora; tempo += dt
  s += (scrollY - s) * (1 - Math.exp(-passato * 9)); if (Math.abs(scrollY - s) < 0.3) s = scrollY
  T = daScroll(s)
  // se il dispositivo fatica: prima ombre e folla piu' leggere, poi la risoluzione
  if (passato < 0.25) { conta++; somma += passato; if (passato > 0.026) lenti++ }
  if (conta === 90) { if (lenti > 45) { if (!risparmio) { risparmio = true; stadio.economia() } else if (!basta) {
      const media = somma / conta
      if (mediaPrima && media > mediaPrima * 0.9) { basta = true; resa += 0.14; stadio.qualita(resa) } // non e' servito: meglio nitido
      else if (resa > 0.55) { mediaPrima = media; resa -= 0.14; stadio.qualita(resa) } else basta = true
    } } conta = lenti = somma = 0 }
  const libero = T > 4.97 && T < 5.03
  document.body.classList.toggle('gira', libero)
  if (!trascina) { giro.x += giro.vx * dt; giro.vx *= Math.exp(-dt * 3) }
  if (!libero) { const k = Math.exp(-dt * 6); giro.x = Math.atan2(Math.sin(giro.x), Math.cos(giro.x)) * k; giro.y *= k; giro.vx = 0 }
  if (!libero) versoCampo = false
  const meta = versoCampo ? 1 : 0
  if (inCampo !== meta) { inCampo = clamp(inCampo + Math.sign(meta - inCampo) * dt / (libero ? 2.6 : 0.5), 0, 1); giro.x = Math.atan2(Math.sin(giro.x), Math.cos(giro.x)) * Math.exp(-dt * 4); giro.y *= Math.exp(-dt * 4); giro.vx = 0 }
  const fila = camera(T), daCampo = morbido(inCampo) || gobba(T, -0.8, -0.57, -0.4, -0.2)
  stadio.zoom(lerp(1, inCampo > 0 ? 0.72 : stretto() ? 0.62 : 0.52, daCampo))
  stadio.coreo.aggiorna(dt, (T > -0.72 && T < -0.3) || inCampo > 0.6)
  barra.classList.toggle('visibile', (T > -0.62 && T < -0.36) || inCampo > 0.85); barra.classList.toggle('alta', inCampo > 0)
  stadio.camera.position.copy(pos); stadio.camera.lookAt(mira)
  if (numero.textContent !== String(fila)) numero.textContent = fila
  contatore.classList.toggle('arrivato', fila >= 61) // al 61 il numero diventa il logo

  for (const t of tappe) {
    if (!t.vista) continue
    const u = (s - t.cima) / vh, [a, b] = t.vista
    const entra = smoothstep(u, a - 0.4, a), esce = smoothstep(u, b, b + 0.4), o = entra * (1 - esce)
    t.quadro.style.opacity = o; t.quadro.classList.toggle('attivo', o > 0.6)
    t.quadro.style.visibility = ''
  }
  const sguardo = libero
  guarda.classList.toggle('visibile', sguardo)
  if (!sguardo && versoCampo) cambiaPosto(false)
  stadio.disegna(tempo, T < -1.2 ? 0.25 : T < 1 ? 0.95 : T < 3.4 ? 0.55 : 1, T > 5.2 ? 1 : 0.4, smoothstep(T, 5.25, 5.95))
  invito(ora)
  segui(innerWidth, stadio.renderer.domElement.clientHeight)
  cartellino(T > -0.3 && T < 0.25, innerWidth, stadio.renderer.domElement.clientHeight)
}

// ---------- "Scorri": torna ogni volta che uno resta fermo ----------
let mosso = performance.now(), dov = -1
function invito(ora) {
  if (Math.abs(scrollY - dov) > 2 || corsa || trascina || $('#scheda').open) { mosso = ora; dov = scrollY }
  const inizio = scrollY < vh * 0.1, fondo = scrollY > radice.scrollHeight - innerHeight - vh * 0.15
  scorri.classList.toggle('visibile', !fondo && ora - mosso > (inizio ? 900 : 2600))
  scorri.classList.toggle('inizio', inizio)
  // se sotto c'e' gia' una barra (coreografie, vista dal campo) ci si mette sopra
  const sotto = barra.classList.contains('visibile') ? barra : guarda.classList.contains('visibile') ? guarda : null
  scorri.style.setProperty('--su', sotto ? `${Math.round(vh - sotto.getBoundingClientRect().top)}px` : '0px')
}

// ---------- dal 61 al centro del campo e ritorno ----------
const campo = $('#campo'), dove = $('#dove')
function cambiaPosto(si) {
  versoCampo = si
  campo.textContent = si ? 'Torna al 61' : 'Vista dal campo'
  dove.textContent = si ? 'Sei a centrocampo. Trascina per guardarti intorno.' : 'Sei al 61. Trascina per guardarti intorno.'
}
campo.addEventListener('click', () => cambiaPosto(!versoCampo))

// ---------- sguardo libero ----------
let trascina = null
addEventListener('pointerdown', e => {
  if (!document.body.classList.contains('gira') || !attivo3d || e.target.closest('a,button,dialog') || e.button) return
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
  if (!attivo3d || !document.body.classList.contains('gira')) return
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
  // [tappa, schermate dall'inizio della tappa, secondi per arrivarci]: rallenta dove c'e' da leggere o da toccare
  const strada = [[0, 1, 3.2], [0, 1.4, 2], [0, 2.1, 2.2], [0, 4.3, 5.5], [0, 6, 11], [0, 7.7, 5], [1, 0, 6], [1, 0.7, 3.2], [1, 1.35, 3.4], [2, 0.1, 5], [2, 1.2, 5], [2, 1.75, 1.8], [2, 2.05, 2.5], [2, 2.7, 3.4]].map(([i, u, d]) => [tappe[i].cima + u * vh, d])
  const via = strada.filter(([y]) => y > scrollY + 20); if (!via.length) return
  let da = scrollY, inizio = performance.now()
  const vai = ora => {
    const [a, d] = via[0], x = clamp((ora - inizio) / 1000 / d, 0, 1)
    scrollTo(0, lerp(da, a, x)); if (x === 1) { via.shift(); da = a; inizio = ora }
    if (via.length) corsa = requestAnimationFrame(vai)
  }
  corsa = requestAnimationFrame(vai)
})
// chi naviga da tastiera arriva sul riquadro che contiene il link
addEventListener('focusin', e => {
  const t = attivo3d && e.target.matches(':focus-visible') && tappe.find(t => t.vista && t.quadro.contains(e.target))
  if (t && !t.quadro.classList.contains('attivo')) scrollTo(0, t.cima + Math.max(0, t.vista[0] + 0.1) * vh)
})

// ---------- avvio ----------
// versione ferma: una sola inquadratura, ridisegnata quando arrivano le immagini
let inCoda = 0
function fotografa() {
  inCoda = 0
  if (!stadio || attivo3d) return
  camera(0.35); stadio.camera.position.copy(pos); stadio.camera.lookAt(mira); stadio.disegna(8, 0.8, 0)
}
function adatta() {
  const canvas = $('#stadio')
  stadio?.taglia(canvas.clientWidth, canvas.clientHeight)
  radice.className = 'sale'; misura()
  if (stadio) inquadrature()
  const ciSta = tappe.filter(t => t.vista).every(t => { const q = t.quadro, st = getComputedStyle(q); return q.firstElementChild.offsetHeight <= vh - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) + 4 })
  const si = !!stadio && !fermo.matches && ciSta
  radice.className = si ? 'sale' : 'piatto'
  if (si && !attivo3d) { attivo3d = true; prima = performance.now(); s = scrollY; requestAnimationFrame(quadro) }
  if (!si) {
    attivo3d = false; fotografa()
  }
}
await Promise.all(['16px "Russo One"', '16px Satisfy', '500 16px "Exo 2"', '700 16px "Exo 2"'].map(f => document.fonts.load(f))).catch(() => {})
try { stadio = creaOlimpico($('#stadio'), { leggero }); creaAgganci(); stadio.coreo.cambia = accendi; stadio.avvisa = () => { if (!attivo3d && !inCoda) inCoda = requestAnimationFrame(fotografa) } } catch (e) { console.warn('3D non disponibile, uso la versione ferma', e) }
adatta()
if (attivo3d && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
$('#stadio').classList.toggle('pronto', !!stadio)
let lw = innerWidth, lh = innerHeight
addEventListener('resize', () => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 130) { lw = innerWidth; lh = innerHeight; adatta() } })
fermo.addEventListener('change', adatta)
if (import.meta.env.DEV) window.g61 = { stadio, giro, get T() { return T } }
