// Che ora e che tempo fa adesso a Roma. Il sole si calcola da data e coordinate, senza chiedere niente a nessuno.
// Nuvole e pioggia arrivano da MET Norway (dati CC BY 4.0, citati in fondo alla pagina); se non risponde il cielo resta sereno.
import * as THREE from 'three'
import * as P from './pianta.js'

const LAT = 41.934, LON = 12.455, RAD = Math.PI / 180, DOVE = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LAT}&lon=${LON}`, CHIAVE = 'g61-meteo'
const { smoothstep, lerp, clamp } = THREE.MathUtils
// altezza del sole sull'orizzonte, in gradi
export function altezzaSole(ms) {
  const d = ms / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD
  const decl = Math.asin(Math.sin(e) * Math.sin(L)), ar = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), siderale = (280.46061837 + 360.98564736629 * d + LON) * RAD
  return Math.asin(Math.sin(LAT * RAD) * Math.sin(decl) + Math.cos(LAT * RAD) * Math.cos(decl) * Math.cos(siderale - ar)) / RAD
}
export function luceDi(ms) { const h = altezzaSole(ms); return { giorno: smoothstep(h, -5, 7), tramonto: smoothstep(h, -8, -1) * (1 - smoothstep(h, 3, 13)) } }
export function leggi(dati, adesso) {
  const serie = dati?.properties?.timeseries; if (!Array.isArray(serie)) return null
  const ora = serie.filter(s => Date.parse(s.time) <= adesso).pop() || serie[0], n = ora?.data?.instant?.details?.cloud_area_fraction, dopo = ora?.data?.next_1_hours; if (!Number.isFinite(n)) return null
  const segno = dopo?.summary?.symbol_code || '', mm = dopo?.details?.precipitation_amount || 0
  return { nuvole: clamp(n / 100, 0, 1), pioggia: /rain|sleet|thunder/.test(segno) || mm > 0.1 ? clamp(0.4 + mm / 4, 0.4, 1) : 0, nebbia: segno === 'fog' ? 1 : 0 }
}
export async function meteo(adesso = Date.now()) {
  try { const v = JSON.parse(localStorage.getItem(CHIAVE)); if (v && adesso - v.quando < 40 * 6e4 && adesso >= v.quando) return v.m } catch { /* memoria non disponibile */ }
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000)
  try {
    const r = await fetch(DOVE, { signal: stop.signal, credentials: 'omit' }); if (!r.ok) return null
    const m = leggi(await r.json(), adesso); try { if (m) localStorage.setItem(CHIAVE, JSON.stringify({ quando: adesso, m })) } catch { /* come sopra */ } return m
  } catch { return null } finally { clearTimeout(t) }
}

const C = s => new THREE.Color(s), mescola = (a, b, k) => C(a).lerp(C(b), k), tinta = (notte, giorno, sera, grigio, q) => mescola(notte, giorno, q.giorno).lerp(C(sera), q.tramonto * 0.9 * (1 - q.nuvole * 0.45)).lerp(C(grigio).multiplyScalar(lerp(0.1, 1, q.giorno)), q.giorno * q.nuvole * q.nuvole * 0.85)

export function creaCielo({ scene, leggero, tempo }) {
  const q = { giorno: 0, tramonto: 0, nuvole: 0, pioggia: 0, nebbia: 0 }, uBagnato = { value: 0 }, uCielo = { value: new THREE.Color() }
  let vecchio = null
  function dipingi() { // cielo intero su un foglio largo: sfumatura, poi le nuvole
    const W = leggero ? 512 : 1024, H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H), s = k => '#' + k.getHexString()
    g.addColorStop(0, s(tinta('#070914', '#2f6fb4', '#26375f', '#7d8790', q))); g.addColorStop(0.3, s(tinta('#11101f', '#5f9bd0', '#5a5672', '#98a0a6', q))); g.addColorStop(0.46, s(tinta('#2a1822', '#a9cbe2', '#d98a5e', '#b3b8ba', q))); g.addColorStop(0.52, s(tinta('#4a2524', '#d5e0e2', '#f0a662', '#babdbc', q))); g.addColorStop(1, s(tinta('#170b14', '#7a7f7c', '#4a3034', '#6d7072', q)))
    x.fillStyle = g; x.fillRect(0, 0, W, H)
    let seme = 7; const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647, chiara = tinta('#3a2b36', '#ffffff', '#ffc39a', '#c3c7c9', q), scura = tinta('#0c0a14', '#aebccb', '#7c5560', '#7f868b', q)
    for (let i = 0; i < Math.round(q.nuvole * 70); i++) {
      const cx = caso() * W, cy = H * (0.47 - 0.4 * caso() ** 1.6), l = (0.04 + 0.1 * caso()) * W * (0.6 + q.nuvole * 0.6)
      for (let k = 0; k < 16; k++) { const a = cx + (caso() - 0.5) * l * 2, b = cy + (caso() - 0.5) * l * 0.32, r = l * (0.14 + caso() * 0.24), co = b < cy ? chiara : scura
        for (const o of [-W, 0, W]) { if (a + o < -r || a + o > W + r) continue; const f = x.createRadialGradient(a + o, b, 0, a + o, b, r); f.addColorStop(0, `rgba(${co.toArray().map(v => Math.round(Math.pow(v, 1 / 2.2) * 255))},.42)`); f.addColorStop(1, `rgba(${co.toArray().map(v => Math.round(Math.pow(v, 1 / 2.2) * 255))},0)`); x.fillStyle = f; x.fillRect(a + o - r, b - r, r * 2, r * 2) } }
    }
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.background = t; vecchio?.dispose(); vecchio = t
  }

  // pioggia: righe sottili che cadono da sole nella scheda video. Una nuvola larga sopra il campo e una intorno a chi guarda; sotto la copertura e nella scalinata non piove
  const uP = { uT: tempo, uForza: { value: 0 }, uOcchio: { value: new THREE.Vector3() }, uColore: { value: new THREE.Color() } }, veli = []
  const velo = (n, lati, vicino) => {
    const p = new Float32Array(n * 6), k = new Float32Array(n * 2); let seme = 61; const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < n; i++) { const b = [caso(), caso(), caso()]; p.set(b, i * 6); p.set(b, i * 6 + 3); k[i * 2 + 1] = 1 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('capo', new THREE.BufferAttribute(k, 1))
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, defines: vicino ? { VICINO: 1 } : {}, uniforms: { ...uP, uLati: { value: new THREE.Vector3(...lati) } },
      vertexShader: `attribute float capo; uniform vec3 uLati, uOcchio; uniform float uT, uForza; varying float vA;
        void main(){ vec3 q = position; float v = .85 + .3*fract(position.x*91.7);
          #ifdef VICINO
          vec3 c = uOcchio; q.y = fract(q.y - uT*v*11./uLati.y - c.y/uLati.y); q.xz = fract(q.xz - c.xz/uLati.xz); q = c + (q - .5)*uLati;
          #else
          q.y = fract(q.y - uT*v*13./uLati.y); q = vec3((q.x - .5)*uLati.x, q.y*uLati.y, (q.z - .5)*uLati.z);
          #endif
          float oltre = max(0., abs(q.z) - ${P.CENTRO.toFixed(1)}), r = oltre > 0. ? length(vec2(q.x, oltre)) : abs(q.x) - 3.; // coperti: tutto l'anello delle tribune
          float aperto = r < 62. || r > 104. ? 1. : 0.;
          vec4 a = viewMatrix*vec4(q, 1.); vA = aperto*step(fract(position.z*57.3), uForza)*smoothstep(.4, 1.6, -a.z);
          #ifdef VICINO
          q += vec3(.03, .42, .02)*capo; vA *= .34*(1. - smoothstep(6., 12., -a.z));
          #else
          q += vec3(.08, 1.5, .05)*capo; vA *= .3*(1. - smoothstep(60., 190., -a.z));
          #endif
          vA *= 1. - capo*.8; gl_Position = aperto > 0. ? projectionMatrix*viewMatrix*vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: 'uniform vec3 uColore; varying float vA; void main(){ gl_FragColor = vec4(uColore, vA); }',
    })); m.frustumCulled = false; m.visible = false; m.userData.pioggia = true; scene.add(m); veli.push(m); return m
  }
  velo(leggero ? 1300 : 3400, [118, 34, 200], false); velo(leggero ? 500 : 1100, [20, 11, 20], true)

  return {
    q, uBagnato, uCielo, dipingi, tinta: (n, g, s, gr) => tinta(n, g, s, gr, q),
    imposta(nuovo) { Object.assign(q, nuovo); uP.uForza.value = q.pioggia; uP.uColore.value.copy(tinta('#d9cfc4', '#e9eef2', '#f2dccb', '#dfe5e9', { ...q, nuvole: 0 })); uBagnato.value = q.pioggia ? 0.5 + q.pioggia * 0.5 : 0; uCielo.value.copy(tinta('#8a7f86', '#a9c4dc', '#d9a07c', '#a4abb0', q)).multiplyScalar(lerp(0.5, 1, q.giorno)); dipingi() },
    muovi(occhio) { const piove = q.pioggia > 0; veli[0].visible = piove; veli[1].visible = piove && (Math.hypot(occhio.x, Math.max(0, Math.abs(occhio.z) - P.CENTRO)) < 74 || Math.hypot(occhio.x, occhio.z - P.CENTRO) > 92); uP.uOcchio.value.copy(occhio) },
  }
}
