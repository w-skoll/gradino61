// Cappellino, sciarpa e stampe: costruiti sulle misure di ogni persona (posa di riposo, metri)
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { lerp, clamp, smoothstep } = THREE.MathUtils
const sup = (nu, nv, f, uv) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, q = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = q.getX(i), b = q.getY(i), k = f(a, b); p.setXYZ(i, k.x, k.y, k.z); if (uv) q.setXY(i, ...uv(a, b)) } g.computeVertexNormals(); return g }
const chiudi = (g, nu, nv) => { const n = g.attributes.normal, r = nu + 1; for (let j = 0; j <= nv; j++) { const a = j * r, b = a + nu, m = v3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z) } return g }
const rum = (() => { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return s - Math.floor(s) }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), w) - .5 } })()

export function calotta(pos, testa, oy) { // cranio sopra le sopracciglia, capelli compresi ma senza i ciuffi piu' lontani
  const X = [], Z = []; let cima = 0
  for (const i of testa) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (y > oy + .035 && y < oy + .085) { X.push(Math.abs(x)); Z.push(z) } if (y > cima) cima = y }
  X.sort((a, b) => a - b); Z.sort((a, b) => a - b); const p = (l, k) => l[Math.floor((l.length - 1) * k)], z0 = p(Z, .03), z1 = Z.at(-1)
  return { oy, rx: clamp(p(X, .97) + .005, .08, .094), rz: clamp((z1 - z0) / 2 + .005, .095, .116), z: (z0 + z1) / 2, cima: Math.min(cima, oy + .128) }
}
export function sottoIlCappello(pos, testa, c) { // i capelli restano dentro
  for (const i of testa) { const y = pos[i * 3 + 1], h = (y - (c.oy + .03)) / (c.cima - c.oy - .03); if (h < .1) continue; const k = clamp(h, 0, 1), r = Math.pow(Math.max(0, 1 - k ** 2.6), 1 / 2.6) * .965, x = pos[i * 3] / c.rx, z = (pos[i * 3 + 2] - c.z) / c.rz, d = Math.hypot(x, z), lim = Math.max(.02, h < 0 ? .99 : r); if (d > lim && (h > .06 || pos[i * 3 + 2] < c.z + .04)) { const f = lerp(1, lim / d, h < .1 ? clamp((h + .25) / .35, 0, 1) : 1); pos[i * 3] *= f; pos[i * 3 + 2] = c.z + (pos[i * 3 + 2] - c.z) * f } if (y > c.cima - .002) pos[i * 3 + 1] = c.cima - .002 }
}
export function cappellino(c, giro) { // sei spicchi, visiera curva con lo spessore, bottone
  const base = c.oy + .036, H = c.cima - base + .012, g = []
  const cr = (a, t, fuori = 0) => { const th = a * Math.PI * 2, h = Math.sin(t * Math.PI / 2), r = Math.pow(Math.max(0, 1 - h ** 2.5), 1 / 2.3), sp = Math.abs(((a * 6 + .5) % 1) - .5) * 2, piega = .0016 * (1 - Math.min(1, sp / .06)) * (h < .96 ? 1 : 0), R = 1 + (fuori - piega) / .09, s = Math.sin(th), k = Math.cos(th); return v3(s * c.rx * r * R * 1.035, base + h * H * (1 + fuori * 5) - (k < 0 ? .008 * k * k * (1 - h)  : 0), c.z + k * c.rz * r * R * 1.03) }
  // dietro: apertura ad arco e cinturino
  const arco = a => { const x = ((((a + .5) % 1) + 1) % 1 - .5) * 6.2832, d = Math.abs(Math.abs(x) - Math.PI) / .5; return d < 1 ? .36 * Math.pow(1 - d * d, .5) : 0 }
  g.push(sup(20, 2, (a, b) => cr(.5 + lerp(-.088, .088, a), lerp(.005, .1, b), .0004), (a, b) => [a, b * .1])); g.push(sup(20, 2, (a, b) => cr(.5 + lerp(.088, -.088, a), lerp(.005, .1, b), -.001), (a, b) => [a, b * .1]))
  const CU = 96, CV = 18; g.push(chiudi(sup(CU, CV, (a, b) => cr(a + .5, lerp(arco(a + .5), 1, b)), (a, b) => [a * 6, b * 1.4]), CU, CV))
  // interno scuro e bordo
  g.push(sup(72, 2, (a, b) => { const p = cr(1 - a, arco(1 - a)); return v3(p.x * lerp(.965, 1, b), p.y - .001 + b * .001, c.z + (p.z - c.z) * lerp(.965, 1, b)) }))
  // visiera: sopra, sotto e bordo spesso
  const vis = (a, t, sotto) => { const k = lerp(-1.02, 1.02, a), q = cr(k / 6.2832, 0), lun = .074 * Math.pow(Math.max(0, Math.cos(k * 1.42)), .55), x = q.x * (1 + t * .1), curva = Math.pow(Math.abs(x) / .085, 2); return v3(x, q.y + .004 - t * .013 - curva * .024 * (.25 + .75 * t) - sotto * .0032, q.z + lun * t - .003 * (1 - t)) }
  const V = 26, W = 8
  g.push(sup(V, W, (a, b) => vis(a, 1 - b, 0), (a, b) => [a * 3, b])); g.push(sup(V, W, (a, b) => vis(a, b, 1), (a, b) => [a * 3, b])); g.push(sup(V, 1, (a, b) => vis(a, 1, 1 - b), (a, b) => [a * 3, b * .05]))
  g.push(new THREE.SphereGeometry(.0085, 12, 6).scale(1, .55, 1).translate(0, base + H + .001, c.z))
  const logo = sup(24, 10, (a, b) => { const p = cr(lerp(-.125, .125, a), lerp(.13, .56, b), .0012); return p })
  const mt = new THREE.Matrix4().makeTranslation(0, base, c.z).multiply(new THREE.Matrix4().makeRotationX(giro < 0 ? -.1 : -.05)).multiply(new THREE.Matrix4().makeRotationY(giro < 0 ? Math.PI : 0)).multiply(new THREE.Matrix4().makeTranslation(0, -base, -c.z))
  const corpo = mergeGeometries(g); corpo.applyMatrix4(mt); logo.applyMatrix4(mt); return { corpo, logo }
}
// quanto sporge il corpo a una certa altezza e direzione
export function sagoma(pos, idx, y0, y1, zc, spicchi = 32, passi = 24) {
  const R = Array.from({ length: passi }, () => new Float32Array(spicchi)), p = v3(), T = [v3(), v3(), v3()]
  for (let t = 0; t < idx.length; t += 3) { for (let k = 0; k < 3; k++) T[k].fromArray(pos, idx[t + k] * 3); if (Math.max(T[0].y, T[1].y, T[2].y) < y0 - .02 || Math.min(T[0].y, T[1].y, T[2].y) > y1 + .02 || Math.abs(T[0].x) > .23) continue
    for (let u = 0; u <= 4; u++) for (let w = 0; w <= 4 - u; w++) { p.set(0, 0, 0).addScaledVector(T[0], u / 4).addScaledVector(T[1], w / 4).addScaledVector(T[2], (4 - u - w) / 4); const j = Math.floor((p.y - y0) / (y1 - y0) * passi), a = Math.floor(((Math.atan2(p.x, p.z - zc) / 6.28318 + 1) % 1) * spicchi) % spicchi; if (j < 0 || j >= passi) continue; const r = Math.hypot(p.x, p.z - zc); if (r > R[j][a]) R[j][a] = r } }
  for (let g = 0; g < 2; g++) for (const r of R) for (let a = 0; a < spicchi; a++) if (!r[a]) r[a] = Math.max(r[(a + 1) % spicchi], r[(a + spicchi - 1) % spicchi])
  return (y, a) => { const j = clamp((y - y0) / (y1 - y0) * passi - .5, 0, passi - 1.001), s = ((a / 6.28318 % 1) + 1) % 1 * spicchi - .5, j0 = Math.floor(j), a0 = Math.floor(s), f = (q, w) => R[q][((w % spicchi) + spicchi) % spicchi]; return lerp(lerp(f(j0, a0), f(j0, a0 + 1), s - a0), lerp(f(j0 + 1, a0), f(j0 + 1, a0 + 1), s - a0), j - j0) }
}
// altezza delle spalle e del colletto attorno al collo: per direzione e distanza dall'asse
function spalle(pos, idx, zc, y0, y1) {
  const A = 32, Rn = 12, Q = new Float32Array(A * Rn).fill(-1), T = [v3(), v3(), v3()], p = v3()
  for (let t = 0; t < idx.length; t += 3) { for (let k = 0; k < 3; k++) T[k].fromArray(pos, idx[t + k] * 3); if (Math.min(T[0].y, T[1].y, T[2].y) > y1 || Math.max(T[0].y, T[1].y, T[2].y) < y0) continue
    for (let u = 0; u <= 5; u++) for (let w = 0; w <= 5 - u; w++) { p.set(0, 0, 0).addScaledVector(T[0], u / 5).addScaledVector(T[1], w / 5).addScaledVector(T[2], (5 - u - w) / 5); const r = Math.floor(Math.hypot(p.x, p.z - zc) / .015), a = Math.floor(((Math.atan2(p.x, p.z - zc) / 6.28318 + 1) % 1) * A) % A; if (r < Rn && p.y < y1 && p.y > Q[r * A + a]) Q[r * A + a] = p.y } }
  for (let r = 0; r < Rn; r++) for (let g = 0; g < 3; g++) for (let a = 0; a < A; a++) if (Q[r * A + a] < 0) Q[r * A + a] = Math.max(Q[r * A + (a + 1) % A], Q[r * A + (a + A - 1) % A], r ? Q[(r - 1) * A + a] - .012 : -1)
  return (a, r) => { const s = ((a / 6.28318 % 1) + 1) % 1 * A - .5, a0 = Math.floor(s), R = clamp(Math.round(r / .015 - .5), 0, Rn - 1), f = w => Q[R * A + ((w % A) + A) % A]; return lerp(f(a0), f(a0 + 1), s - a0) }
}
export function sciarpa(pos, idx, collo, seme = 1) { // giro morbido attorno al collo e due capi che scendono sul petto
  const zc = collo.z + .012, sag = sagoma(pos, idx, collo.y - .75, collo.y + .1, zc), spa = spalle(pos, idx, zc, collo.y - .12, collo.y + .075), g = []
  const NU = 96, NV = 26, liscia = f => { const v = Array.from({ length: 48 }, (_, i) => f(i / 48 * 6.28318)); for (let k = 0; k < 5; k++) { const c = v.slice(); for (let i = 0; i < 48; i++) v[i] = (c[(i + 47) % 48] + 2 * c[i] + c[(i + 1) % 48]) / 4 } return a => { const s = ((a / 6.28318 % 1) + 1) % 1 * 48, i = Math.floor(s); return lerp(v[i % 48], v[(i + 1) % 48], s - i) } }
  const raggio = liscia(a => clamp(sag(collo.y + .065, a) + .004, .062, .088)), appoggio = liscia(a => Math.min(collo.y + .018, Math.max(spa(a, .1), spa(a, .12))))
  const giro = chiudi(sup(NU, NV, (u, w) => { const a = u * 6.28318 + Math.PI, b = w * 6.28318, alto = .043 + .010 * rum(u * 7 + seme, 3), gr = .019 + .008 * rum(u * 5 + seme * 3, 8) + .006 * Math.max(0, Math.cos(a)), y0 = appoggio(a) + .017 - .034 * smoothstep(Math.cos(a), -.2, 1)
    const solco = Math.pow(Math.max(0, Math.cos(b)), .5), pieghe = 1 + solco * (.30 * Math.sin(b * 3.1 + rum(u * 5, seme) * 6 + seme) + .35 * rum(u * 11 + seme, w * 8))
    const r = raggio(a) + gr + Math.cos(b) * gr * pieghe - Math.sin(b) * .008, y = y0 + Math.sin(b) * alto * (1 + .22 * rum(u * 9, seme)); return v3(Math.sin(a) * r, y, zc + Math.cos(a) * r) }, (u, w) => [.12 + u * .3, .5 + .46 * Math.sin((w - .5) * Math.PI)]), NU, NV); g.push(giro)
  const capo = (lato, lungo, dentro) => { const W = .066, y1 = appoggio(0) - .02
    const P = (s, t, f) => { const y = y1 - s * lungo, w = (t - .5) * 2, x = lato * (.04 + .035 * s) + w * W * (.62 + .38 * smoothstep(s, 0, .3)) + .012 * rum(s * 3, seme + lato), a = Math.atan2(x, sag(y, 0)), r = sag(clamp(y, collo.y - .72, 9), a), z = zc + Math.sqrt(Math.max(.001, r * r - Math.min(r * r * .7, x * x))); return v3(x, y, z + .008 + dentro + f * .011 + .006 * Math.sin(w * 4 + s * 5 + seme) * (1 - s * .5) + .02 * (1 - smoothstep(s, 0, .12))) }
    const uv = (s, t) => [lato > 0 ? .5 - s * .5 : .5 + s * .5, lato > 0 ? 1 - t : t]
    const A = 26, B = 12; g.push(sup(B, A, (t, s) => P(1 - s, t, 1 - Math.pow(Math.abs(t - .5) * 2, 6) * .9), (t, s) => uv(1 - s, t))); g.push(sup(B, A, (t, s) => P(1 - s, 1 - t, 0), (t, s) => uv(1 - s, 1 - t))) }
  capo(1, .47, .012); capo(-1, .42, 0)
  return mergeGeometries(g)
}
