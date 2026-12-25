// Dai modelli scolpiti (strumenti/grezzi, fatti da scolpisci.py) a quelli del sito (public/modelli): meno triangoli dove non si vedono,
// piu' livelli di dettaglio sugli stessi punti, tutto compresso con meshoptimizer. Uso: node strumenti/snellisci.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder as E } from 'meshoptimizer/encoder'
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier'
await Promise.all([E.ready, S.ready])

const DA = 'strumenti/grezzi/', A = 'public/modelli/'
// quota di triangoli per ogni livello, dal piu' vicino al piu' lontano
const VOLTI = /^(testa|canta)$/
const MANI = (n, giro) => (n[0] === 'p' && /^p(giu|su|pugno|cinque)$/.test(n) ? 0.3 : n === 'mio' ? 0.6 : /^[vml](giu|su|pugno)$/.test(n) ? 0.34 : [0.4, 0.12, 0.035][giro])
const lavori = {
  'gruppo.bin': n => (VOLTI.test(n) ? [0.55, 0.2, 0.05] : [0.42, 0.14, 0.04]),
  'gruppo-tel.bin': n => (VOLTI.test(n) ? [0.6, 0.24, 0.08] : [0.45, 0.16, 0.05]),
  'folla.bin': n => (n === 'mio' ? [0.5] : /^(berretto|ciuffo)$/.test(n) ? [0.28] : /^p(giu|su|pugno|cinque)$/.test(n) ? [0.22] : n[0] === 'v' ? [0.5] : n[0] === 'm' ? [0.75] : [0.62]),
  'folla-tel.bin': n => (n === 'mio' ? [0.5] : /^(berretto|ciuffo)$/.test(n) ? [0.28] : /^p(giu|su|pugno|cinque)$/.test(n) ? [0.26] : n[0] === 'v' ? [0.55] : n[0] === 'm' ? [0.75] : [0.62]),
  'giocatori.bin': n => (n === 'v' ? [0.3] : [0.4]),
}
for (const [file, quote] of Object.entries(lavori)) {
  const g = readFileSync(DA + file), b = g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength), n = new Uint32Array(b, 0, 1)[0], indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))
  const uscita = {}, pezzi = []; let qui = 0
  const scrivi = d => { const da = qui; pezzi.push(d); qui += d.length; return [da, d.length] }
  for (const [nome, [da, v, i, lungo, ob, dita = i]] of Object.entries(indice)) {
    const p = 4 + n + da, q = p + Math.ceil((v * 6) / 4) * 4, P = new Int16Array(b, p, v * 3), N = new Int8Array(b, q, v * 4), I = Uint32Array.from(lungo ? new Uint32Array(b, q + v * 4, i) : new Uint16Array(b, q + v * 4, i))
    const pos = Float32Array.from(P, x => x / 32767), att = new Float32Array(v * 4)
    for (let k = 0; k < v; k++) { for (let j = 0; j < 3; j++) att[k * 4 + j] = N[k * 4 + j] / 127; att[k * 4 + 3] = N[k * 4 + 3] }
    // ogni livello parte dal precedente; la zona (pelle, maglia, capelli...) pesa tanto: i confini di colore non si spostano
    const O = ob === undefined ? new Uint8Array(v) : new Uint8Array(b, 4 + n + ob, v), livelli = []; let parti = [I.slice(0, dita), I.slice(dita)] // corpo e mani a parte: le dita tengono piu' triangoli
    quote(nome).forEach((k, giro) => {
      parti = parti.map((prima, j) => prima.length ? S.simplifyWithAttributes(prima, pos, 3, att, 4, [0.12, 0.12, 0.12, 0.6], null, Math.floor(((j ? i - dita : dita) * (j ? MANI(nome, giro) : k)) / 3) * 3, 0.05, ['LockBorder'])[0] : prima) // il bordo fra corpo e mani resta fermo, altrimenti la manica si strappa
      const r = new Uint32Array(parti[0].length + parti[1].length); r.set(parti[0]); r.set(parti[1], parti[0].length); livelli.push(r)
    })
    // punti riordinati: prima quelli del livello piu' leggero, cosi' chi sta lontano legge poca memoria
    const nuovo = new Int32Array(v).fill(-1); let u = 0
    const ordinati = livelli.map(l => { const [m, quanti] = E.reorderMesh(l.slice(), true, false), giro = new Uint32Array(quanti); l.forEach(x => { giro[m[x]] = x }); return giro })
    for (const giro of ordinati.toReversed()) for (const x of giro) if (nuovo[x] < 0) nuovo[x] = u++
    const vp = new Int16Array(u * 4), vn = new Int8Array(u * 4)
    for (let x = 0; x < v; x++) if (nuovo[x] >= 0) { const a = nuovo[x] * 4; vp.set(P.subarray(x * 3, x * 3 + 3), a); vp[a + 3] = O[x] * 128; vn.set(N.subarray(x * 4, x * 4 + 4), a) }
    const by = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
    uscita[nome] = { v: u, p: scrivi(E.encodeVertexBuffer(by(vp), u, 8)), n: scrivi(E.encodeVertexBuffer(by(vn), u, 4)), l: livelli.map(l => { // triangoli in ordine buono per la memoria della scheda video
      const t = l.slice(); E.reorderMesh(t, true, false); const m = E.reorderMesh(l.slice(), true, false)[0], inv = new Uint32Array(m.length); l.forEach(x => { inv[m[x]] = x })
      // reorderMesh riordina i triangoli e rinumera i punti: qui si torna alla numerazione comune
      const r = l.slice(); E.reorderMesh(r, true, false); const idx = Uint16Array.from(r, x => nuovo[inv[x]])
      return [...scrivi(E.encodeIndexBuffer(by(idx), idx.length, 2)), idx.length]
    }) }
    if (u > 65535) throw new Error(nome)
  }
  let t = Buffer.from(JSON.stringify(uscita)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)])
  const f = Buffer.concat([Buffer.from(new Uint32Array([t.length]).buffer), t, ...pezzi]); writeFileSync(A + file, f)
  console.log(file, g.length >> 10, '->', f.length >> 10, 'KB, compresso', gzipSync(g).length >> 10, '->', gzipSync(f).length >> 10, 'KB |', Object.entries(uscita).map(([k, x]) => `${k} ${x.v}v ${x.l.map(l => l[2] / 3).join('/')}`).join(' | '))
}
