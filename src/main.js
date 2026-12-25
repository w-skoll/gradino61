import * as THREE from 'three'
import { creaOlimpico } from './olimpico.js'
import * as P from './pianta.js'
import { COREOGRAFIE } from './coreografie.js'
import { creaScheda } from './scheda.js'
import { creaSuono } from './suono.js'
import { prossima } from './partita.js'
import { luceDi, meteo } from './cielo.js'

const $ = s => document.querySelector(s)
const radice = document.documentElement
const fermo = matchMedia('(prefers-reduced-motion: reduce)')
const leggero = matchMedia('(max-width: 760px), (pointer: coarse)').matches
const { clamp, lerp, smoothstep } = THREE.MathUtils

// Percorso: T va da 1 (in fondo alla scalinata interna) a 5 (al 61, girati verso il campo) e a 6 (finale, sopra il gruppo)
// 1-2 si sale verso la luce, 2-3 si esce sul ballatoio, uno sguardo al campo e si arriva alla nostra scala, 3-4 file 41-61, 4-5 ci si gira, 5-6 finale
// Soste: murale nel sottopassaggio, campo dal ballatoio, gruppo, seggiolino. A centrocampo si va solo con il tasto.
const stretto = () => innerWidth / innerHeight < 0.8
const SOSTA = { gruppo: 3.77, sedia: 4.02 }
const tappe = [
  ['#ingresso', () => [[0, 1], [0.15, 1], [1, 1.43], [1.4, 1.51], [2.1, 2], [2.9, 2.4], [4.2, 2.95]], [-1, 0.45]],
  ['#tappa-materiale', () => [[0, 3.06], [1.95, 3.6]]],
  ['#tappa-arrivo', () => [[0.1, SOSTA.gruppo - 0.02], [1.2, SOSTA.gruppo + 0.02], [1.75, 4], [2.05, 4.04], [2.6, 5], [3.9, 5], [5.1, 6], [9, 6]], [4.85, 99]],
].map(([id, nodi, vista]) => ({ el: $(id), quadro: $(id + ' .quadro'), nodi, vista }))

let vh = 1, punti = [], T = 1, s = scrollY, stadio, attivo3d = false
let inCampo = 0, versoCampo = false, libero = false
const giro = { x: 0, y: 0, vx: 0 }

function misura() {
  const prova = document.createElement('div'); prova.style.cssText = 'position:absolute;height:100svh'; document.body.append(prova)
  vh = prova.offsetHeight; prova.remove(); noiL = noiA = 0; for (const q of agganci) q.l = 0
  punti = tappe.flatMap(t => { t.cima = t.el.offsetTop; return t.nodi().map(([u, v]) => [t.cima + u * vh, v]) })
}
function daScroll(y) {
  for (let i = 1; i < punti.length; i++) if (y <= punti[i][0]) return lerp(punti[i - 1][1], punti[i][1], clamp((y - punti[i - 1][0]) / (punti[i][0] - punti[i - 1][0]), 0, 1))
  return 6
}

// ---------- camera ----------
const pos = new THREE.Vector3(), mira = new THREE.Vector3(), tmp = new THREE.Vector3()
const OCCHI = 1.72, RAD = Math.PI / 180, r61 = P.raggio(61) + 0.36
const G2 = P.NOI.scalaSopra, RB = 81.5
const morbido = x => x * x * (3 - 2 * x)

const N = P.TUNNEL
const guardaVerso = (f, alza) => mira.set(pos.x - Math.sin(f) * 10, pos.y + alza * 10, pos.z + Math.cos(f) * 10)
const evita = { x: 0, z: 0 }, CAMPO = [0, 3, -16] // a centrocampo, con lo stemma davanti e la curva di fronte
const gobba = (t, a, b, c, d) => smoothstep(t, a, b) * (1 - smoothstep(t, c, d))
let viste = {}
function inquadrature() { // punti in cui la camera si ferma a leggere, dipendono dalla forma dello schermo
  const fov = stadio.fovBase(), a = stadio.camera.aspect, k = stretto()
  viste = { sedia: stadio.nostri.vicino(a, fov), finale: { occhio: new THREE.Vector3(...P.punto(G2 + (k ? 0 : 0.35), P.raggio(65.6), P.quota(65.6) + 2.7)), mira: new THREE.Vector3(k ? -11 : -8, k ? -16 : -12, 0) } }
  // sul telefono si arretra, cosi' la curva ci sta quasi tutta
  CAMPO[1] = k ? 7 : 3; CAMPO[2] = k ? -50 : -16; evita.z = CAMPO[2]
}
const accosta = (v, w) => { if (w > 0) { pos.lerp(v.occhio, w); mira.sub(tmp.copy(pos)).normalize(); mira.lerp(tmp2.copy(v.mira || v.centro).sub(pos).normalize(), w).multiplyScalar(10).add(pos) } }
const tmp2 = new THREE.Vector3()

// il passo di chi sale: la testa va su a ogni scalino e pende appena da una gamba all'altra
let ondeggia = 0, orma = 0
function passo(metri, falcata, su, lato) {
  const f = (metri * Math.PI) / falcata, k = leggero ? 0.55 : 1; orma = Math.floor(metri / falcata)
  pos.y += ((1 - Math.cos(2 * f)) / 2) * su * k; ondeggia = Math.sin(f) * lato * k
}
function camera(t) {
  ondeggia = 0
  if (t < 2) {
    const r = lerp(97.6, 81.9, t - 1)
    pos.set(...P.punto(N.g, r, P.pavimentoTunnel(r) + OCCHI)); passo(97.6 - r, 0.6, 0.055, 1)
    const m = gobba(t, 1.2, 1.43, 1.52, 1.8) // un'occhiata al nostro tondo dipinto sul muro
    guardaVerso(Math.PI + N.g * RAD + m * (stretto() ? 0.95 : 0.72), lerp(lerp(0.34, -0.02, morbido(clamp((97 - r) / 13.5, 0, 1))), 0.26, m)); return Math.round(lerp(1, 38, t - 1))
  }
  let g = G2, r = RB, gira = 0, alza = 0.44
  if (t < 3) { // fuori: prima il campo, poi lungo le vetrate fino alla nostra scala
    const e = smoothstep(t, 2.45, 2.97); r = lerp(81.9, RB, t - 2); g = lerp(N.g, G2, smoothstep(t, 2.42, 2.92))
    gira = Math.PI * (1 - e); alza = lerp(-0.02 - 0.2 * smoothstep(t, 2.05, 2.4), 0.44, e)
  } else if (t < 4) { r = lerp(RB, r61, t - 3); alza = lerp(0.44, 0.22, gobba(t, 3.45, 3.7, 3.9, 4.1)) }
  else { const e = morbido(clamp(t - 4, 0, 1)); r = r61; g = G2 + (e * 0.98) / r61 / RAD; gira = e * Math.PI; alza = lerp(0.44, -0.3, e) }
  pos.set(...P.punto(g, r, P.pavimento(r) + OCCHI))
  if (t < 3) passo(30 + Math.abs(g - N.g) * RAD * RB, 0.66, 0.035, 0.9); else if (t < 4) passo(60 + r - RB, 0.68, 0.05 * (1 - smoothstep(t, 3.9, 3.98)), 1 - smoothstep(t, 3.6, 3.76))
  const c = morbido(inCampo) // 0 seduti al 61, 1 a centrocampo
  if (c > 0) pos.set(lerp(pos.x, CAMPO[0], c), lerp(pos.y, CAMPO[1], c) + Math.sin(c * Math.PI) * 5, lerp(pos.z, CAMPO[2], c))
  guardaVerso(lerp(g * RAD + gira, 0, c), lerp(alza, 0.06, c))
  accosta(viste.sedia, gobba(t, SOSTA.gruppo + 0.06, 4, 4.04, 4.4))
  // finale: si sale all'indietro sopra le teste del gruppo, con tutto lo stadio davanti
  if (t > 5) { const e = morbido(clamp(t - 5, 0, 1)); accosta(viste.finale, e); pos.y += Math.sin(e * Math.PI) * 0.9; mira.y += Math.sin(e * Math.PI) * 0.9 }
  // telefono in orizzontale: lo sguardo si alza un filo quando si vede il campo, cosi' il menu non copre il tabellone
  if (innerHeight < 480) mira.y += 1.15 * (gobba(t, 2, 2.25, 2.42, 2.7) + smoothstep(t, 4.5, 5)) * (1 - c)
  return P.filaDa(r)
}

// lo sguardo di chi trascina si somma alla direzione del percorso. Voltandosi si segue la pendenza: in su verso la curva, in giu' verso il campo, al contrario nella scalinata interna
function sguardo() {
  if (Math.abs(giro.x) + Math.abs(giro.y) < 1e-4) return
  tmp.copy(mira).sub(pos); const alza = tmp.y / Math.max(0.05, Math.hypot(tmp.x, tmp.z)), dietro = (1 - Math.cos(giro.x)) / 2
  const f = Math.atan2(-tmp.x, tmp.z) + giro.x, pende = Math.cos(f) * lerp(-0.2, 0.26, smoothstep(T, 1.9, 2.9)) * (1 - inCampo)
  guardaVerso(f, clamp(lerp(alza, pende, dietro) + giro.y, -2.5, 2.5))
}

// ---------- cartellino "Noi siamo qui", si vede da centrocampo ----------
const noi = $('#noi'); let noiL = 0, noiA = 0
// si scrive nella pagina solo quello che cambia davvero
const scritti = new WeakMap(), stile = (el, k, v) => { let m = scritti.get(el); if (!m) scritti.set(el, m = {}); if (m[k] !== v) el.style[k] = m[k] = v }
function cartellino(mostra, W, H) {
  if (mostra) {
    tmp.copy(stadio.noi).project(stadio.camera)
    noiL ||= noi.offsetWidth; noiA ||= noi.offsetHeight
    const w = noiL, x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H - noiA - 18
    mostra = x > w / 2 + 6 && x < W - w / 2 - 6 && y > 64
    noi.style.transform = `translate(${x - w / 2}px,${y}px)`
  }
  stile(noi, 'opacity', mostra ? 1 : 0)
}

// ---------- oggetti da toccare: un bottone che segue ogni cosa, piu' il tocco diretto sull'oggetto ----------
const scheda = creaScheda($('#scheda')), agganci = []
for (const b of document.querySelectorAll('[data-apri]')) b.addEventListener('click', () => scheda.apri(b.dataset.apri))
// nello stadio il materiale si apre in finestra; senza 3D il link porta alla lista nella pagina
$('#voce-materiale').addEventListener('click', e => { if (attivo3d) { e.preventDefault(); ferma(); scheda.apri('materiale') } })
function creaAgganci() {
  const N = stadio.nostri, sopra = (i, y) => { const o = N.persone[i]; return new THREE.Vector3(o.position.x, o.userData.y + y, o.position.z) }, S = N.sedia.position
  const elenco = [
    ['Scarica i loghi', 'loghi', stadio.muraleP.clone().setY(stadio.muraleP.y - 0.75), 1.32, 1.65],
    ['Sciarpa', 'sciarpa', sopra(4, 1.28), 3.62, 3.84], ['Cappellino', 'cappellino', sopra(5, 1.98), 3.62, 3.84],
    ['Scegli il tuo adesivo', 'adesivi', S.clone().setY(S.y + 0.02), 3.97, 4.1],
  ]
  for (const [testo, azione, p, da, a] of elenco) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'aggancio'; b.textContent = testo; b.hidden = true
    b.addEventListener('click', () => scheda.apri(azione)); $('#agganci').append(b); agganci.push({ b, p, da, a, l: 0, h: 0 })
  }
}
function segui(W, H) {
  for (const q of agganci) {
    const { b, p, da, a } = q
    let vede = T > da && T < a
    if (vede) { tmp.copy(p).project(stadio.camera); vede = tmp.z < 1 && Math.abs(tmp.x) < 1.4 } // non se ci si e' voltati dall'altra parte
    if (b.hidden === vede) b.hidden = !vede
    if (!vede) continue
    let x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H
    if (!q.l) { q.l = b.offsetWidth; q.h = b.offsetHeight }
    const w = q.l / 2 + 8; x = clamp(x, w, W - w); y = clamp(y, 84, vh - q.h / 2 - 12)
    stile(b, 'translate', `${x.toFixed(1)}px ${y.toFixed(1)}px`)
  }
}
const sotto = e => stadio.trova((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / $('#stadio').clientHeight) * 2)
let premuto = null
addEventListener('pointerdown', e => { premuto = e.target.closest('a,button,dialog') ? null : [e.clientX, e.clientY] })
addEventListener('click', e => {
  if (!attivo3d || !premuto || e.target.closest('a,button,dialog') || Math.hypot(e.clientX - premuto[0], e.clientY - premuto[1]) > 8) return
  const c = sotto(e); if (!c) return
  ferma(); if (!c.adesivo) return scheda.apri(c.azione)
  // un adesivo del seggiolino: si stacca, viene in primo piano, e chiudendo si riattacca
  const A = stadio.nostri.adesivi; A.stacca(c.adesivo, scheda.staccato(c.adesivo, () => A.riattacca()))
})
let ultimo = 0
addEventListener('pointermove', e => {
  if (!attivo3d || e.pointerType !== 'mouse' || e.timeStamp - ultimo < 90) return; ultimo = e.timeStamp
  const c = !e.buttons && !e.target.closest('a,button,dialog') && sotto(e)
  document.body.classList.toggle('tocca', !!c); stadio.nostri.adesivi.passa(c && c.adesivo)
})

// ---------- coreografie: partono da sole, oppure si scelgono ----------
const barra = $('#coreografie'), anni = COREOGRAFIE.map((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = c.anno; b.setAttribute('aria-label', `${c.anno}, ${c.nome}`); b.addEventListener('click', () => { stadio.coreo.scegli(i); accendi(i) }); $('#coreo-anni').append(b); return b
})
function accendi(i) { anni.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); $('#coreo-nome').textContent = COREOGRAFIE[i].nome; $('#coreo-partita').textContent = COREOGRAFIE[i].partita }

// ---------- cori: spenti all'inizio, si scaricano al primo tocco ----------
const suono = creaSuono(import.meta.env.BASE_URL + 'audio/'), tastoCori = $('#cori')
tastoCori.addEventListener('click', async () => {
  const si = !suono.acceso, segna = () => { tastoCori.setAttribute('aria-pressed', String(suono.acceso)); tastoCori.title = suono.acceso ? 'Spegni i cori' : 'Accendi i cori' }
  tastoCori.classList.toggle('carica', si); const fatto = suono.accendi(si); segna()
  try { await fatto } catch (e) { console.warn('audio non disponibile', e) }
  tastoCori.classList.remove('carica'); segna()
})
document.addEventListener('visibilitychange', () => suono.pausa(document.hidden))

// ---------- sciarpata: prima il gruppo, quando gli si arriva davanti, poi tutto il settore quando ci si gira. Per le coreografie si abbassano ----------
let alzate = 0, gruppo = 0, inAlto = false
function sciarpata(dt) {
  const si = T > 4.42 && inCampo < 0.6
  if (si !== inAlto) { inAlto = si; if (si && inCampo < 0.1) suono.boato(0.6) }
  alzate = clamp(alzate + (si ? dt / 2.4 : -dt / 1.4), 0, 1); stadio.alza.value = alzate
  gruppo = clamp(gruppo + (T > 3.68 && inCampo < 0.6 ? dt / 1.9 : -dt / 1.2), 0, 1); stadio.nostri.alza(gruppo)
}

// ---------- chi sale: passi, occhi che si abituano alla luce, un cinque a chi ti aspetta sulla scala ----------
let ormaPrima = 0, ultimoPasso = 0, occhi = 0, lato = 0
let battuto = -1, colpo = 0
function cammina(dt) {
  if (orma !== ormaPrima) { ormaPrima = orma; if (T > 1.005 && T < 3.98 && tempo - ultimoPasso > 0.19) { ultimoPasso = tempo; suono.passo(1 - smoothstep(T, 1.85, 2.05)) } }
  lato += (ondeggia - lato) * Math.min(1, dt * 14)
  if (lato) { tmp.copy(mira).sub(pos).cross(stadio.camera.up).normalize().multiplyScalar(lato * 0.03); pos.add(tmp); mira.add(tmp) }
  // il cinque: ci si sporge verso chi aspetta, la mano sale e batte
  const br = stadio.braccio
  if (br) {
    const q = br.cerca(pos), vale = T > 3 && T < 3.98; if (!vale) q.k = 0
    if (q.k > 0) { tmp.copy(mira).sub(pos).setY(0).cross(stadio.camera.up).normalize().multiplyScalar(q.lato * q.k * (stretto() ? 0.3 : 0.16)); if (Math.cos(giro.x) > 0.6) { pos.add(tmp); mira.add(tmp) } }
    if (vale && q.tocca && battuto !== q.chi) { battuto = q.chi; colpo = 1; suono.cinque() } else if (q.k < 0.05) battuto = -1
    colpo *= Math.exp(-dt * 9); if (colpo > 0.01) { pos.y -= colpo * 0.018; mira.y += colpo * 0.09 }
    br.metti(pos, colpo * (1 - colpo) * 4); stadio.colpo = colpo * (1 - colpo) * 4
  }
  const luce = smoothstep(T, 1.6, 1.99); occhi += (luce - occhi) * (1 - Math.exp(-dt * (luce > occhi ? 1.5 : 2.5)))
  return clamp((luce - occhi) * (0.75 + 0.35 * stadio.cielo.q.giorno), -0.6, 0.85)
}

// ---------- ciclo ----------
const numero = $('#numero'), contatore = $('#contatore'), guarda = $('#guarda'), scorri = $('#scorri')
let prima = 0, tempo = 0, conta = 0, somma = 0, altezza = 1, larghezza = 1, filaPrima = 0
const finestra = $('#scheda')
// Se il dispositivo fatica si scende di un gradino, un po' per volta: [risoluzione, risparmio]. Se poi va liscio a lungo si riprova a salire, una volta sola.
const GRADINI = [[1, 0], [0.85, 0], [0.72, 0], [0.72, 1], [0.6, 1], [0.5, 1]]
// Se due gradini non servono a niente (telefono in risparmio energetico, fermo a 30 al secondo) si torna nitidi, con ombre e folla piu' leggere, e basta.
let gradino = 0, liscio = 0, riprovato = false, risparmio = false, inutili = 0, mediaPrima = 0, basta = false
function resa(k) { gradino = k; const [q, eco] = GRADINI[k]; if (eco && !risparmio) { risparmio = true; stadio.economia() } stadio.qualita(q); conta = somma = 0 }
let regola = passato => {
  if (basta || !stadio.caldo || passato > 0.25 || document.hidden) return // pagina appena tornata davanti, non conta
  conta++; somma += passato; if (conta < 40) return
  const media = somma / conta; conta = somma = 0
  if (media > 0.0235 && mediaPrima) { inutili = media > mediaPrima * 0.92 ? inutili + 1 : 0; if (inutili === 2) { basta = true; if (!risparmio) { risparmio = true; stadio.economia(); resa(0) } return } }
  if (media > 0.0235 && gradino < GRADINI.length - 1) { liscio = 0; mediaPrima = media; resa(Math.min(GRADINI.length - 1, gradino + (media > 0.045 ? 2 : 1))) }
  else if (media < 0.0178 && gradino && !riprovato && ++liscio > 14) { riprovato = true; resa(gradino - 1) }
}
function quadro(ora) {
  if (!attivo3d) return
  requestAnimationFrame(quadro)
  const passato = Math.min(0.3, (ora - prima) / 1000 || 0.016), dt = Math.min(0.05, passato); prima = ora
  // finche' lo stadio si prepara, o con una finestra aperta sopra, non si ridisegna: resta ferma l'ultima immagine
  if (!stadio.pronto || (finestra.open && !finestra.classList.contains('staccato') && !stadio.nostri.adesivi.buio)) return
  tempo += dt; const scrollY = window.scrollY
  s += (scrollY - s) * (1 - Math.exp(-passato * 9)); if (Math.abs(scrollY - s) < 0.3) s = scrollY
  T = daScroll(s)
  regola(passato)
  libero = T > 4.97 && T < 5.03
  if (!trascina) { giro.x += giro.vx * dt; giro.vx *= Math.exp(-dt * 3) }
  // da fermi si guarda dove si vuole, appena si riprende a scorrere lo sguardo torna sulla strada
  if (!libero && !trascina && (corsa || Math.abs(scrollY - s) > 1.5)) { const k = Math.exp(-passato * 6); giro.x = Math.atan2(Math.sin(giro.x), Math.cos(giro.x)) * k; giro.y *= k; giro.vx = 0 }
  if (!libero && versoCampo) cambiaPosto(false) // chi scorre via da centrocampo torna al 61
  const meta = versoCampo ? 1 : 0
  if (inCampo !== meta) { inCampo = clamp(inCampo + Math.sign(meta - inCampo) * passato / (libero ? 2.6 : 0.5), 0, 1); giro.x = Math.atan2(Math.sin(giro.x), Math.cos(giro.x)) * Math.exp(-dt * 4); giro.y *= Math.exp(-dt * 4); giro.vx = 0 }
  const fila = camera(T); sguardo()
  const abbaglio = cammina(dt)
  const daCampo = morbido(inCampo)
  stadio.zoom(lerp(1, 0.72, daCampo))
  stadio.coreo.aggiorna(dt, inCampo > 0.6)
  barra.classList.toggle('visibile', inCampo > 0.85)
  stadio.camera.position.copy(pos); stadio.camera.lookAt(mira); if (lato) stadio.camera.rotateZ(lato * 0.006)
  stadio.nostri.adesivi.muovi(passato, stadio.camera, larghezza, altezza, tempo)
  const siGioca = T > 1.75; stadio.partita.gruppo.visible = siGioca
  if (siGioca) { stadio.partita.aggiorna(dt, versoCampo || inCampo > 0.5 ? evita : null); stadio.partita.disegna(pos, stadio.camera) }
  if (T > 3.3) stadio.coreo.prepara()
  if (filaPrima !== fila) { filaPrima = fila; numero.textContent = fila }
  contatore.classList.toggle('arrivato', fila >= 61) // al 61 il numero diventa il logo

  for (const t of tappe) {
    if (!t.vista) continue
    const u = (s - t.cima) / vh, [a, b] = t.vista
    const entra = smoothstep(u, a - 0.4, a), esce = smoothstep(u, b, b + 0.4), o = entra * (1 - esce)
    stile(t.quadro, 'opacity', +o.toFixed(3)); t.quadro.classList.toggle('attivo', o > 0.6)
  }
  guarda.classList.toggle('visibile', libero); document.body.classList.toggle('gira', libero)
  const scritta = inCampo > 0.85 ? 'Sei a centrocampo. Trascina per guardarti intorno.' : inCampo > 0.15 ? (versoCampo ? 'Si va a centrocampo...' : 'Si torna al 61...') : 'Sei al 61. Trascina per guardarti intorno.'
  if (dove.textContent !== scritta) dove.textContent = scritta
  sciarpata(dt); suono.segui(T, morbido(inCampo), alzate, tempo, stadio.cielo.q.pioggia)
  stadio.disegna(tempo, T < 2.1 ? 0.25 : T < 3.4 ? 0.55 : 1, T > 5.2 ? 1 : 0.4, smoothstep(T, 5.25, 5.95), abbaglio)
  invito(ora)
  segui(larghezza, altezza)
  cartellino(inCampo > 0.97, larghezza, altezza)
}

// ---------- "Scorri": torna ogni volta che uno resta fermo ----------
let mosso = performance.now(), dov = -1, giriInvito = 0, fondoPagina = 0
function invito(ora) {
  const scrollY = window.scrollY
  if (Math.abs(scrollY - dov) > 2 || corsa || trascina || $('#scheda').open) { mosso = ora; dov = scrollY }
  const inizio = scrollY < vh * 0.1, fondo = scrollY > fondoPagina - vh * 0.15
  scorri.classList.toggle('visibile', !fondo && !versoCampo && ora - mosso > (inizio ? 900 : 2600))
  scorri.classList.toggle('inizio', inizio); scorri.classList.toggle('solo', inizio || guarda.classList.contains('visibile'))
  // se sotto c'e' gia' il tasto delle coreografie ci si mette sopra
  if (giriInvito++ % 15) return // misurare costa: basta ogni tanto
  fondoPagina = radice.scrollHeight - innerHeight
  const sotto = guarda.classList.contains('visibile') ? guarda : null
  scorri.style.setProperty('--su', sotto ? `${Math.round(vh - sotto.getBoundingClientRect().top)}px` : '0px')
}

// ---------- dal 61 al centro del campo e ritorno ----------
const campo = $('#campo'), dove = $('#dove')
function cambiaPosto(si) {
  versoCampo = si; guarda.classList.toggle('campo', si)
  campo.textContent = si ? 'Torna al 61' : 'Coreografie da centrocampo'
}
campo.addEventListener('click', () => cambiaPosto(!versoCampo))

// ---------- sguardo libero ----------
// col mouse ovunque. Col dito solo al 61, dopo essersi girati verso il campo, e a centrocampo: durante la salita il dito serve a scorrere
let trascina = null
addEventListener('pointerdown', e => {
  if (!attivo3d || e.target.closest('a,button,dialog') || e.button || (e.pointerType !== 'mouse' && !libero)) return
  trascina = { x: e.clientX, y: e.clientY, t: performance.now() }; giro.vx = 0
  if (e.pointerType === 'mouse') { e.preventDefault(); document.body.classList.add('trascina') }
})
addEventListener('pointermove', e => {
  if (!trascina) return
  const dx = e.clientX - trascina.x, dy = e.clientY - trascina.y, ora = performance.now(), k = 3.1 / Math.max(innerWidth, 700)
  giro.x -= dx * k; giro.vx = (-dx * k) / Math.max(0.008, (ora - trascina.t) / 1000)
  if (e.pointerType === 'mouse') giro.y = clamp(giro.y + dy * k * 0.6, -0.5, 0.75)
  trascina = { x: e.clientX, y: e.clientY, t: ora }
  if (Math.abs(giro.x) > 0.25) scorri.classList.add('imparato') // ha capito che si puo' trascinare: il consiglio non serve piu'
})
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => {
  if (trascina && performance.now() - trascina.t > 80) giro.vx = 0
  giro.vx = clamp(giro.vx, -2.5, 2.5); trascina = null; document.body.classList.remove('trascina')
})
addEventListener('keydown', e => {
  if (!attivo3d || $('#scheda').open) return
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
  const strada = [[0, 1, 3.2], [0, 1.4, 2], [0, 2.1, 2.2], [0, 2.7, 2.6], [0, 2.95, 1.6], [1, 0, 4.4], [2, 0.1, 8], [2, 1.2, 5], [2, 1.75, 1.8], [2, 2.05, 2.5], [2, 2.7, 3.4]].map(([i, u, d]) => [tappe[i].cima + u * vh, d])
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
// versione ferma: una sola inquadratura dal campo verso la curva, ridisegnata quando arrivano le immagini
function dalCampo() { const g = P.NOI.scalaSotto, b = P.punto(g, 51.5, P.pavimento(51.5) + OCCHI); pos.set(lerp(-4, b[0], 0.28), lerp(10, b[1], 0.28) - 0.92, lerp(50, b[2], 0.28)); guardaVerso(g * RAD * 0.28, lerp(0.096, 0.42, 0.28)) }
let inCoda = 0
function fotografa() {
  inCoda = 0
  if (!stadio || attivo3d) return
  stadio.alza.value = 1; stadio.nostri.alza(1); dalCampo(); stadio.camera.position.copy(pos); stadio.camera.lookAt(mira); stadio.disegna(8, 0.8, 0)
}
function adatta() {
  const canvas = $('#stadio')
  larghezza = canvas.clientWidth; altezza = canvas.clientHeight; fondoPagina = radice.scrollHeight - innerHeight
  stadio?.taglia(larghezza, altezza)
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
// il velo del caricamento (index.html) resta finche' lo stadio, la gente e le immagini non sono pronti
const avanza = p => $('#attesa')?.style.setProperty('--p', p)
async function scopri() {
  const da = performance.now(), quadri = () => new Promise(f => requestAnimationFrame(f))
  while (attivo3d && !stadio.caldo && performance.now() - da < 20000) await quadri()
  avanza(1); await quadri(); await quadri(); window.viaAttesa?.()
}
avanza(0.12)
await Promise.all(['16px "Russo One"', '16px Satisfy', '500 16px "Exo 2"', '700 16px "Exo 2"'].map(f => document.fonts.load(f))).catch(() => {})
avanza(0.25)
let adesso = Date.now(), prova = null // in sviluppo: ?ora=2026-06-01T15:00 e ?meteo=pioggia|nuvole|nebbia|sereno
if (import.meta.env.DEV) { const q = new URLSearchParams(location.search); if (q.get('ora')) adesso = Date.parse(q.get('ora')); prova = { pioggia: { nuvole: 0.95, pioggia: 0.8, nebbia: 0 }, nuvole: { nuvole: 0.6, pioggia: 0, nebbia: 0 }, nebbia: { nuvole: 0.9, pioggia: 0, nebbia: 1 }, sereno: { nuvole: 0.1, pioggia: 0, nebbia: 0 } }[q.get('meteo')] }
const tempoRoma = prova ? Promise.resolve(prova) : meteo(adesso)
try { stadio = await creaOlimpico($('#stadio'), { leggero, luce: luceDi(adesso) }); tempoRoma.then(m => m && stadio.illumina(m)); creaAgganci(); stadio.coreo.cambia = accendi; stadio.avvisa = () => { if (!attivo3d && !inCoda) inCoda = requestAnimationFrame(fotografa) } } catch (e) { console.warn('3D non disponibile, uso la versione ferma', e) }
avanza(0.5)
adatta()
if (!stadio || !attivo3d) window.viaAttesa?.()
if (attivo3d && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
if (stadio && attivo3d) { s = scrollY; T = daScroll(s); camera(T); stadio.camera.position.copy(pos); stadio.camera.lookAt(mira) } // si prepara per primo quello che si ha davanti
stadio?.prepara(avanza).then(() => { avanza(0.7); scopri(); const mostra = () => { $('#stadio').classList.add('pronto'); requestAnimationFrame(stadio.mostrato) }; if (attivo3d) requestAnimationFrame(() => requestAnimationFrame(mostra)); else { fotografa(); mostra() } })
// il calendario si chiede con calma, a stadio gia' visibile
if (stadio) setTimeout(() => prossima().then(p => p && stadio.gara(p)), 2500)
let lw = innerWidth, lh = innerHeight
addEventListener('resize', () => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 130) { lw = innerWidth; lh = innerHeight; adatta() } })
fermo.addEventListener('change', adatta)
if (import.meta.env.DEV) window.g61 = { stadio, giro, suono, resa, fissa: () => { regola = () => {} }, get T() { return T }, vai(t, c = 0) { const k = inCampo; inCampo = c; camera(t); inCampo = k; stadio.camera.position.copy(pos); stadio.camera.lookAt(mira) } }
