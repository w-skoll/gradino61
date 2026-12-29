// I calciatori: un corpo solo in divisa (Rocketbox Sports_Male_02), otto volti, e i movimenti gia' calcolati posa per posa.
// Uso: node calciatori.mjs <cartella dei .json dei corpi> <cartella degli .fbx dei movimenti> <volti...>   (prima: calciatori.py)
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { MeshoptEncoder as E } from 'meshoptimizer/encoder'
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier'
globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) }; console.warn = () => {}
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); await Promise.all([E.ready, S.ready])
const [, , CORPI, ANIM, ...VOLTI] = process.argv, leggi = n => JSON.parse(readFileSync(`${CORPI}/${n}.json`, 'utf8'))
const V = (...a) => new THREE.Vector3(...a), { celle, toni } = leggi('calciatori-toni'), N = 24
const d = leggi('Sports_Male_02'), OSSA = d.scheletro.map(b => b.n), TIENI = OSSA.filter(n => !/Finger|Eye/.test(n))
const madre = n => { while (!TIENI.includes(n)) n = OSSA[d.scheletro[OSSA.indexOf(n)].pa]; return TIENI.indexOf(n) }

const scheletro = s => { const O = {}; s.forEach(b => { const o = O[b.n] = new THREE.Bone(); o.position.fromArray(b.p); o.quaternion.fromArray(b.q); if (b.pa >= 0) O[s[b.pa].n].add(o) }); O.base.updateMatrixWorld(true); return O }
const O = scheletro(d.scheletro), RIPOSO = Object.fromEntries(OSSA.map(n => [n, O[n].matrixWorld.clone()])), INV = Object.fromEntries(OSSA.map(n => [n, RIPOSO[n].clone().invert()])), alto = d.scheletro[0].p[1] / 0.895
const matrici = nomi => { O.base.updateMatrixWorld(true); return nomi.map(n => new THREE.Matrix4().multiplyMatrices(O[n].matrixWorld, INV[n])) }

// ---------- movimenti ----------
// chi corre avanza davvero: l'avanzamento si toglie dal movimento e diventa la lunghezza del passo
const nome = x => x.replace(/\.(quaternion|position|scale)$/, '').replace('Bip01_', '').replace('Bip01', 'base')
function clip(file) {
  const b = readFileSync(`${ANIM}/${file}.max.fbx`), o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), c = o.animations[0], mx = new THREE.AnimationMixer(o); mx.clipAction(c).play()
  const ossa = []; o.traverse(x => x.isBone && O[nome(x.name)] && ossa.push([x, O[nome(x.name)]])); const p = V(), q = new THREE.Quaternion(), s = V()
  const base = ossa.find(([, a]) => a === O.base)[0], via = [0, c.duration - 1e-3].map(t => { mx.setTime(t); o.updateMatrixWorld(true); return V().setFromMatrixPosition(base.matrixWorld).multiplyScalar(0.01) }), strada = via[1].sub(via[0]).setY(0)
  return { dura: c.duration, strada, posa(t) { // t da 0 a 1
    t = ((t % 1) + 1) % 1
    mx.setTime(Math.min(c.duration - 1e-3, t * c.duration)); o.updateMatrixWorld(true)
    for (const [da, a] of ossa) if (a === O.base) { da.matrixWorld.decompose(p, q, s); a.quaternion.copy(q); a.position.copy(p).multiplyScalar(0.01); a.position.y *= alto; a.position.addScaledVector(strada, -t) } else a.quaternion.copy(da.quaternion)
    O.base.updateMatrixWorld(true)
  } }
}
const dove = n => V().setFromMatrixPosition(O[n].matrixWorld)
const giraMondo = (o, asse, a) => { const w = o.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(asse, a)); o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w)); O.base.updateMatrixWorld(true) }
const X = V(1, 0, 0), Y = V(0, 1, 0), fogli = [], passi = []
const corpoPunti = [...new Set(d.tri[d.mats.indexOf('body')])].filter(i => d.pos[i * 3 + 1] < 0.25)
const suola = () => { const m = matrici(OSSA), v = V(), t = V(); let y = 9; for (const i of corpoPunti) { v.set(0, 0, 0); for (let w = 0; w < 4; w++) if (d.sw[i * 4 + w]) v.addScaledVector(t.fromArray(d.pos, i * 3).applyMatrix4(m[d.si[i * 4 + w]]), d.sw[i * 4 + w]); y = Math.min(y, v.y) } return y }
function ciclo(posa, dura) { // terra: la suola piu' bassa del ciclo sta a zero; fermo al centro
  let giu = 9, cx = 0, cz = 0; for (let i = 0; i < N; i++) { posa(i / N); giu = Math.min(giu, suola()); cx += O.base.position.x / N; cz += O.base.position.z / N }
  for (let i = 0; i < N; i++) { posa(i / N); O.base.position.x -= cx; O.base.position.z -= cz; O.base.position.y -= giu; fogli.push(matrici(TIENI)) }
}
{ const f = clip('m_idle_neutral_01'), T = Math.min(4, f.dura) / f.dura; ciclo(t => { // fermo: quattro secondi, e la fine sfuma nell'inizio
  const k = Math.max(0, (t - 0.75) * 4); f.posa(t * T * 0.8); if (!k) return
  const da = OSSA.map(n => O[n].quaternion.clone()), p = O.base.position.clone(); f.posa(0); OSSA.forEach((n, i) => { const q = O[n].quaternion.clone(); O[n].quaternion.copy(da[i].slerp(q, k)) }); O.base.position.lerpVectors(p, O.base.position.clone(), k); O.base.updateMatrixWorld(true) }); passi.push(0); console.log('fermo', f.dura.toFixed(1)) }
let corsa
for (const n of ['m_walk_neutral_01', 'm_run_slow_01', 'm_run_fast_01']) {
  const f = clip(n); let m = -9, t0 = 0
  for (let i = 0; i < 96; i++) { f.posa(i / 96); const l = dove('L_Foot'), r = dove('R_Foot'); if (l.z - r.z > m) { m = l.z - r.z; t0 = i / 96 } } // tutti i passi cominciano col piede sinistro avanti
  passi.push(+f.strada.z.toFixed(3)); ciclo(t => f.posa(t + t0), f.dura); console.log(n, 'dura', f.dura.toFixed(2), 'strada', f.strada.toArray().map(x => x.toFixed(2)).join(), 'velocita', (f.strada.z / f.dura).toFixed(2), 'parte da', t0.toFixed(2))
  if (n === 'm_run_slow_01') corsa = t => f.posa(t + t0)
}
// il calcio: piede sinistro a terra, la destra parte dal pallone e accompagna; comincia nel momento in cui la palla se ne va
{ const s = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
  ciclo(t => { corsa(0.12); const q = new THREE.Quaternion(), su = s(t, 0, 0.4) - 0.75 * s(t, 0.55, 1), verso = (o, a) => { const g = V().setFromMatrixPosition(o.children.find(c => /Calf|Foot/.test(Object.keys(O).find(k => O[k] === c))).matrixWorld).sub(V().setFromMatrixPosition(o.matrixWorld)); giraMondo(o, X, -(a - Math.atan2(g.z, -g.y))) }
    giraMondo(O.Spine1, X, -0.22 * su); giraMondo(O.Spine2, Y, 0.3 * su); verso(O.R_Thigh, 0.25 + 1.0 * su); verso(O.R_Calf, 0.1 + 0.95 * su - 0.35 * s(t, 0.6, 1)); giraMondo(O.R_Foot, X, 0.35 * su); giraMondo(O.L_UpperArm, X, -0.7 * su); giraMondo(O.R_UpperArm, X, 0.6 * su) }) }
const NC = fogli.length / N, foglio = new Uint16Array(fogli.length * TIENI.length * 12); fogli.forEach((m, r) => m.forEach((x, b) => { for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) foglio[(r * TIENI.length + b) * 12 + k * 4 + c] = THREE.DataUtils.toHalfFloat(x.elements[c * 4 + k]) }))

// ---------- forme ----------
// mani appena chiuse: le dita si piegano una volta per tutte, poi seguono la mano
corsa(0.3); const mani = {}; for (const l of ['L', 'R']) { const h = RIPOSO[l + '_Hand'].clone().multiply(O[l + '_Hand'].matrixWorld.clone().invert()); for (const n of OSSA) if (n.startsWith(l + '_Finger')) mani[OSSA.indexOf(n)] = h.clone().multiply(O[n].matrixWorld).multiply(INV[n]) }
const by = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), q16 = (x, k) => Math.max(-32767, Math.min(32767, Math.round(x * k)))
const jb = d.mats.indexOf('body'), jt = d.mats.indexOf('head'), collo = V().setFromMatrixPosition(RIPOSO.Neck)
const corpoTri = d.tri[jb], corpoV = [...new Set(corpoTri)], pc = i => V().fromArray(d.pos, i * 3), nc = i => V().fromArray(d.nor, i * 3), attorno = corpoV.filter(i => d.pos[i * 3 + 1] > collo.y - 0.22 && Math.abs(d.pos[i * 3]) < 0.28)
const fondo = Math.min(...d.tri[jt].map(i => d.pos[i * 3 + 1])) - collo.y
for (const tel of [false, true]) {
  const pezzi = []; let qui = 0; const scrivi = a => { const da = qui; pezzi.push(a); qui += a.length; return [da, a.length] }, vert = (a, n, p) => scrivi(E.encodeVertexBuffer(by(a), n, p))
  const forma = (c, tri, uvDi, quote, sposta) => {
    const n = c.pos.length / 3, pos = [], nor = [], uv = [], v = V(), t = V()
    for (let i = 0; i < n; i++) {
      v.fromArray(c.pos, i * 3); let m = null; const w = V(); let quanto = 0; for (let k = 0; k < 4; k++) if (mani[c.si[i * 4 + k]] && c.sw[i * 4 + k] > 0) { m = 1; w.addScaledVector(t.copy(v).applyMatrix4(mani[c.si[i * 4 + k]]), c.sw[i * 4 + k]); quanto += c.sw[i * 4 + k] }
      if (m) v.multiplyScalar(1 - quanto).add(w); sposta?.(v, i); pos.push(v.x, v.y, v.z); nor.push(...c.nor.slice(i * 3, i * 3 + 3)); uv.push(...uvDi(c.uv[i * 2], c.uv[i * 2 + 1]))
    }
    const att = []; for (let i = 0; i < n; i++) att.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1])
    let liste = quote.map(([k, err]) => k >= 1 ? Uint32Array.from(tri) : S.simplifyWithAttributes(Uint32Array.from(tri), Float32Array.from(pos), 3, Float32Array.from(att), 5, [.03, .03, .03, .5, .5], null, Math.floor(tri.length * k / 3) * 3, err, [])[0])
    const nuovo = new Int32Array(n).fill(-1); let u = 0; for (const l of liste) for (const x of l) if (nuovo[x] < 0) nuovo[x] = u++
    const P = new Int16Array(u * 4), Nn = new Int8Array(u * 4), T = new Uint16Array(u * 2), I = new Uint8Array(u * 4), W = new Uint8Array(u * 4)
    for (let i = 0; i < n; i++) { const j = nuovo[i]; if (j < 0) continue; for (let k = 0; k < 3; k++) { P[j * 4 + k] = q16(pos[i * 3 + k], 8191 / 2.2); Nn[j * 4 + k] = Math.round(Math.max(-1, Math.min(1, nor[i * 3 + k])) * 127) } T[j * 2] = Math.round(uv[i * 2] * 65535); T[j * 2 + 1] = Math.round(uv[i * 2 + 1] * 65535)
      const s = {}; for (let k = 0; k < 4; k++) if (c.sw[i * 4 + k]) { const b = madre(OSSA[c.si[i * 4 + k]]); s[b] = (s[b] || 0) + c.sw[i * 4 + k] } const l = Object.entries(s).sort((a, b) => b[1] - a[1]); let r = 255; for (let k = l.length - 1; k >= 0; k--) { const x = k ? Math.round(l[k][1] * 255) : r; I[j * 4 + k] = +l[k][0]; W[j * 4 + k] = x; r -= x } }
    return { v: u, p: vert(P, u, 8), n: vert(Nn, u, 4), t: vert(T, u, 4), si: vert(I, u, 4), sw: vert(W, u, 4), l: liste.map(l => { const i = Uint16Array.from(l, x => nuovo[x]); return [...scrivi(E.encodeIndexBuffer(by(i), i.length, 2)), i.length] }) }
  }
  const indice = { ossa: TIENI.length, n: N, clip: NC, passi, collo: +collo.y.toFixed(3), foglio: scrivi(by(foglio)), corpo: forma(d, corpoTri, (u, v) => [Math.min(.9995, Math.max(.0005, u)) / 2, 1 - (1 - Math.min(.9995, Math.max(.0005, v))) * 2 / 3], tel ? [[.5, .02], [.16, .08]] : [[1, 0], [.25, .05]]), volti: [] }
  VOLTI.forEach((n, q) => {
    const c = leggi(n); if (c.scheletro.map(b => b.n).join() !== OSSA.join()) throw new Error('ossa diverse: ' + n)
    const suo = V().setFromMatrixPosition(scheletro(c.scheletro).Neck.matrixWorld), dx = V().subVectors(collo, suo), [cx, cy] = celle[q]; let dentro = 0
    const tri = c.tri[c.mats.indexOf('head')].filter((_, i, l) => { const s = i - i % 3; return [0, 1, 2].some(k => c.pos[l[s + k] * 3 + 1] - suo.y > fondo - 0.005) })
    const usati = new Set(tri)
    indice.volti.push({ tono: toni[n], ...forma(c, tri, (u, v) => [(cx + Math.min(.998, Math.max(.002, u)) * 512) / 2048, 1 - (cy + (1 - Math.min(.998, Math.max(.002, v))) * 512) / 1536], tel ? [[.42, .02], [.12, .1]] : [[.7, .01], [.2, .06]], (v, i) => { // sotto il colletto la pelle resta dentro la maglia
      v.add(dx); if (!usati.has(i) || v.y > collo.y + 0.03) return
      let m = 9, k = -1; for (const j of attorno) { const e = pc(j).distanceToSquared(v); if (e < m) { m = e; k = j } } const nn = nc(k), s = v.clone().sub(pc(k)).dot(nn); if (m < 0.0036 && s > -0.012) { v.addScaledVector(nn, -(s + 0.012)); dentro++ }
    }) }); if (!tel) console.log(n, 'triangoli', indice.volti[q].l.map(x => x[2] / 3).join('/'), 'spinti dentro', dentro, 'spostato', dx.toArray().map(x => x.toFixed(3)).join())
  })
  let t = Buffer.from(JSON.stringify(indice)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]); const f = Buffer.concat([Buffer.from(new Uint32Array([t.length]).buffer), t, ...pezzi])
  writeFileSync(`public/persone/calciatori${tel ? '-tel' : ''}.bin`, f); console.log(tel ? 'telefono' : 'computer', f.length >> 10, 'KB; corpo', indice.corpo.l.map(x => x[2] / 3).join('/'), 'passi', passi.join())
}
