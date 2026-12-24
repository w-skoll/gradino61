// Misure dello Stadio Olimpico ricavate dalla pianta settori di Coni Servizi (scala presa dal campo, 105 x 68 m).
// Origine al centro del campo, +z verso la Curva Sud, -x verso Monte Mario.
export const CENTRO = 44.5           // centro degli archi di curva
export const ARCO = 62               // semiampiezza di ogni curva, in gradi
export const FILE_SOTTO = [1, 38]
export const FILE_SOPRA = [41, 75]   // 39 e 40 non esistono: c'e' il ballatoio
export const PASSO_SOTTO = 0.71, ALZATA_SOTTO = 0.33
export const PASSO_SOPRA = 0.68, ALZATA_SOPRA = 0.4
const R1 = 54.4, Y1 = 2, R41 = 83, Y41 = 15.3
// dal ballatoio alla fila 41 si sale con la stessa pendenza delle file: due alzate, il primo scalino comincia a "scala"
export const BALLATOIO = { r0: 81.2, r1: 83, y: 14.5, scala: 83 - ((15.3 - 14.5) / ALZATA_SOPRA) * PASSO_SOPRA }

export const SCALE_SOTTO = [0, 7, 21.1, 28.5, 35.3, 50]
export const SCALE_SOPRA = [3.6, 10.75, 17.8, 25, 28.5, 32.1, 39.2, 46.2, 53]
export const VOMITORI = [[4.1, 10.1], [18.4, 24.4], [32.7, 38.6], [46.8, 52.4]]
// ogni blocco d'uscita ha due porte sul ballatoio, sotto una soletta all'altezza della fila 45
export const PORTE = [0.4, 2.3], SOLETTA = 16.9
export const CANCELLO = [6.05, 7.95] // varco nella vetrata a bordo campo, davanti alla nostra scala
// scalinata interna, dal ballatoio in giu': tre rampe divise da tubolari, un pianerottolo (da 94.8 a piano), una seconda scalinata che esce all'aperto (da bocca) e arriva all'asfalto (fondo)
export const TUNNEL = { g0: 4.6, g1: 9.6, g: 7.1, corsie: [6.27, 7.93], cima: 85.2, gradini: 32, alzata: 0.17, pedata: 0.3, piano: 99.3, gradini2: 30, bocca: 103.2, fondo: 108.3 }
export function pavimentoTunnel(r) {
  const T = TUNNEL, k = Math.min(Math.max((r - T.cima) / T.pedata, 0), T.gradini)
  return BALLATOIO.y - (k + Math.min(Math.max((r - T.piano) / T.pedata, 0), T.gradini2)) * T.alzata
}
export const NOI = { scalaSotto: 7, scalaSopra: 10.75, fila: 61 }

const G = Math.PI / 180
export const raggio = f => (f < 40 ? R1 + (f - 1) * PASSO_SOTTO : R41 + (f - 41) * PASSO_SOPRA)
export const quota = f => (f < 40 ? Y1 + (f - 1) * ALZATA_SOTTO : Y41 + (f - 41) * ALZATA_SOPRA)
export const punto = (gradi, r, y) => [-r * Math.sin(gradi * G), y, CENTRO + r * Math.cos(gradi * G)]

// altezza del piano di calpestio lungo una scala
export function pavimento(r) {
  const nodi = [[50.4, 0], [53.6, Y1], [R1, Y1], [raggio(38), quota(38)], [BALLATOIO.r0, BALLATOIO.y], [BALLATOIO.scala, BALLATOIO.y], [R41, Y41], [raggio(75), quota(75)]]
  if (r <= nodi[0][0]) return nodi[0][1]
  for (let i = 1; i < nodi.length; i++) {
    const [a, ya] = nodi[i - 1], [b, yb] = nodi[i]
    if (r <= b) return ya + ((yb - ya) * (r - a)) / (b - a)
  }
  return quota(75)
}
export function filaDa(r) {
  if (r < R1) return 1
  if (r < BALLATOIO.r0) return Math.min(38, 1 + Math.floor((r - R1) / PASSO_SOTTO + 0.3))
  if (r < R41) return 40
  return 41 + Math.floor((r - R41) / PASSO_SOPRA + 0.3)
}

// dove puo' arrivare una coreografia: tutto, tranne tabellone e uscite
export function copribile(gradi, fila) {
  const a = Math.abs(gradi)
  if (fila > 50 && a < tabellone(fila)) return false
  return !(fila > 40 && fila < 45 && VOMITORI.some(([x, y]) => a > x - 0.1 && a < y + 0.1))
}

export function libero(gradi, fila) {
  const a = Math.abs(gradi), r = raggio(fila), m = r * G
  for (const s of fila < 40 ? SCALE_SOTTO : SCALE_SOPRA) {
    if (s === 3.6 && fila > 50) continue
    const mezza = s === 0 ? 1.25 : s === 28.5 ? 1.5 : 0.72
    if (Math.abs(a - s) * m < mezza) return false
  }
  if (fila > 40) {
    if (a * m < 1.25 && fila <= 50) return false
    if (fila > 50 && a < tabellone(fila)) return false
    if (fila < 45) for (const [x, y] of VOMITORI) if (a > x - 0.1 && a < y + 0.1) return false
  }
  return true
}
// l'area tabellone si allarga salendo, a gradoni
export const tabellone = fila => 5.9 + ((fila - 50) / 25) * 3

// Anello completo: curva sud, Monte Mario, curva nord, Tevere
export function anello(nCurva, nLato) {
  const s = []
  for (let i = 0; i <= nCurva; i++) s.push({ zona: 'sud', g: -ARCO + (2 * ARCO * i) / nCurva })
  for (let i = 1; i < nLato; i++) s.push({ zona: 'mario', t: 1 - (2 * i) / nLato })
  for (let i = 0; i <= nCurva; i++) s.push({ zona: 'nord', g: ARCO - (2 * ARCO * i) / nCurva })
  for (let i = 1; i < nLato; i++) s.push({ zona: 'tevere', t: -1 + (2 * i) / nLato })
  s.push(s[0])
  return s
}
export function suAnello(c, r, y) {
  if (c.zona === 'sud') return punto(c.g, r, y)
  if (c.zona === 'nord') { const p = punto(c.g, r, y); return [p[0], y, -p[2]] }
  const bordo = r * Math.sin(ARCO * G), pancia = 2 + (12 * (r - 54)) / 53
  const x = bordo + pancia * (1 - c.t * c.t)
  return [c.zona === 'mario' ? -x : x, y, c.t * (CENTRO + r * Math.cos(ARCO * G))]
}
