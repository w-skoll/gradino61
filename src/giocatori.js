// La partita: 22 giocatori e l'arbitro che corrono dietro al pallone. Figure scolpite da strumenti/scolpisci.py,
// le articolazioni le piega la scheda video; qui si decide chi va dove.
import * as THREE from 'three'
import { SCALA } from './persone.js'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const colore = c => new THREE.Color(c).toArray()
// [maglia, calzoncini, calzettoni, numero]
const DIVISE = [['#8c1226', '#e9e4da', '#8c1226', '#f5b21a'], ['#e8e8ea', '#1a2036', '#e8e8ea', '#1a2036'], ['#2f8f4e', '#1d5c33', '#2f8f4e', '#ffffff'], ['#e88a1c', '#1c1c20', '#e88a1c', '#1c1c20'], ['#17181c', '#17181c', '#17181c', '#17181c']].map(d => d.map(colore))
const PELLE = ['#c99477', '#8a5a3e', '#d6a489', '#b98062', '#5d3b29', '#dcae92'].map(colore), CAPELLI = ['#17110e', '#2b1c13', '#0e0d0e', '#5a4028', '#17110e'].map(colore)
// 4-3-3 con la squadra che attacca verso +z: [x, z], metri dal centro
const MODULO = [[0, -49], [-24, -29], [-8, -34], [8, -34], [24, -29], [-13, -13], [0, -18], [13, -13], [-22, 6], [0, 10], [22, 6]]

// quanto ogni punto segue braccio, avambraccio, coscia e gamba
const S = [0.185, 1.4, -0.012], G = [0.38, 1.17, -0.03], M = [0.56, 0.98, 0.03]
function pesi(g) {
  const p = g.attributes.position, z = g.attributes.zona, w = new Uint8Array(p.count * 4), l = Math.hypot(M[0] - S[0], M[1] - S[1]), ux = (M[0] - S[0]) / l, uy = (M[1] - S[1]) / l, meta = (G[0] - S[0]) * ux + (G[1] - S[1]) * uy
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i) * SCALA), y = p.getY(i) * SCALA, zona = Math.round(z.getX(i)), dx = x - S[0], dy = y - S[1], t = dx * ux + dy * uy, lato = Math.abs(-dx * uy + dy * ux)
    const alto = zona === 4 || y > 1.47 ? 0 : 1, br = x > 0.32 ? 1 : smoothstep(t, -0.03, 0.09) * (1 - smoothstep(lato, 0.1, 0.14)) * alto
    const giu = x > 0.32 ? 0 : (1 - smoothstep(y, 0.76, 0.92)) * smoothstep(x, 0, 0.035) * (zona === 0 ? 0.4 : 1)
    w.set([br, br * smoothstep(t, meta - 0.04, meta + 0.04), giu, x > 0.32 || zona === 2 ? 0 : 1 - smoothstep(y, 0.42, 0.52)].map(v => Math.round(v * 255)), i * 4)
  }
  g.setAttribute('pesi', new THREE.BufferAttribute(w, 4, true)); return g
}

function stoffa(numeri) {
  const m = new THREE.MeshLambertMaterial()
  m.onBeforeCompile = sh => {
    const lista = a => ({ value: a.map(c => new THREE.Vector3(...c)) })
    Object.assign(sh.uniforms, { uNumeri: { value: numeri }, uDivise: lista(DIVISE.flat()), uPelle: lista(PELLE), uPelo: lista(CAPELLI) })
    sh.vertexShader = `attribute float zona; attribute vec4 pesi, moto, dati; uniform vec3 uDivise[20], uPelle[6], uPelo[5]; // dati = divisa, numero, pelle, capelli
      varying vec3 vTinta, vDove, vVerso, vNumero; varying float vZona, vN;
      vec3 oscilla(vec3 p, vec3 c, float a){ p -= c; float s = sin(a), k = cos(a); return vec3(p.x, p.y*k + p.z*s, p.z*k - p.y*s) + c; } // a > 0 porta in avanti chi sta sotto il perno
      vec3 chiudi(vec3 p, vec3 c, float a){ p -= c; float s = sin(a), k = cos(a); return vec3(p.x*k + p.y*s, p.y*k - p.x*s, p.z) + c; }
      const vec3 SP = vec3(.185, 1.4, -.012), GO = vec3(.38, 1.17, -.03), AN = vec3(.087, .88, -.005), GI = vec3(.118, .47, .018);
      // moto = fase del passo, corsa (0 fermo, 1 scatto), calcio
      float anca(float f, float c){ return c*.78*sin(f) + c*.2; }
      float ginocchio(float f, float c){ float k = .5 + .5*cos(f + .35); return .08 + c*(.22 + 1.75*k*k); }
      void corpo(vec3 p0, vec3 n0, out vec3 p, out vec3 n){
        float lato = p0.x < 0. ? -1. : 1., f = moto.x + (lato < 0. ? 3.14159 : 0.), c = moto.y, tira = lato > 0. ? 0. : moto.z;
        vec3 a = vec3(p0.x*lato, p0.yz), b = a + vec3(n0.x*lato, n0.yz)*.01;
        float h = anca(f, c)*(1. - tira) + tira*1.15, k = ginocchio(f, c)*(1. - tira) + tira*.15, sp = -c*.8*sin(f) - c*.25, go = .25 + c*1.5;
        vec3 gom = chiudi(GO, SP, .6);
        #define PIEGA(q) { q = mix(q, oscilla(q, GI, -k), pesi.w); q = mix(q, oscilla(q, AN, h), pesi.z); vec3 r = chiudi(q, SP, .6); r = mix(r, oscilla(r, gom, go), pesi.y); r = oscilla(r, SP, sp); q = mix(q, r, pesi.x); \\
          float su = smoothstep(.8, 1.05, q.y)*max(1. - pesi.z*2., 0.); q = mix(q, oscilla(q, vec3(0., .92, 0.), -.05 - c*.2), su); }
        PIEGA(a) PIEGA(b)
        // il piede piu' basso sta a terra, in corsa c'e' un attimo di volo
        float h1 = anca(moto.x, c), k1 = ginocchio(moto.x, c), h2 = anca(moto.x + 3.14159, c), k2 = ginocchio(moto.x + 3.14159, c);
        float giu = .88 - max(.41*cos(h1) + .37*cos(h1 - k1), .41*cos(h2) + .37*cos(h2 - k2)) - .1; giu = mix(giu, min(giu, .05), smoothstep(.25, .6, c));
        n = normalize(b - a); n.x *= lato; p = vec3(a.x*lato, a.y - giu + c*.03*(1. - cos(2.*moto.x)), a.z);
      }\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `vec3 posa, objectNormal, riposo = position*${SCALA}; if (int(zona + .5) == 2) riposo.xz *= 1. - .2*smoothstep(.76, .84, riposo.y); // i calzoncini restano sotto la maglia
        corpo(riposo, normal, posa, objectNormal);`)
      .replace('#include <begin_vertex>', `vec3 transformed = posa; vDove = position*${SCALA}; vVerso = normal; vZona = zona; vN = dati.y; int dv = int(dati.x + .5)*4; vNumero = uDivise[dv + 3];
        int z = int(zona + .5); vTinta = z == 0 ? uDivise[dv] : z == 2 ? uDivise[dv + 1] : z == 7 ? uDivise[dv + 2] : z == 4 ? uPelo[int(dati.w + .5)] : z == 3 ? (fract(vN*.37) < .5 ? vec3(.8, .82, .05) : vec3(.75)) : z == 6 ? vec3(.05) : uPelle[int(dati.z + .5)];`)
    sh.fragmentShader = `uniform sampler2D uNumeri; varying vec3 vTinta, vDove, vVerso, vNumero; varying float vZona, vN;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 q = vDove; diffuseColor.rgb = vTinta; int z = int(vZona + .5);
        if (z == 0) {
          vec2 b = vec2(.5 - q.x/.27, (q.y - 1.0)/.3);
          if (vVerso.z < -.1 && vN > .5 && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) diffuseColor.rgb = mix(diffuseColor.rgb, vNumero, texture2D(uNumeri, vec2((b.x + vN - 1.)/11., b.y)).a);
          diffuseColor.rgb = mix(diffuseColor.rgb, vNumero, step(1.452, q.y)*.9);
        }
        if (z == 2) diffuseColor.rgb = mix(diffuseColor.rgb, vNumero, step(.17, abs(q.x))*step(abs(q.z), .02)*.8);
        if (z == 7) diffuseColor.rgb = mix(diffuseColor.rgb, vNumero, step(.385, q.y)*.9);
        if (z == 1 && q.y > 1.5 && q.z > .04) { vec2 f = vec2(abs(q.x), q.y - 1.645); float o = smoothstep(.018, .008, length((f - vec2(.032, 0.))*vec2(1., 1.6))), br = smoothstep(.007, .003, abs(f.y - .023))*step(.012, f.x)*step(f.x, .052), bo = smoothstep(1., .6, length(vec2(f.x/.024, (f.y + .063)/.007))); diffuseColor.rgb *= 1. - .75*max(max(o, br), bo*.6); }`)
      .replace('#include <opaque_fragment>', `
        float orlo = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb*.1 + orlo*vec3(.13, .12, .11)*clamp(normal.y + .4, 0., 1.);
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'giocatore'
  return m
}

export function creaGiocatori({ scene, modelli, leggero, sporca }) {
  let seme = 1927
  const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647), fra = (a, b) => a + caso() * (b - a)
  const chi = []
  for (const sq of [0, 1]) MODULO.forEach(([x, z], i) => { const v = sq ? -1 : 1; chi.push({ sq, v, i, n: [1, 2, 4, 5, 3, 8, 6, 7, 11, 9, 10][i], cx: x * v, cz: z * v, x: x * v, z: z * v * 0.8 }) })
  chi.push({ sq: 2, v: 1, i: 99, n: 0, cx: 0, cz: 0, x: 9, z: 4 })
  for (const p of chi) Object.assign(p, { vx: 0, vz: 0, a: p.v > 0 ? 0 : Math.PI, fase: caso() * 6, corsa: 0, tiro: 0, s: fra(0.985, 1.06), gx: 0, gz: 0, dopo: 0, lento: fra(0.92, 1.06), fermo: 0 })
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
  { const x = tela.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 4; i++) { x.save(); x.rotate(0.6 + (i * Math.PI) / 2 + (i % 2) * 0.25); const g = x.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(6,14,8,.55)'); g.addColorStop(1, 'rgba(6,14,8,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(28, 0, 32, 7, 0, 0, 7); x.fill(); x.restore() } }
  const ombre = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tela), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), chi.length + 1); ombre.frustumCulled = false; gruppo.add(ombre)
  const nt = document.createElement('canvas'); nt.width = 11 * 96; nt.height = 107
  { const x = nt.getContext('2d'); x.font = '92px "Russo One"'; x.textAlign = 'center'; x.fillStyle = '#fff'; for (let i = 0; i < 11; i++) x.fillText(String(i + 1), 48 + i * 96, 87, 88) }
  const numeri = new THREE.CanvasTexture(nt); numeri.generateMipmaps = false; numeri.minFilter = THREE.LinearFilter
  let reti = null
  modelli.then(f => {
    const mat = stoffa(numeri), n = chi.length
    reti = ['v', 'l'].map(k => {
      const g = pesi(f[k]), m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false
      for (const nome of ['moto', 'dati']) g.setAttribute(nome, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4))
      gruppo.add(m); return m
    })
    api.disegna(new THREE.Vector3(0, 3, -16)); sporca()
  }).catch(e => console.warn('modelli dei giocatori non arrivati', e))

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
  function passo(dt, evita) {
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
      if (evita) { const ax = p.x - evita.x, az = p.z - evita.z, m = Math.hypot(ax, az); if (m < 6.5 && m > 0.01) { tx += (ax / m) * (6.5 - m) * 2.5; tz += (az / m) * (6.5 - m) * 2.5 } }
      const ux = tx - p.vx, uz = tz - p.vz, u = Math.hypot(ux, uz), acc = Math.min(u, 7.5 * dt); if (u > 1e-4) { p.vx += (ux / u) * acc; p.vz += (uz / u) * acc }
      p.x += p.vx * dt; p.z += p.vz * dt
      const vel = Math.hypot(p.vx, p.vz), verso = vel > 0.9 ? Math.atan2(p.vx, p.vz) : Math.atan2(b.x - p.x, b.z - p.z)
      let da = verso - p.a; da = Math.atan2(Math.sin(da), Math.cos(da)); p.a += da * (1 - Math.exp(-dt * (vel > 0.9 ? 7 : 3)))
      p.corsa += (clamp(vel / 7, 0, 1) ** 0.75 - p.corsa) * (1 - Math.exp(-dt * 8)); p.fase += ((vel * Math.PI * 2) / lerp(1.25, 4, clamp(vel / 7, 0, 1))) * dt
      p.tiro = Math.max(0, p.tiro - dt * 2.6); p.fermo -= dt
      // contrasto
      if (b.di && caccia.has(p) && b.di.i && dist(p, b) < 0.8 && p.fermo < 0 && caso() < dt * 1.6) { b.di.fermo = 0.5; prendi(p) }
    }
  }
  const o = new THREE.Object3D(), tronco = new THREE.Frustum(), pv = new THREE.Matrix4(), palla_ = new THREE.Sphere(new THREE.Vector3(), 1.6)
  const api = {
    chi, palla, gruppo,
    // si gioca solo quando il campo si vede; evita = dove sta la camera, se e' in mezzo al campo
    aggiorna(dt, evita) { passo(Math.min(dt, 0.05), evita) },
    disegna(camera, occhio) { // occhio = la camera vera: chi e' fuori inquadratura non si disegna
      if (occhio) { occhio.updateMatrixWorld(); tronco.setFromProjectionMatrix(pv.multiplyMatrices(occhio.projectionMatrix, occhio.matrixWorldInverse)) }
      mPalla.position.set(palla.x, palla.y, palla.z); mPalla.quaternion.copy(palla.gira)
      o.rotation.set(0, 0, 0); const conta = [0, 0]
      chi.concat(palla).forEach((p, i) => { o.position.set(p.x, Math.hypot(p.x, p.z) < 9.35 ? 0.062 : 0.012, p.z); o.scale.setScalar(p === palla ? 0.16 : 1); o.updateMatrix(); ombre.setMatrixAt(i, o.matrix) }); ombre.instanceMatrix.needsUpdate = true
      if (!reti) return
      for (const p of chi) {
        if (occhio && !tronco.intersectsSphere((palla_.center.set(p.x, 1, p.z), palla_))) continue
        const lontano = Math.hypot(p.x - camera.x, camera.y, p.z - camera.z) > (leggero ? 9 : 14) ? 1 : 0, m = reti[lontano], i = conta[lontano]++, g = m.geometry.attributes
        o.position.set(p.x, p.sq < 2 && Math.hypot(p.x, p.z) < 9.35 ? 0.05 : 0, p.z); o.rotation.y = p.a; o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
        const k = p.n * 5 + p.sq * 3
        g.moto.setXYZW(i, p.fase, p.corsa, Math.sin(Math.PI * Math.min(1, p.tiro)), 0); g.dati.setXYZW(i, p.sq === 2 ? 4 : p.i ? p.sq : p.sq + 2, p.n, k % 6, (k * 3) % 5)
      }
      reti.forEach((m, k) => { m.count = conta[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.moto.needsUpdate = m.geometry.attributes.dati.needsUpdate = true })
    },
  }
  for (let i = 0; i < 400; i++) passo(1 / 30, null) // si entra a partita gia' iniziata
  api.disegna(new THREE.Vector3()); return api
}
