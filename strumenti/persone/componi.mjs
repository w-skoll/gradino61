// Mette insieme le persone vere: corpo a due livelli, cappellino e sciarpa su misura, movimenti che girano in tondo, la mano di chi sale.
// Uso: node strumenti/persone/componi.mjs <cartella dei .json dei corpi> <cartella dei .json dei movimenti>
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { MeshoptEncoder as E } from 'meshoptimizer/encoder'
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier'
import { calotta, sottoIlCappello, cappellino, sciarpa } from './indossa.mjs'
import { CHI, MOTI, BRACCIO } from './chi.mjs'
await Promise.all([E.ready, S.ready])
const [, , CORPI, MOTO] = process.argv, A = 'public/persone/', ESP = ['aa', 'oo', 'ride', 'cigli', 'chiude']
const by = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), q16 = (x, k) => Math.max(-32767, Math.min(32767, Math.round(x * k)))
// punti al quarto di millimetro, immagini a 13 bit, facce a 10: di piu' non si vede e il file pesa (src/veri.js usa gli stessi numeri)
const breve = n => n.replace('_Adult_', '').replace('Female', 'd').replace('Male', 'u')
// una immagine sola: corpo a sinistra, testa a destra
const inAtlante = (d, jt) => { const testa = new Set(d.tri[jt]), uv = d.uv.slice(); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = Math.min(.9995, Math.max(.0005, uv[i * 2])) * .5 + (testa.has(i) ? .5 : 0); uv[i * 2 + 1] = Math.min(1, Math.max(0, uv[i * 2 + 1])) } return uv }

for (const tel of [false, true]) {
  const pezzi = [], indice = { gente: {}, moti: {} }; let qui = 0
  const scrivi = d => { const da = qui; pezzi.push(d); qui += d.length; return [da, d.length] }
  const vert = (a, n, passo) => scrivi(E.encodeVertexBuffer(by(a), n, passo))
  // triangoli in ordine buono per la scheda video, punti rinumerati in ordine d'uso
  function chiudi(n, liste) {
    const nuovo = new Int32Array(n).fill(-1); let u = 0
    liste = liste.map(l => { const r = Uint32Array.from(l); if (!r.length) return r; const [m] = E.reorderMesh(r, true, false), inv = new Map(); l.forEach(x => inv.set(m[x], x)); return r.map(x => inv.get(x)) })
    for (const l of liste) for (const x of l) if (nuovo[x] < 0) nuovo[x] = u++
    return { u, nuovo, idx: liste.map(l => { const i = Uint16Array.from(l, x => nuovo[x]); return i.length ? [...scrivi(E.encodeIndexBuffer(by(i), i.length, 2)), i.length] : null }) }
  }
  const riduci = (idx, pos, att, passo, pesi, k, err = .02) => k >= 1 ? Uint32Array.from(idx) : S.simplifyWithAttributes(Uint32Array.from(idx), Float32Array.from(pos), 3, Float32Array.from(att), passo, pesi, null, Math.floor(idx.length * k / 3) * 3, err, ['LockBorder'])[0]
  const punti = (n, nuovo, u, { pos, nor, uv }) => {
    const p = new Int16Array(u * 4), o = new Int8Array(u * 4), t = new Uint16Array(u * 2)
    for (let i = 0; i < n; i++) { const j = nuovo[i]; if (j < 0) continue; for (let c = 0; c < 3; c++) { p[j * 4 + c] = q16(pos[i * 3 + c], 8191 / 2.2); o[j * 4 + c] = Math.round(Math.max(-1, Math.min(1, nor[i * 3 + c])) * 127) } t[j * 2] = Math.round(uv[i * 2] * 8191); t[j * 2 + 1] = Math.round(uv[i * 2 + 1] * 8191) }
    return { p: vert(p, u, 8), n: vert(o, u, 4), t: vert(t, u, 4) }
  }
  const ossatura = d => { // posa di riposo
    const O = d.scheletro.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.p); o.quaternion.fromArray(b.q); return o }); d.scheletro.forEach((b, j) => b.pa >= 0 && O[b.pa].add(O[j])); O[0].updateMatrixWorld(true)
    return n => new THREE.Vector3().setFromMatrixPosition(O.find(o => o.name === n).matrixWorld)
  }
  const leggi = n => JSON.parse(readFileSync(`${CORPI}/${n}.json`, 'utf8'))
  let nomi
  for (const [i, c] of CHI.entries()) {
    const d = leggi(c.nome), jt = d.mats.indexOf('head'), jb = d.mats.indexOf('body'), jo = d.mats.indexOf('opacity'), N = d.pos.length / 3, dove = ossatura(d), oy = dove('LEye').y, collo = dove('Neck'), ossa = d.scheletro.map(b => b.n)
    nomi ??= { ossa, padri: d.scheletro.map(b => b.pa) }; if (nomi.ossa.join() !== ossa.join()) throw new Error('ossa diverse: ' + c.nome)
    if (c.cappello && jo >= 0) { const l = d.tri[jo]; d.tri[jo] = l.filter((_, q) => { const s = q - q % 3; return ![0, 1, 2].some(w => d.pos[l[s + w] * 3 + 1] > oy + .03) }) } // ciuffi finti sotto il cappello: via
    // cappellino e sciarpa, cuciti sulle misure di questa persona: una forma sola
    const roba = { pos: [], nor: [], uv: [], osso: [], idx: [], poco: [] }, tutti = d.tri.flat()
    const indossa = (g, osso, uv, k) => { const da = roba.pos.length / 3, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, P = [...p.array], T = []; for (let j = 0; j < p.count; j++) T.push(...uv(t.getX(j), t.getY(j))); const I = riduci([...g.index.array], P, T, 2, [.35, .35], tel ? k * .55 : k); roba.pos.push(...P); roba.nor.push(...n.array); roba.uv.push(...T); for (let j = 0; j < p.count; j++) roba.osso.push(ossa.indexOf(osso)); for (const x of I) roba.idx.push(x + da); for (const x of S.simplifyWithAttributes(Uint32Array.from(I), Float32Array.from(P), 3, Float32Array.from(T), 2, [.12, .12], null, Math.floor(I.length * .13 / 3) * 3, .3, [])[0]) roba.poco.push(x + da) } // poco = da lontano
    if (c.sciarpa) indossa(sciarpa(d.pos, tutti, collo, i + 1), 'Spine2', (u, v) => [u, (c.sciarpa > 0 ? .75 : .5) + .004 + v * .242], .7)
    if (c.cappello) {
      const testa = [...new Set([...d.tri[jt], ...(jo >= 0 ? d.tri[jo] : [])])].filter(q => d.pos[q * 3 + 1] > oy - .02), k = calotta(d.pos, [...new Set(d.tri[jt])].filter(q => d.pos[q * 3 + 1] > oy - .02), oy), { corpo, logo } = cappellino(k, c.cappello); sottoIlCappello(d.pos, testa, k)
      indossa(corpo, 'Head', (u, v) => [.55 + (u % 1) * .4, .05 + (v % 1) * .4], .75); indossa(logo, 'Head', (u, v) => [.01 + u * .386, .03 + v * .3125], 1)
    }
    const uv = inAtlante(d, jt), att = []; for (let j = 0; j < N; j++) att.push(d.nor[j * 3], d.nor[j * 3 + 1], d.nor[j * 3 + 2], uv[j * 2], uv[j * 2 + 1])
    const pesi = [.05, .05, .05, .6, .6], unire = (kb, kt, err) => [...riduci(d.tri[jb], d.pos, att, 5, err ? pesi.map(x => x * .4) : pesi, kb, err), ...riduci(d.tri[jt], d.pos, att, 5, err ? pesi.map(x => x * .4) : pesi, kt, err)]
    const { u, nuovo, idx } = chiudi(N, [unire(tel ? .5 : 1, tel ? .6 : 1), jo >= 0 ? d.tri[jo] : [], unire(tel ? .13 : .18, tel ? .09 : .14), unire(tel ? .24 : .4, tel ? .22 : .4), unire(.05, .035, .12)])
    const si = new Uint8Array(u * 4), sw = new Uint8Array(u * 4), mo = ESP.map(() => new Int16Array(u * 4))
    for (let j = 0; j < N; j++) { const a = nuovo[j]; if (a < 0) continue; let r = 255; for (let w = 3; w >= 0; w--) { si[a * 4 + w] = d.sw[j * 4 + w] ? d.si[j * 4 + w] : 0; const x = w ? Math.round(d.sw[j * 4 + w] * 255) : r; sw[a * 4 + w] = x; r -= x } ESP.forEach((m, e) => { for (let w = 0; w < 3; w++) mo[e][a * 4 + w] = q16(d.mo[m][j * 3 + w], 1023 / .08) }) }
    const so = new Int16Array(ossa.length * 8); d.scheletro.forEach((b, j) => { b.p.forEach((x, w) => { so[j * 8 + w] = q16(x, 32767 / 1.2) }); b.q.forEach((x, w) => { so[j * 8 + 4 + w] = q16(x, 32767) }) })
    const voce = { v: u, ...punti(N, nuovo, u, { pos: d.pos, nor: d.nor, uv }), si: vert(si, u, 4), sw: vert(sw, u, 4), mo: mo.map(m => vert(m, u, 8)), l: idx, so: vert(so, ossa.length, 16), collo: +collo.y.toFixed(3), foto: breve(c.nome), ciuffi: jo >= 0 }
    if (roba.idx.length) { const n = roba.pos.length / 3, r = chiudi(n, [roba.idx, roba.poco]), o = new Uint8Array(r.u * 4); r.nuovo.forEach((j, q) => { if (j >= 0) o[j * 4] = roba.osso[q] }); voce.roba = { v: r.u, ...punti(n, r.nuovo, r.u, roba), o: vert(o, r.u, 4), l: r.idx } }
    indice.gente[c.nome] = voce
    if (!tel) console.log(i, c.nome, u, 'punti', idx.map(x => x ? x[2] / 3 : 0).join('/'), 'triangoli; indosso', voce.roba ? voce.roba.l.map(x => x[2] / 3).join('/') : 0)
  }
  { // la mano di chi sale: avambraccio e mano destra, palmo nell'origine, dita verso +y, palmo verso +z
    const d = leggi(BRACCIO), jb = d.mats.indexOf('body'), dove = ossatura(d), ossa = d.scheletro.map(b => b.n), polso = dove('R_Hand'), gomito = dove('R_Forearm'), f = dove('R_Finger2').sub(polso).normalize(), w = dove('R_Finger4').sub(dove('R_Finger1')), n = f.clone().cross(w).normalize(), x = f.clone().cross(n), M = new THREE.Matrix4().makeBasis(x, f, n)
    const centro = polso.clone().addScaledVector(f, .085).addScaledVector(n, .018); M.setPosition(centro).invert()
    const dentro = d.pos.map((_, i) => 0).slice(0, d.pos.length / 3).map((_, i) => new THREE.Vector3().fromArray(d.pos, i * 3).sub(gomito).dot(f) > -.22 && d.pos[i * 3] < 0)
    const t = d.tri[jb].filter((_, q, l) => { const s = q - q % 3; return dentro[l[s]] && dentro[l[s + 1]] && dentro[l[s + 2]] && [0, 1, 2].some(k => /^R_(Forearm|Hand|Finger|UpperArm)/.test(ossa[d.si[l[s + k] * 4]])) })
    const pos = [], nor = []; for (let i = 0; i < d.pos.length / 3; i++) { pos.push(...new THREE.Vector3().fromArray(d.pos, i * 3).applyMatrix4(M).toArray()); nor.push(...new THREE.Vector3().fromArray(d.nor, i * 3).transformDirection(M).toArray()) }
    const N = pos.length / 3, { u, nuovo, idx } = chiudi(N, [t]); indice.mano = { v: u, ...punti(N, nuovo, u, { pos, nor, uv: inAtlante(d, d.mats.indexOf('head')) }), l: idx, foto: breve(BRACCIO) }
    if (!tel) console.log('mano', u, 'punti', t.length / 3, 'triangoli, pollice', new THREE.Vector3().copy(dove('R_Finger02')).applyMatrix4(M).toArray().map(v => v.toFixed(2)).join())
  }
  for (const m of MOTI) { // ogni movimento finisce dove comincia: l'ultimo secondo sfuma nel primo
    const d = JSON.parse(readFileSync(`${MOTO}/${m}.json`, 'utf8')), F = Math.min(d.fps, d.n >> 2), n = Math.min(d.n - F, d.fps * 8), a = new THREE.Quaternion(), b = new THREE.Quaternion(), ossa = {}
    for (const [k, { q, p }] of Object.entries(d.ossa)) {
      const o = new Int16Array(n * 4); let ferma = true
      for (let i = 0; i < n; i++) { a.fromArray(q, i * 4); if (i < F) { b.fromArray(q, (n + i) * 4); a.copy(b.slerp(a, (i + 1) / (F + 1))) } if (i && a.x * o[i * 4 - 4] + a.y * o[i * 4 - 3] + a.z * o[i * 4 - 2] + a.w * o[i * 4 - 1] < 0) a.set(-a.x, -a.y, -a.z, -a.w); a.toArray().forEach((x, w) => { o[i * 4 + w] = q16(x, 2047) }); if (i && [0, 1, 2, 3].some(w => Math.abs(o[i * 4 + w] - o[w]) > 8)) ferma = false }
      ossa[k] = [ferma ? 1 : n, vert(ferma ? o.slice(0, 4) : o, ferma ? 1 : n, 8)]
      if (p) { const mx = [0, 1, 2].map(w => { let s = 0; for (let i = 0; i < n; i++) s += p[i * 3 + w]; return s / n }), r = new Int16Array(n * 4); for (let i = 0; i < n; i++) for (let w = 0; w < 3; w++) { let x = p[i * 3 + w]; if (i < F) { const e = (i + 1) / (F + 1); x = p[(n + i) * 3 + w] * (1 - e) + x * e } r[i * 4 + w] = q16(w === 1 ? x : (x - mx[w]) * .6, 20000) } ossa[k].push(vert(r, n, 8)) }
    }
    indice.moti[m] = { n, fps: d.fps, ossa }
  }
  Object.assign(indice, nomi)
  let t = Buffer.from(JSON.stringify(indice)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)])
  const f = Buffer.concat([Buffer.from(new Uint32Array([t.length]).buffer), t, ...pezzi]); writeFileSync(A + `persone${tel ? '-tel' : ''}.bin`, f); console.log(tel ? 'telefono' : 'computer', f.length >> 10, 'KB, indice', t.length >> 10)
}
