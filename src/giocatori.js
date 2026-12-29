// La partita: 22 giocatori e l'arbitro che corrono dietro al pallone. Qui si decide chi va dove; corpi, volti e corsa stanno in calciatori.js.
import * as THREE from 'three'

const { clamp, lerp, smoothstep } = THREE.MathUtils
// 4-3-3 con la squadra che attacca verso +z: [x, z], metri dal centro
const MODULO = [[0, -49], [-24, -29], [-8, -34], [8, -34], [24, -29], [-13, -13], [0, -18], [13, -13], [-22, 6], [0, 10], [22, 6]]

// andature preparate da strumenti/persone/calciatori: fermo, camminata, corsetta, scatto. A che velocita' valgono (metri al secondo) e quanto e' lungo un giro di gambe
const ANDATURE = [0, 1.05, 2.4, 5.8], GIRO = [1.1, 1.21, 1.85, 3.5], VOLTI = [0, 1, 2, 5, 3, 6, 4, 7]

export function creaGiocatori({ scene, calciatori, leggero, sporca, prepara }) {
  let seme = 1927
  const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647), fra = (a, b) => a + caso() * (b - a)
  const chi = []
  for (const sq of [0, 1]) MODULO.forEach(([x, z], i) => { const v = sq ? -1 : 1; chi.push({ sq, v, i, n: [1, 2, 4, 5, 3, 8, 6, 7, 11, 9, 10][i], cx: x * v, cz: z * v, x: x * v, z: z * v * 0.8 }) })
  chi.push({ sq: 2, v: 1, i: 99, n: 0, cx: 0, cz: 0, x: 9, z: 4 })
  for (const p of chi) Object.assign(p, { vx: 0, vz: 0, a: p.v > 0 ? 0 : Math.PI, fase: caso() * 6, corsa: 0, vel: 0, respira: caso(), tiro: 0, s: fra(0.985, 1.06), gx: 0, gz: 0, dopo: 0, lento: fra(0.92, 1.06), fermo: 0 })
  const palla = { x: 0, y: 0.11, z: 0, vx: 0, vy: 0, vz: 0, di: chi[9], per: null, tiro: false, tempo: 0, gira: new THREE.Quaternion() }

  // ---------- cosa si vede ----------
  const gruppo = new THREE.Group(); scene.add(gruppo)
  const mPalla = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 3), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12 }))
  { const p = mPalla.geometry.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, w = new THREE.Vector3()
    for (let i = 0; i < p.count; i += 3) { v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(w.fromBufferAttribute(p, i + j)); v.normalize(); let m = 0; for (let j = 0; j < ico.count; j++) m = Math.max(m, w.fromBufferAttribute(ico, j).normalize().dot(v)); c.fill(m > 0.95 ? 0.04 : 0.9, i * 3, i * 3 + 9) }
    mPalla.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)) }
  gruppo.add(mPalla)
  // con i fari su tutti i lati ogni giocatore ha quattro ombre leggere a croce
  const tela = document.createElement('canvas'); tela.width = tela.height = 128
  { const x = tela.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 4; i++) { x.save(); x.rotate(0.6 + (i * Math.PI) / 2 + (i % 2) * 0.25); const g = x.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(5,5,6,.55)'); g.addColorStop(1, 'rgba(5,5,6,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(28, 0, 32, 7, 0, 0, 7); x.fill(); x.restore() } }
  const ombre = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tela), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), chi.length + 1); ombre.frustumCulled = false; gruppo.add(ombre)
  let reti = null // finche' i calciatori non arrivano il campo resta vuoto
  mPalla.visible = ombre.visible = false
  calciatori(chi.length).then(async f => {
    const nuove = [...f.corpo, ...f.volti.flat()]; gruppo.add(...nuove); await prepara(gruppo); reti = f; mPalla.visible = ombre.visible = true; sporca()
  }).catch(e => console.warn('calciatori non arrivati', e))

  // ---------- la partita ----------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  function calcia(p, x, z, forza, alta) {
    const d = Math.hypot(x - palla.x, z - palla.z) || 1; palla.vx = ((x - palla.x) / d) * forza; palla.vz = ((z - palla.z) / d) * forza; palla.vy = alta; palla.di = null; palla.ultimo = p; palla.tempo = 0; p.tiro = 1; p.fermo = 0.45
  }
  function decidi(p) { // chi ha il pallone: tira se e' vicino, altrimenti passa a chi e' libero
    const porta = 52.5 * p.v, manca = Math.hypot(p.x, porta - p.z)
    if (manca < 24 && p.i && caso() < 0.75) { palla.per = null; calcia(p, fra(-4.6, 4.6), porta, fra(20, 25), fra(1, 5)); palla.tiro = true; return }
    let scelto = null, voto = -1e9
    for (const q of chi) {
      if (q.sq !== p.sq || q === p || (!q.i && caso() < 0.9)) continue
      const d = dist(p, q); if (d < 6 || d > 38) continue
      let libero = 9; for (const o of chi) if (o.sq === 1 - p.sq) libero = Math.min(libero, dist(o, q))
      const v = libero * 1.4 + (q.z - p.z) * p.v * 0.35 - Math.abs(d - 16) * 0.25 + caso() * 9; if (v > voto) { voto = v; scelto = q }
    }
    if (!scelto) { p.dopo = 0.6; return }
    const d = dist(p, scelto), lungo = d > 24, v = lungo ? d * 0.78 : 8 + d * 0.5, t = d / v
    palla.per = scelto; palla.tiro = false; scelto.gx = clamp(scelto.x + scelto.vx * t * 0.7, -33, 33); scelto.gz = clamp(scelto.z + scelto.vz * t * 0.7, -51, 51)
    calcia(p, scelto.gx, scelto.gz, v, lungo ? 5.6 : 0.4)
  }
  function prendi(p) { palla.di = p; palla.per = null; palla.tiro = false; p.dopo = p.i ? fra(0.7, 2.6) : fra(1.6, 2.6) }
  const giro = new THREE.Vector3(), dq = new THREE.Quaternion()
  function passo(dt) {
    // pallone
    const b = palla, prima = [b.x, b.z]; b.tempo += dt
    if (b.di) {
      const p = b.di, davanti = 0.55 + 0.25 * Math.abs(Math.sin(p.fase)) * p.corsa; const k = 1 - Math.exp(-dt * 12)
      b.x += (p.x + Math.sin(p.a) * davanti - b.x) * k; b.z += (p.z + Math.cos(p.a) * davanti - b.z) * k; b.y = 0.11; b.vx = b.vy = b.vz = 0
      p.dopo -= dt; if (p.dopo < 0) decidi(p)
    } else {
      b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= 9.8 * dt
      if (b.y < 0.11) { b.y = 0.11; b.vy = b.vy < -1 ? -b.vy * 0.5 : 0 }
      const at = Math.exp(-dt * (b.y > 0.15 ? 0.12 : 0.55)); b.vx *= at; b.vz *= at
      let vicino = null, m = 9
      for (const p of chi) { if (p.sq > 1 || (p === b.ultimo && b.tempo < 0.8)) continue; const d = dist(p, b); if (d < m) { m = d; vicino = p } }
      const portiere = vicino && !vicino.i
      if (vicino && m < (portiere ? 1.5 : 0.85) && b.y < (portiere ? 2.5 : 1.1) && b.tempo > 0.15) prendi(vicino)
      else if (Math.abs(b.x) > 34.6 || Math.abs(b.z) > 53.4) { // fuori o gol: riparte il portiere, o chi e' piu' vicino alla riga
        if (Math.abs(b.z) > 53.4) { const p = chi[b.z < 0 ? 0 : 11]; b.x = p.x; b.z = p.z; b.y = 0.11; prendi(p) }
        else { b.x = clamp(b.x, -33.8, 33.8); b.vx = b.vz = b.vy = 0; b.y = 0.11; b.per = null; b.tiro = false }
      }
    }
    const mx = b.x - prima[0], mz = b.z - prima[1], strada = Math.hypot(mx, mz); if (strada > 1e-4 && strada < 2) b.gira.premultiply(dq.setFromAxisAngle(giro.set(mz / strada, 0, -mx / strada), strada / 0.115))
    // chi va sul pallone: i due piu' vicini per squadra se e' libero, uno solo della squadra che difende se e' di qualcuno
    const caccia = new Set()
    for (const sq of [0, 1]) {
      if (b.di?.sq === sq || (b.per && b.per.sq === sq)) continue
      caccia.add(chi.filter(p => p.sq === sq && p.i).sort((p, q) => dist(p, b) - dist(q, b))[0])
    }
    for (const p of chi) {
      let x, z, max = 4.6
      if (p.sq === 2) { x = b.x * 0.7 + 7; z = b.z * 0.8 - 6; max = 5 } // arbitro
      else if (p === b.di) { const porta = 50 * p.v; x = p.x * 0.93 + Math.sin(b.tempo * 0.7 + p.n) * 7; z = p.i ? clamp(p.z + p.v * 9, -48, 48) : p.z; max = p.i ? 4.8 : 0.6; if (Math.abs(porta - p.z) < 14) x *= 0.6 }
      else if (p === b.per) { x = p.gx; z = p.gz; if (dist(p, b) < 6 || b.tempo > 1.6) { x = b.x + b.vx * 0.25; z = b.z + b.vz * 0.25 } max = 7.2 }
      else if (caccia.has(p)) { x = b.x + b.vx * 0.3; z = b.z + b.vz * 0.3; max = b.di ? 5.6 : 6.8 }
      else if (!p.i) { x = clamp(b.x * 0.16, -3, 3); z = -p.v * (50.6 - 5 * smoothstep(p.v * b.z, -20, 40)); max = b.tiro ? 6 : 3; if (b.tiro && Math.sign(b.vz) === -p.v) x = clamp(b.x + (b.vx / (Math.abs(b.vz) + 0.1)) * Math.abs(z - b.z), -3.4, 3.4) }
      else { // posizione di squadra: tutta la formazione segue il pallone
        const attacca = (b.di || b.per)?.sq === p.sq ? 7 : -3, t = b.tempo * 0.35 + p.n * 1.9 + p.sq * 3
        x = p.cx * 0.86 + b.x * 0.32 + Math.sin(p.fase * 0.021 + t) * 2.2; z = p.cz * 0.72 + b.z * 0.52 + p.v * attacca + Math.cos(p.fase * 0.017 + t) * 2.2
      }
      x = clamp(x, -34, 34); z = clamp(z, -52, 52)
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = p.fermo > 0 ? 0.8 : Math.min(max * p.lento, Math.max(0, d - 0.25) * 1.1)
      let tx = d > 0.01 ? (dx / d) * v : 0, tz = d > 0.01 ? (dz / d) * v : 0
      for (const q of chi) if (q !== p) { const ax = p.x - q.x, az = p.z - q.z, m = ax * ax + az * az; if (m < 2.2 && m > 1e-4) { const f = (1.5 - Math.sqrt(m)) * 2.4 / Math.sqrt(m); tx += ax * f; tz += az * f } }
      const ux = tx - p.vx, uz = tz - p.vz, u = Math.hypot(ux, uz), acc = Math.min(u, 7.5 * dt); if (u > 1e-4) { p.vx += (ux / u) * acc; p.vz += (uz / u) * acc }
      p.x += p.vx * dt; p.z += p.vz * dt
      const vel = Math.hypot(p.vx, p.vz), verso = vel > 0.9 ? Math.atan2(p.vx, p.vz) : Math.atan2(b.x - p.x, b.z - p.z)
      let da = verso - p.a; da = Math.atan2(Math.sin(da), Math.cos(da)); p.a += da * (1 - Math.exp(-dt * (vel > 0.9 ? 7 : 3)))
      p.corsa += (clamp(vel / 7, 0, 1) ** 0.75 - p.corsa) * (1 - Math.exp(-dt * 8)); p.vel += (vel - p.vel) * (1 - Math.exp(-dt * 8)); p.respira += dt / 3.4
      const i = p.vel < ANDATURE[1] ? 0 : p.vel < ANDATURE[2] ? 1 : 2; p.andatura = i; p.misto = clamp((p.vel - ANDATURE[i]) / (ANDATURE[i + 1] - ANDATURE[i]), 0, 1); p.fase += ((vel * Math.PI * 2) / lerp(GIRO[i], GIRO[i + 1], p.misto)) * dt
      p.tiro = Math.max(0, p.tiro - dt * 1.9); p.fermo -= dt
      // contrasto
      if (b.di && caccia.has(p) && b.di.i && dist(p, b) < 0.8 && p.fermo < 0 && caso() < dt * 1.6) { b.di.fermo = 0.5; prendi(p) }
    }
  }
  const o = new THREE.Object3D(), tronco = new THREE.Frustum(), pv = new THREE.Matrix4(), palla_ = new THREE.Sphere(new THREE.Vector3(), 1.6)
  const api = {
    chi, palla, gruppo,
    // si gioca solo quando il campo si vede
    aggiorna(dt) { passo(Math.min(dt, 0.05)) },
    disegna(camera, occhio) { // occhio = la camera vera: chi e' fuori inquadratura non si disegna
      if (occhio) { occhio.updateMatrixWorld(); tronco.setFromProjectionMatrix(pv.multiplyMatrices(occhio.projectionMatrix, occhio.matrixWorldInverse)) }
      mPalla.position.set(palla.x, palla.y, palla.z); mPalla.quaternion.copy(palla.gira)
      o.rotation.set(0, 0, 0)
      chi.concat(palla).forEach((p, i) => { o.position.set(p.x, Math.hypot(p.x, p.z) < 9.35 ? 0.062 : 0.012, p.z); o.scale.setScalar(p === palla ? 0.16 : 1); o.updateMatrix(); ombre.setMatrixAt(i, o.matrix) }); ombre.instanceMatrix.needsUpdate = true
      if (!reti) return
      const tutte = [reti.corpo, ...reti.volti]; for (const c of tutte) for (const m of c) m.count = 0
      chi.forEach((p, j) => {
        if (occhio && !tronco.intersectsSphere((palla_.center.set(p.x, 1, p.z), palla_))) return
        const lontano = Math.hypot(p.x - camera.x, camera.y, p.z - camera.z) > (leggero ? 16 : 34) ? 1 : 0, volto = VOLTI[(j * 5 + p.sq * 3) % 8], k = 1 - p.tiro
        o.position.set(p.x, p.sq < 2 && Math.hypot(p.x, p.z) < 9.35 ? 0.05 : 0, p.z); o.rotation.y = p.a; o.scale.setScalar(p.s); o.updateMatrix()
        for (const m of [reti.corpo[lontano], reti.volti[volto][lontano]]) {
          const i = m.count++, g = m.geometry.attributes, f = p.fase / (Math.PI * 2); m.setMatrixAt(i, o.matrix)
          g.aPasso.setXYZW(i, p.andatura ? f : p.respira, f, p.andatura, p.misto); g.aCalcio.setXY(i, k, p.tiro > 0 ? Math.min(1, k * 12) * smoothstep(p.tiro, 0, 0.45) : 0); g.aDati.setXYZW(i, p.sq === 2 ? 4 : p.i ? p.sq : p.sq + 2, p.n, volto, (j * 3 + p.sq) % 5)
        }
      })
      for (const c of tutte) for (const m of c) { m.visible = m.count > 0; if (m.count) { const g = m.geometry.attributes; m.instanceMatrix.needsUpdate = g.aPasso.needsUpdate = g.aCalcio.needsUpdate = g.aDati.needsUpdate = true } }
    },
  }
  for (let i = 0; i < 400; i++) passo(1 / 30) // si entra a partita gia' iniziata
  api.disegna(new THREE.Vector3()); return api
}
