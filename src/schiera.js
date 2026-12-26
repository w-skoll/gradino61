// La folla vicina alla scala fatta di persone vere: ognuna delle figure di src/veri.js ripetuta piu' volte, con colori, tempi e misure diverse.
import * as THREE from 'three'
import { CHI } from '../strumenti/persone/chi.mjs'

const FANNO = ['m_idle_breathe_01', 'm_cheer_04', 'm_claphands_01', 'm_idle_neutral_01', 'm_cheer_03', 'm_cheer_01', 'm_claphands_02', 'm_idle_look_around_01', 'm_cheer_05', 'm_idle_neutral_03', 'm_claphands_01', 'm_cheer_04', 'm_idle_neutral_01', 'm_cheer_01', 'm_claphands_02', 'm_idle_breathe_01', 'm_cheer_03', 'm_claphands_01', 'm_idle_look_around_01']

// gente = [{ x, y, z, m, c, r }]: posto, matrice in metri, colore della maglia, ritardo della sciarpa (-1 = non la alza, -2 = affacciato alla balconata). presenti = persone gia' montate, da non ripetere accanto
export async function creaSchiera({ veri, scene, gente, presenti, leggero, prepara, respiro }) {
  const nomi = CHI.map(c => c.nome), usate = nomi.map(() => []); presenti.forEach(([k, x, y, z]) => usate[k].push(x, y, z))
  // a ognuno la faccia che ha i gemelli piu' lontani
  const quanti = nomi.map(() => 0)
  for (const [i, u] of gente.entries()) {
    let meglio = 0, vince = -1
    for (let s = 0; s < 7; s++) { const k = (i * 7 + s * 5) % nomi.length, l = usate[k]; let d = 99; for (let j = 0; j < l.length; j += 3) d = Math.min(d, (l[j] - u.x) ** 2 + (l[j + 1] - u.y) ** 2 + (l[j + 2] - u.z) ** 2); if (d > vince) { vince = d; meglio = k } }
    usate[meglio].push(u.x, u.y, u.z); quanti[meglio]++; const f = (i * 0.6180339) % 1, g = (i * 0.7548777) % 1, s = (i * 0.5698403) % 1
    Object.assign(u, { k: meglio, dati: [u.c[0], u.c[1], u.c[2], f, u.r, u.scuro ?? 1, g * 2 - 1, 0], sciarpa: s < 0.42 || u.r >= 0 })
  }
  const tetto = leggero ? [6, 14, 40, 90] : [12, 40, 130, 260], tutte = []
  const rete = (forma, mat, n) => { // stessi punti per tutti, matrice e colori di ognuno
    const g = new THREE.InstancedBufferGeometry(); for (const k in forma.attributes) g.setAttribute(k, forma.attributes[k]); g.setIndex(forma.index)
    const a = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 8), 8); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aChi', new THREE.InterleavedBufferAttribute(a, 4, 0)); g.setAttribute('aCome', new THREE.InterleavedBufferAttribute(a, 4, 4)); g.instanceCount = Infinity
    const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.userData.a = a; scene.add(m); tutte.push(m); return m
  }
  const nera = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), figure = []
  for (const [k, nome] of nomi.entries()) {
    const v = await veri.gregge(nome, FANNO[k]), n = q => Math.max(1, Math.min(q, quanti[k])), f = { l: v.livelli.map((g, i) => rete(g, i < 2 ? v.materiale : v.semplice, n(tetto[i]))) }
    if (v.ciuffi) f.ciuffi = rete(...v.ciuffi, n(tetto[0] + tetto[1]))
    if (v.roba) for (const c of ['sciarpa', 'cappello']) if (v.roba[c][0]) f[c] = v.roba[c].map((g, i) => rete(g, v.roba.m, n(i ? tetto[1] + tetto[2] : tetto[0])))
    f.ombra = rete(v.livelli[3], nera, n(200)); f.ombra.receiveShadow = false; f.ombra.castShadow = true; f.ombra.customDepthMaterial = v.buio; tutte.pop()
    f.l.forEach((m, i) => (m.renderOrder = i - 5)); if (f.ciuffi) f.ciuffi.renderOrder = -5; for (const c of ['sciarpa', 'cappello']) f[c]?.forEach((m, i) => (m.renderOrder = i - 5)) // prima chi e' vicino: quello che copre non si calcola
    figure.push(f); await respiro()
  }
  await prepara(scene)
  const metti = (m, u) => { if (m.count >= m.instanceMatrix.count) return false; const i = m.count++; m.instanceMatrix.array.set(u.m, i * 16); m.userData.a.array.set(u.dati, i * 8); return true }
  const manda = m => { m.visible = m.count > 0; if (!m.count) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; const a = m.userData.a; a.clearUpdateRanges(); a.addUpdateRange(0, m.count * 8); a.needsUpdate = true }
  return {
    vuota() { for (const m of tutte) m.count = 0 },
    // livello 0 = a un passo, 3 = in fondo; alta = ha gia' la sciarpa fra le mani
    aggiungi(u, livello, alta) {
      const f = figure[u.k]; u.dati[7] = livello > 1 ? 1 : 0; while (livello < 4 && !metti(f.l[livello], u)) livello++; if (livello > 3) return false
      if (livello < 2 && f.ciuffi) metti(f.ciuffi, u)
      if (livello < 3) { const m = u.sciarpa && !alta && f.sciarpa ? f.sciarpa : f.cappello; if (m) metti(m[livello ? 1 : 0], u) || metti(m[1], u) }
      return true
    },
    spedisci() { for (const m of tutte) manda(m) },
    ombre(lista) { for (const f of figure) f.ombra.count = 0; for (const u of lista) metti(figure[u.k].ombra, u); for (const f of figure) { manda(f.ombra); f.ombra.userData.quanti = f.ombra.count } },
    mostraOmbre(si) { for (const f of figure) f.ombra.visible = si && f.ombra.count > 0 },
  }
}
