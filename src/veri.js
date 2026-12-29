// Le persone vere: volti e vestiti fotografati (Microsoft Rocketbox, licenza MIT in public/persone), scheletro, movimenti ed espressioni.
// Il file e le immagini li prepara strumenti/persone. Qui: si caricano, si vestono, si muovono.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const ESP = { aa: 0, oo: 1, ride: 2, cigli: 3, chiude: 4 }

// quello che si riflette negli occhi e sulla pelle: buio caldo e file di fari
function ambiente(renderer) {
  const s = new THREE.Scene(), m = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), m('#3a2830', 0.8)))
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.4), m('#fff0dc', i % 3 ? 7 : 12)); b.position.set(Math.sin(a) * 15, 8, Math.cos(a) * 15); b.lookAt(0, 0, 0); s.add(b) }
  const f = new THREE.Mesh(new THREE.CircleGeometry(19, 20).rotateX(-1.57), m('#5a2a22', 0.7)); f.position.y = -4; s.add(f)
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); return t
}

const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c }
const stampa = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const figura = u => new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = u })

// sciarpe, cappellini e ricami in un foglio solo: riga 0 la sciarpa A, riga 1 la B, sotto il ricamo e la tela del cappellino
async function guardaroba(img) {
  await Promise.all([document.fonts.load('56px Satisfy'), document.fonts.load('56px "Russo One"')]).catch(() => {})
  const [logo, sa, sb] = await Promise.all(['logo.svg', 'sciarpa-a.webp', 'sciarpa-b.webp'].map(n => figura(img + n))), W = 2048, H = 1024
  const ricamo = tela(792, 320, (x, w, h) => { x.drawImage(logo, 0, 0, w, h); const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 2] < 175) d.data[i + 3] = 0; x.putImageData(d, 0, 0); x.fillStyle = '#f2ab0c'; x.fillRect(4, 216, 222, 42); x.fillStyle = '#a02646'; x.fillRect(226, 216, 222, 42) })
  const colori = tela(W, H, x => {
    ;[sa, sb].forEach((im, r) => {
      const y0 = r * 256, b = 90; x.fillStyle = '#7b2e35'; x.fillRect(b, y0, W - b * 2, 256); x.drawImage(im, b, y0 + 2, W - b * 2, 252); x.lineWidth = 6
      for (let i = 0; i < 32; i++) for (const s of [0, 1]) { x.strokeStyle = ['#e79f12', '#c98208', '#f0b02c'][i % 3]; x.beginPath(); const y = y0 + i * 8 + 4; x.moveTo(s ? W - b - 2 : b + 2, y); x.lineTo(s ? W - 4 - (i % 3) * 9 : 4 + (i % 3) * 9, clamp(y + ((i % 5) - 2) * 4, y0 + 4, y0 + 252)); x.stroke() }
    })
    x.fillStyle = '#17171b'; x.fillRect(W * 0.53, 520, W * 0.47, 504)
    x.drawImage(ricamo, W * 0.01, H - H * 0.03 - 320, 792, 320)
  })
  const rilievo = tela(W, H, x => { // maglia della lana, tela del cappellino, filo del ricamo
    const d = x.createImageData(16, 11); for (let j = 0; j < 11; j++) for (let i = 0; i < 16; i++) { const a = i / 16, b = ((j + (a < 0.5 ? a : 1 - a) * 16) % 11) / 11, v = Math.abs(Math.sin(a * 6.2832)) * (0.55 + 0.45 * Math.sin(b * Math.PI)) * 255; d.data.set([v, v, v, 255], (j * 16 + i) * 4) }
    x.fillStyle = x.createPattern(tela(16, 11, y => y.putImageData(d, 0, 0)), 'repeat'); x.fillRect(0, 0, W, 512)
    x.fillStyle = '#777'; x.fillRect(0, 512, W, 512); x.strokeStyle = '#8c8c8c'; for (let i = 0; i < 1500; i += 5) { x.beginPath(); x.moveTo(W * 0.53 + i, 512); x.lineTo(W * 0.53 + i - 512, 1024); x.stroke() }
    x.drawImage(ricamo, W * 0.01, H - H * 0.03 - 320, 792, 320)
  })
  const petto = tela(396, 160, (x, w, h) => x.drawImage(logo, 0, 0, w, h))
  const schiena = tela(1024, 1200, (x, w) => { x.scale(2, 2); w = 512; x.textAlign = 'center'; x.fillStyle = '#cfc6b4'; x.strokeStyle = '#d99a08'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, 46, 36, 0, 7); x.stroke(); x.font = '34px "Russo One"'; x.fillText('61', w / 2, 58); x.font = '56px Satisfy'; ['Nella buona sorte e', 'nelle avversità', 'Nelle gioie e nelle', 'difficoltà', 'Se tu ci sarai...'].forEach((t, i) => x.fillText(t, w / 2, 148 + i * 66)); x.font = '78px "Russo One"'; x.fillText('IO CI SARÒ!', w / 2, 520) })
  return { colori: stampa(colori), rilievo: stampa(rilievo, false), petto: stampa(petto), schiena: stampa(schiena) }
}

// sciarpa tesa fra due mani, larga 1 da presa a presa: si sposta e si allunga con loro
function tesa(verso) {
  const g = [], righe = verso > 0 ? [0.754, 0.504] : [0.504, 0.754]
  for (const s of [1, -1]) {
    const p = new THREE.PlaneGeometry(1, 1, 44, 6), a = p.attributes.position, q = p.attributes.uv
    for (let i = 0; i < a.count; i++) {
      const t = q.getX(i), h = q.getY(i), x = (s > 0 ? t : 1 - t) * 1.72 - 0.86, d = Math.abs(x), k = clamp(d / 0.5, 0, 1), stretto = d < 0.5 ? 1 - 0.72 * smoothstep(d, 0.3, 0.5) : lerp(0.28, 0.72, smoothstep(d, 0.5, 0.72)) // stretta nel pugno
      a.setXYZ(i, d > 0.5 ? Math.sign(x) * (0.5 + (d - 0.5) * 0.42) : x, (h - 0.5) * 0.2 * stretto - (1 - k * k) * 0.028 - (d > 0.5 ? (d - 0.5) * 0.9 : 0), 0.012 * Math.sin(x * 9 + h * 3) * (1 - k) + s * 0.0025 + (h - 0.5) ** 2 * 0.05 * (1 - stretto))
      const riga = righe[s > 0 ? 0 : 1], m = riga > 0.7 ? d / 0.86 : d < 0.41 ? d * 2.12 : d < 0.76 ? lerp(0.869, 0.9, (d - 0.41) / 0.35) : lerp(0.9, 1, (d - 0.76) / 0.1) // GRADINO61 intero fra le due mani, poi la coda e la frangia
      q.setXY(i, 0.5 + (Math.sign(x) * s * m) / 2, riga + h * 0.242) // dietro l'altra faccia
    }
    p.computeVertexNormals(); g.push(p)
  }
  return g
}

export async function creaVeri({ renderer, base, leggero, tempo, salto = { value: 0 }, alza = { value: 0 }, respiro }) {
  const via = base + 'persone/', t = leggero ? '-tel' : ''
  const [r, K] = await Promise.all([fetch(`${via}persone${t}.bin`).then(r => { if (!r.ok) throw new Error('persone: ' + r.status); return r.arrayBuffer() }), guardaroba(base + 'img/'), MeshoptDecoder.ready])
  const n = new Uint32Array(r, 0, 1)[0], indice = JSON.parse(new TextDecoder().decode(new Uint8Array(r, 4, n))), pezzo = ([da, l]) => new Uint8Array(r, 4 + n + da, l)
  const punti = (Tipo, quanti, passo, p) => { const a = new Tipo((quanti * passo) / Tipo.BYTES_PER_ELEMENT); MeshoptDecoder.decodeVertexBuffer(new Uint8Array(a.buffer), quanti, passo, pezzo(p)); return a }
  const triangoli = ([da, l, k]) => { const i = new Uint16Array(k); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), k, 2, pezzo([da, l])); return new THREE.BufferAttribute(i, 1) }
  const SCALA = 2.2 // le posizioni sono salvate fra -1 e 1
  const metri = (a, k, uno = 8191) => { const o = new Float32Array((a.length / 4) * 3); for (let i = 0; i < a.length / 4; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = (a[i * 4 + j] / uno) * k; return new THREE.BufferAttribute(o, 3) }
  const forma = d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', metri(punti(Int16Array, d.v, 8, d.p), SCALA)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(punti(Int8Array, d.v, 4, d.n), 4), 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(punti(Uint16Array, d.v, 4, d.t).map(x => x * 8 + (x >> 10)), 2, true)); return g }
  const env = ambiente(renderer), anticipo = {}, scarica = nome => (anticipo[nome] ??= fetch(via + nome, { priority: 'low' }).then(q => { if (!q.ok) throw new Error(nome + ': ' + q.status); return q.blob() }))
  for (const d of Object.values(indice.gente)) for (const f of [`${d.foto}${t}.webp`, `${d.foto}-r${t}.webp`, d.l[1] && `${d.foto}-c.webp`]) if (f) scarica(f).catch(() => {}) // arrivano tutte insieme mentre si preparano le prime persone

  // ---------- movimenti ----------
  const moti = {}, qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
  for (const [nome, m] of Object.entries(indice.moti)) {
    const piste = Object.entries(m.ossa).map(([osso, [k, q, p]]) => ({ i: indice.ossa.indexOf(osso), k, q: Float32Array.from(punti(Int16Array, k, 8, q), x => x / 2047), p: p && Float32Array.from(punti(Int16Array, m.n, 8, p), x => x / 20000) })).filter(x => x.i >= 0)
    moti[nome] = (ossa, tempo) => {
      const f = (((tempo * m.fps) % m.n) + m.n) % m.n, i = Math.floor(f), j = (i + 1) % m.n, k = f - i
      for (const x of piste) {
        const o = ossa[x.i]; if (x.k === 1) { o.quaternion.fromArray(x.q).normalize(); continue }
        qa.fromArray(x.q, i * 4); qb.fromArray(x.q, j * 4); if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); o.quaternion.set(lerp(qa.x, qb.x, k), lerp(qa.y, qb.y, k), lerp(qa.z, qb.z, k), lerp(qa.w, qb.w, k)).normalize()
        if (x.p) o.position.set(lerp(x.p[i * 4], x.p[j * 4], k), lerp(x.p[i * 4 + 1], x.p[j * 4 + 1], k), lerp(x.p[i * 4 + 2], x.p[j * 4 + 2], k))
      }
    }
  }

  // ---------- materiali ----------
  const immagini = {}
  const immagine = (nome, srgb) => (immagini[nome] ??= (async () => {
    const b = await scarica(nome); let t
    try { t = new THREE.Texture(await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false } catch { const u = URL.createObjectURL(b); t = new THREE.Texture(await figura(u)); URL.revokeObjectURL(u) }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = leggero ? 4 : 8; t.needsUpdate = true; await respiro(); renderer.initTexture(t); return t
  })())
  // corpo e testa insieme: nella mappa dei rilievi il blu dice dov'e' la stoffa da colorare
  async function pelleEStoffa(foto, { maglia = '#fff', maniche = maglia, scritte = 0, collo = 1.5, folla = null }) {
    const [map, normalMap] = await Promise.all([immagine(`${foto}${t}.webp`, true), immagine(`${foto}-r${t}.webp`)])
    const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1, envMap: env, envMapIntensity: 0.5 }), u = { uMaglia: { value: new THREE.Color(maglia) }, uManiche: { value: new THREE.Color(maniche) }, uPetto: { value: K.petto }, uSchiena: { value: K.schiena }, uCollo: { value: collo } }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u); if (folla) folla(sh)
      sh.vertexShader = 'varying vec3 vQ, vNq;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position; vNq = normal;')
      sh.fragmentShader = (folla ? 'varying vec4 vChi, vCome;\n#define uMaglia vChi.rgb\n#define uManiche vChi.rgb\n' : 'uniform vec3 uMaglia, uManiche;\n') + 'uniform sampler2D uPetto, uSchiena; uniform float uCollo; varying vec3 vQ, vNq;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 rilievo = vec3(0.); rilievo = texture2D(normalMap, vNormalMapUv).xyz; float viso = step(.5, vMapUv.x), stoffa = rilievo.b*(1. - viso);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*5.*mix(uMaglia, uManiche, smoothstep(.2, .23, abs(vQ.x))), stoffa);
          float pelle = (1. - stoffa)*mix(smoothstep(.10, .2, diffuseColor.r - diffuseColor.b)*step(.12, diffuseColor.g)*step(vQ.y, uCollo + .1)*step(.75, vQ.y), smoothstep(.02, .09, diffuseColor.r - diffuseColor.b), viso);
          ${folla ? 'diffuseColor.rgb *= mix(vec3(1.), vec3(1., 1. + .1*vCome.z, 1. + .17*vCome.z)*(1. + .13*vCome.z), max(pelle, viso))*vCome.y;' : ''}
          ${scritte > 0.5 ? `if (viso < .5) {
            vec2 a = vec2((vQ.x - .035)/.135, (vQ.y - uCollo + .245)/.0546), b = vec2(.5 - vQ.x/.35, (vQ.y - uCollo + .56)/.41);
            vec4 s1 = texture2D(uPetto, a), s2 = texture2D(uSchiena, b);
            s1.a *= step(.1, vNq.z)*step(0., a.x)*step(a.x, 1.)*step(0., a.y)*step(a.y, 1.); s2.a *= step(vNq.z, -.1)*step(0., b.x)*step(b.x, 1.)*step(0., b.y)*step(b.y, 1.);
            diffuseColor.rgb = mix(mix(diffuseColor.rgb, s1.rgb*.85, s1.a), s2.rgb*.85, s2.a*.95);
          }` : ''}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.86, .54, pelle);')
        .replace('#include <normal_fragment_maps>', `vec3 mapN; mapN.xy = rilievo.xy*2. - 1.; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn*mapN);`)
        // la luce passa un poco attraverso la pelle: ombre calde invece che grigie
        .replace('#include <opaque_fragment>', `float nl = dot(normal, directionalLights[0].direction); outgoingLight += pelle*diffuseColor.rgb*directionalLights[0].color*vec3(.055, .012, .006)*smoothstep(-.35, .15, nl)*(1. - smoothstep(.15, .6, nl));
          #include <opaque_fragment>`)
    }
    m.customProgramCacheKey = () => (folla ? 'verafolla' : scritte > 0.5 ? 'vera' : 'veraliscia'); return m
  }
  const lana = new THREE.MeshStandardMaterial({ map: K.colori, bumpMap: K.rilievo, bumpScale: 1.4, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.93, envMap: env, envMapIntensity: 0.45 })
  const lanaTesa = lana.clone(); lanaTesa.side = THREE.FrontSide; lanaTesa.onBeforeCompile = sh => { sh.uniforms.uT = tempo; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat li = 1. - smoothstep(.36, .5, abs(position.x)); transformed.z += sin(position.x*13. + uT*4. + modelMatrix[3].x*9.)*.013*li; transformed.y += sin(position.x*7. - uT*2.6)*.006*li;') }; lanaTesa.customProgramCacheKey = () => 'tesa'
  const nera = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const tese = { 1: tesa(1), '-1': tesa(-1) }

  // ---------- una persona ----------
  const S = v3(), E = v3(), T = v3(), D = v3(), PO = v3(), A = v3(), B = v3(), Qg = new THREE.Quaternion(), Qw = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Mb = new THREE.Matrix4(), SU = v3(0, 1, 0), LATO = v3(1, 0, 0), Z = v3(0, 0, 1)
  const gira = (b, q) => { b.getWorldQuaternion(Qp).premultiply(q); b.parent.getWorldQuaternion(qa).invert(); b.quaternion.copy(qa.multiply(Qp)); b.updateWorldMatrix(false, true) } // ruota un osso nello spazio del mondo
  async function persona(nome, o = {}) {
    const d = indice.gente[nome], g = forma(d), G = new THREE.Group(), so = punti(Int16Array, indice.ossa.length, 16, d.so)
    g.setAttribute('skinIndex', new THREE.BufferAttribute(punti(Uint8Array, d.v, 4, d.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(punti(Uint8Array, d.v, 4, d.sw), 4, true))
    const variante = i => { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(triangoli(i)); return h }
    const corpo = variante(d.l[0]), sagoma = variante(d.l[2]); corpo.morphTargetsRelative = true; corpo.morphAttributes.position = d.mo.map(m => metri(punti(Int16Array, d.v, 8, m), 0.08, 1023))
    const ossa = indice.ossa.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.set(so[i * 8], so[i * 8 + 1], so[i * 8 + 2]).multiplyScalar(1.2 / 32767); b.quaternion.set(so[i * 8 + 4], so[i * 8 + 5], so[i * 8 + 6], so[i * 8 + 7]).normalize(); return b }); indice.padri.forEach((p, i) => p >= 0 && ossa[p].add(ossa[i]))
    const O = Object.fromEntries(ossa.map(b => [b.name, b])), riposo = new Map(ossa.map(b => [b, b.quaternion.clone()])), alto = ossa[0].position.y / 0.895
    G.add(ossa[0]); G.updateMatrixWorld(true)
    // le ossa si ricalcolano solo se la persona si e' mossa, e la scena non le attraversa a ogni fotogramma
    let mosso = true, spedito = false; const dovEra = new Float64Array(16), nodo = ossa[0]; nodo.visible = false
    nodo.updateMatrixWorld = function (forza) { const e = G.matrixWorld.elements; let uguale = !mosso; for (let i = 0; uguale && i < 16; i++) uguale = e[i] === dovEra[i]; if (uguale) return; dovEra.set(e); mosso = spedito = false; THREE.Object3D.prototype.updateMatrixWorld.call(nodo, true) }
    const scheletro = new THREE.Skeleton(ossa); scheletro.update = function () { if (spedito) return; spedito = true; THREE.Skeleton.prototype.update.call(scheletro) }
    const sfera = new THREE.Sphere(v3(0, 1, 0), 1.5), I = new THREE.Matrix4(), materiale = await pelleEStoffa(d.foto, { collo: d.collo, ...o })
    const pelle = (h, m) => { const x = new THREE.SkinnedMesh(h, m); x.bind(scheletro, I); x.boundingSphere = sfera; x.receiveShadow = true; x.renderOrder = -6; G.add(x); return x }
    const mesh = pelle(corpo, materiale); mesh.updateMorphTargets(); const facce = mesh.morphTargetInfluences
    const ombra = pelle(sagoma, nera); ombra.castShadow = true; ombra.receiveShadow = false; ombra.visible = false; ombra.frustumCulled = false
    const minuti = []
    if (d.l[1]) { const h = variante(d.l[1]); h.morphTargetsRelative = true; h.morphAttributes = corpo.morphAttributes; const c = pelle(h, new THREE.MeshStandardMaterial({ map: await immagine(`${d.foto}-c.webp`, true), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7, envMap: env, envMapIntensity: 0.4 })); c.updateMorphTargets(); c.morphTargetInfluences = facce; minuti.push(c) }
    // misure delle mani a riposo: verso delle dita e del palmo
    const dove = n => v3().setFromMatrixPosition(O[n].matrixWorld), mani = {}
    for (const [l, k] of [['L', 1], ['R', -1]]) {
      const p = dove(l + '_Hand'), f = dove(l + '_Finger2').sub(p).normalize(), w = dove(l + '_Finger4').sub(dove(l + '_Finger1')), nn = (k > 0 ? w.cross(f) : f.clone().cross(w)).normalize(), x = f.clone().cross(nn)
      mani[l] = { base: new THREE.Matrix4().makeBasis(x, f, nn).transpose(), q: O[l + '_Hand'].getWorldQuaternion(new THREE.Quaternion()), a: O[l + '_Forearm'].position.length(), b: O[l + '_Hand'].position.length(), k, catena: ['UpperArm', 'Forearm', 'Hand'].map(n => O[`${l}_${n}`]), dita: ossa.filter(b => b.name.startsWith(l + '_Finger')), clip: Array.from({ length: 18 }, () => new THREE.Quaternion()) }
    }
    // cappellino e sciarpa al collo: seguono l'osso a cui sono cuciti
    let roba = null
    if (d.roba) {
      const h = forma(d.roba), n = d.roba.v, w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 255; h.setAttribute('skinIndex', new THREE.BufferAttribute(punti(Uint8Array, n, 4, d.roba.o), 4)); h.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); const pieno = triangoli(d.roba.l[0]), poco = triangoli(d.roba.l[1]); h.setIndex(pieno); roba = pelle(h, lana); roba.castShadow = true
      const sulCollo = indice.ossa.indexOf('Spine2'), si = h.attributes.skinIndex.array; roba.userData = [pieno, poco].map(a => { const i = a.array; return { tutto: a, cappello: new THREE.BufferAttribute(i.filter((_, q) => si[i[q - (q % 3)] * 4] !== sulCollo), 1) } })
    }
    let stesa = null; if (o.alza) { stesa = new THREE.Group(); for (const h of tese[o.alza]) { const m = new THREE.Mesh(h, lanaTesa); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; stesa.add(m) } stesa.visible = false; G.add(stesa) }

    // punta un osso: il figlio finisce nella direzione data (nello spazio della persona)
    const punta = (b, figlio, dir) => { b.quaternion.copy(riposo.get(b)); b.updateWorldMatrix(false, true); A.setFromMatrixPosition(b.matrixWorld); B.setFromMatrixPosition(figlio.matrixWorld).sub(A).normalize(); Qw.setFromUnitVectors(B, D.copy(dir).applyQuaternion(Qg)); gira(b, Qw) }
    // porta il polso in un punto (spazio della persona), con dita e palmo nelle direzioni date; k = quanto, chiuse = pugno
    function braccio(l, polso, dita, palmo, k, chiuse = 0, giu = 0.6) {
      if (k < 0.002) return; mosso = true
      const m = mani[l], [su, av, ma] = m.catena, tutte = [...m.catena, ...m.dita]; tutte.forEach((b, i) => m.clip[i].copy(b.quaternion))
      G.getWorldQuaternion(Qg); su.parent.updateWorldMatrix(true, false); su.updateWorldMatrix(false, false); G.worldToLocal(S.setFromMatrixPosition(su.matrixWorld))
      T.copy(polso).sub(S); const L = clamp(T.length(), 0.1, (m.a + m.b) * 0.995); T.normalize(); const x = (m.a * m.a - m.b * m.b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, m.a * m.a - x * x))
      PO.set(m.k * 0.8, -giu, -0.25).addScaledVector(T, -PO.dot(T)).normalize(); E.copy(T).multiplyScalar(x).addScaledVector(PO, h); const verso = v3().copy(T).multiplyScalar(L).sub(E).normalize()
      punta(su, av, E.normalize()); punta(av, ma, verso)
      // mano: dita e palmo dove devono stare; un po' di torsione la prende l'avambraccio
      const y = v3().copy(dita).normalize(), z = v3().copy(palmo).addScaledVector(y, -y.dot(palmo)).normalize(), xx = v3().copy(y).cross(z), meta = new THREE.Quaternion().setFromRotationMatrix(Mb.makeBasis(xx, y, z).multiply(m.base)).multiply(m.q).premultiply(Qg)
      ma.quaternion.copy(riposo.get(ma)); ma.updateWorldMatrix(false, false); ma.getWorldQuaternion(Qw).invert().premultiply(meta); const asse = verso.applyQuaternion(Qg), giro = 2 * Math.atan2(Qw.x * asse.x + Qw.y * asse.y + Qw.z * asse.z, Qw.w); gira(av, Qw.setFromAxisAngle(asse, Math.atan2(Math.sin(giro), Math.cos(giro)) * 0.7))
      av.getWorldQuaternion(Qp).invert(); ma.quaternion.copy(Qp.multiply(meta))
      m.dita.forEach((b, i) => { b.quaternion.copy(riposo.get(b)); if (chiuse) b.quaternion.multiply(Qw.setFromAxisAngle(Z, chiuse * (i < 3 ? 0.45 : i % 3 === 0 ? 1.05 : 1.3))) })
      if (k < 0.998) tutte.forEach((b, i) => { Qw.copy(b.quaternion); b.quaternion.copy(m.clip[i]).slerp(Qw, k) })
    }
    // piega il busto in avanti e lo gira di lato, la testa resta dritta
    function piega(avanti, lato) {
      mosso = true; G.updateWorldMatrix(true, true); G.getWorldQuaternion(Qg); const gira2 = (b, a, l) => { Qw.setFromAxisAngle(SU, l).multiply(qa.setFromAxisAngle(LATO, a)); Qw.premultiply(Qg).multiply(qb.copy(Qg).invert()); gira(b, Qw) }
      gira2(O.Spine2.parent, avanti * 0.5, lato * 0.5); gira2(O.Spine2, avanti * 0.5, lato * 0.5); gira2(O.Neck, -avanti * 0.6, lato)
    }
    // gira collo e testa verso un punto del mondo, senza torcersi
    function guarda(p, k) {
      if (k < 0.01) return; mosso = true; G.updateWorldMatrix(true, true); G.getWorldQuaternion(Qg); A.setFromMatrixPosition(O.Head.matrixWorld); D.copy(p).sub(A).applyQuaternion(qb.copy(Qg).invert())
      const yaw = clamp(Math.atan2(D.x, D.z), -1.05, 1.05), pitch = clamp(Math.atan2(D.y - 0.1, Math.hypot(D.x, D.z)), -0.5, 0.35)
      for (const [b, q] of [[O.Neck, 0.4], [O.Head, 0.6]]) { Qw.setFromAxisAngle(SU, yaw * q * k).multiply(qa.setFromAxisAngle(LATO, -pitch * q * k)); Qw.premultiply(Qg).multiply(qb.copy(Qg).invert()); gira(b, Qw) }
    }
    // chi batte le mani: le braccia si stringono finche' i palmi si toccano davvero
    let stretta = 0; const stringi = () => { if (!stretta) return; G.getWorldQuaternion(Qg); for (const l of ['L', 'R']) { const b = O[l + '_UpperArm']; b.updateWorldMatrix(true, false); Qw.setFromAxisAngle(SU, mani[l].k * -stretta).premultiply(Qg).multiply(qb.copy(Qg).invert()); gira(b, Qw) } }
    const partenza = ossa[0].position.clone().setY(0.895) // non tutti i movimenti spostano il bacino: senza ripartire da qui la correzione d'altezza si sommerebbe
    const muovi = (clip, t) => { mosso = true; ossa[0].position.copy(partenza); moti[clip](ossa, t); ossa[0].position.y *= alto; stringi() }
    function accosta(clip) { for (let g = 0; g < 5; g++) { let m = 9; for (let i = 0; i < 48; i++) { muovi(clip, i / 6); G.updateMatrixWorld(true); m = Math.min(m, A.setFromMatrixPosition(O.L_Finger2.matrixWorld).distanceTo(B.setFromMatrixPosition(O.R_Finger2.matrixWorld))) } stretta = clamp(stretta + (m - 0.045) / 0.95, -0.3, 0.4) } }
    // da lontano meno triangoli; con la sciarpa fra le mani resta solo il cappellino
    let quanto = 0, inMano = 0; const pezzi = [d.l[0], d.l[3], d.l[2]].map(triangoli), taglia = (k = quanto, alta = inMano) => {
      if (k !== quanto) corpo.setIndex(pezzi[k]); if (roba && (k !== quanto || alta !== inMano)) { const u = roba.userData[k ? 1 : 0]; roba.geometry.setIndex(alta ? u.cappello : u.tutto); roba.visible = roba.geometry.index.count > 0 }
      quanto = k; inMano = alta
    }
    return { accosta, taglia, nome, G, O, facce, ossa, scheletro, d, mesh, ombra, roba, stesa, minuti, alto, mani, braccio, piega, guarda, muovi, dura: clip => indice.moti[clip].n / indice.moti[clip].fps, faccia(k, v) { facce[ESP[k]] = v } }
  }

  // chi e' lontano: stessi colori, luce semplice e niente rilievi
  async function daLontano(foto, folla) {
    const [map, rilievi] = await Promise.all([immagine(`${foto}${t}.webp`, true), immagine(`${foto}-r${t}.webp`)]), m = new THREE.MeshLambertMaterial({ map })
    m.onBeforeCompile = sh => {
      folla(sh); sh.uniforms.uRilievi = { value: rilievi }
      sh.fragmentShader = 'uniform sampler2D uRilievi; varying vec4 vChi, vCome;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float viso = step(.5, vMapUv.x), stoffa = texture2D(uRilievi, vMapUv).b*(1. - viso), pelle = max(viso, (1. - stoffa)*smoothstep(.10, .2, diffuseColor.r - diffuseColor.b)*step(.12, diffuseColor.g));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*5.*vChi.rgb, stoffa);
        diffuseColor.rgb *= mix(vec3(1.), vec3(1., 1. + .1*vCome.z, 1. + .17*vCome.z)*(1. + .13*vCome.z), pelle)*vCome.y*1.08;`)
    }
    m.customProgramCacheKey = () => 'verilontani'; return m
  }

  // ---------- la stessa persona ripetuta nella folla: i movimenti stanno in un'immagine e li applica la scheda video ----------
  const NO = indice.ossa.length, comuni = { uT: tempo, uSalto: salto, uAlza: alza }
  const daFoglio = (mossa, quante, su, giu) => sh => { // ogni riga una posa: tre pixel per osso. In fondo le pose a braccia alzate e quelle di chi sta affacciato
    Object.assign(sh.uniforms, comuni, { uMossa: { value: mossa }, uQuante: { value: new THREE.Vector3(quante, su, giu) } })
    sh.vertexShader = `attribute vec4 oi, ow, aChi, aCome; uniform sampler2D uMossa; uniform vec3 uQuante; uniform float uT, uSalto, uAlza; varying vec4 vChi, vCome;
      mat4 osso(int riga) { mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { if (ow[i] < .01) continue; int x = int(oi[i] + .5)*3; m += ow[i]*mat4(texelFetch(uMossa, ivec2(x, riga), 0), texelFetch(uMossa, ivec2(x + 1, riga), 0), texelFetch(uMossa, ivec2(x + 2, riga), 0), vec4(0., 0., 0., 1.)); } return transpose(m); }
      float quantoSu() { return aCome.x < 0. ? 0. : smoothstep(0., .4, uAlza - aCome.x*.6); }
      mat4 posa() {
        float f = mod(uT*(10.5 + 3.*fract(aChi.w*7.3)) + aChi.w*uQuante.x*5.3, uQuante.x), i = floor(f), su = quantoSu(); mat4 m;
        if (aCome.x < -1.5) { float g = mod(uT*6. + aChi.w*uQuante.z*3.7, uQuante.z), j = floor(g), b = uQuante.x + uQuante.y; return osso(int(b + j))*(1. - g + j) + osso(int(b + mod(j + 1., uQuante.z)))*(g - j); } // affacciato
        if (aCome.w > .5) return su > .5 ? osso(int(uQuante.x + floor(mod(uT*12. + aChi.w*uQuante.y*3.7, uQuante.y)))) : osso(int(i)); // lontano: una posa sola
        if (su < .999) m = osso(int(i))*(1. - f + i) + osso(int(mod(i + 1., uQuante.x)))*(f - i);
        if (su > .001) { float g = mod(uT*12. + aChi.w*uQuante.y*3.7, uQuante.y), j = floor(g); mat4 n = osso(int(uQuante.x + j))*(1. - g + j) + osso(int(uQuante.x + mod(j + 1., uQuante.y)))*(g - j); m = su < .999 ? m*(1. - su) + n*su : n; }
        return m;
      }
` + sh.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 mossa = posa(); vec3 objectNormal = normalize(mat3(mossa)*normal);')
      .replace('#include <begin_vertex>', `vec3 transformed = (${sh.vertexShader.includes('#include <beginnormal_vertex>') && !sh.vertexShader.includes('vHighPrecisionZW') ? 'mossa' : 'posa()'}*vec4(position, 1.)).xyz; transformed.y += abs(sin(uT*3.4 + aChi.w*.9))*.06*uSalto*step(.4, aChi.w)*step(-1.5, aCome.x); vChi = aChi; vCome = aCome;`)
  }
  const buio = folla => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = folla; m.customProgramCacheKey = () => 'ombrafolla'; return m }
  const generica = stampa(tela(2048, 1024, (x, W) => { // sciarpe giallorosse qualsiasi e cappellini senza scritte
    const base = y => { x.fillStyle = '#7b1a2a'; x.fillRect(90, y, W - 180, 256); x.lineWidth = 6; for (let i = 0; i < 32; i++) for (const s of [0, 1]) { x.strokeStyle = i % 2 ? '#e79f12' : '#c98208'; x.beginPath(); x.moveTo(s ? W - 92 : 92, y + i * 8 + 4); x.lineTo(s ? W - 5 - (i % 3) * 9 : 5 + (i % 3) * 9, y + i * 8 + 4); x.stroke() } }
    base(0); x.fillStyle = '#e8a313'; x.fillRect(90, 20, W - 180, 30); x.fillRect(90, 206, W - 180, 30); x.font = '150px "Russo One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const k of [0.27, 0.73]) x.fillText('ROMA', W * k, 134)
    base(256); x.fillStyle = '#e8a313'; for (let i = 0; i < 6; i++) x.fillRect(90 + ((i * 2 + 1) * (W - 180)) / 13, 256, (W - 180) / 13, 256)
    x.fillStyle = '#fff'; x.fillRect(W * 0.53, 520, W * 0.47, 504)
  }))
  async function gregge(nome, clip) {
    const p = await persona(nome), { d } = p, A = clip === 'm_cheer_03' ? 60 : 84, B = 25, C = 25, dati = new Float32Array(NO * 3 * 4 * (A + B + C)), M = new THREE.Matrix4(), g = p.mesh.geometry, polso = v3(), dita = v3(), palmo = v3(0, 0, 1)
    if (/clap/.test(clip)) p.accosta(clip)
    const scrivi = r => { p.G.updateMatrixWorld(true); p.ossa.forEach((b, i) => { const e = M.multiplyMatrices(b.matrixWorld, p.scheletro.boneInverses[i]).elements, q = (r * NO + i) * 12; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) dati[q + k * 4 + c] = e[c * 4 + k] }) }
    for (let i = 0; i < A; i++) { p.muovi(clip, (i / A) * p.dura(clip)); scrivi(i) } await respiro()
    for (let i = 0; i < B; i++) { const a = (i / B) * 6.2832; p.muovi('m_idle_breathe_01', 0); for (const [l, k] of [['L', 1], ['R', -1]]) { polso.set(k * 0.43 + Math.sin(a) * 0.04, 1.85 + k * Math.sin(a) * 0.018, 0.09); p.braccio(l, polso, dita.set(-k * 0.3, 0.93, 0.1), palmo, 1, 0.95, 0.35) } scrivi(A + i) } await respiro()
    // affacciati: busto un po' in avanti, avambracci incrociati sul bordo della balconata
    for (let i = 0; i < C; i++) { const a = (i / C) * 6.2832, giro = v3(); p.muovi('m_idle_breathe_01', 0); p.piega(0.2 + Math.sin(a) * 0.012, Math.sin(a) * 0.05); for (const [l, k] of [['L', 1], ['R', -1]]) { polso.set(-k * 0.02, 1.2 + (k > 0 ? 0.045 : 0), k > 0 ? 0.43 : 0.36); p.braccio(l, polso, giro.set(-k, -0.08, 0.12), v3(0, -1, 0.1), 1, 0.35, 0.25) } scrivi(A + B + i) } await respiro()
    const mossa = new THREE.DataTexture(dati, NO * 3, A + B + C, THREE.RGBAFormat, THREE.FloatType); mossa.needsUpdate = true
    const folla = daFoglio(mossa, A, B, C), pos = g.attributes.position.clone(); for (const [e, k] of [['aa', /cheer/.test(clip) ? 0.4 : 0.1], ['ride', 0.2], ['chiude', 0.16]]) { const m = g.morphAttributes.position[ESP[e]].array; for (let i = 0; i < m.length; i++) pos.array[i] += m[i] * k }
    const con = (h, posizioni, i) => { const n = new THREE.InstancedBufferGeometry(); n.setAttribute('position', posizioni); n.setAttribute('normal', h.attributes.normal); n.setAttribute('uv', h.attributes.uv); n.setAttribute('oi', h.attributes.skinIndex); n.setAttribute('ow', h.attributes.skinWeight); n.setIndex(i); return n }
    const variante = m => { m.onBeforeCompile = folla; return m }, livelli = [0, 3, 2, 4].map(l => con(g, pos, triangoli(d.l[l])))
    const materiale = await pelleEStoffa(d.foto, { collo: d.collo, folla }), semplice = await daLontano(d.foto, folla), ciuffi = d.l[1] && [con(g, pos, triangoli(d.l[1])), variante(new THREE.MeshStandardMaterial({ map: await immagine(`${d.foto}-c.webp`, true), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7 }))]; if (ciuffi) ciuffi[1].customProgramCacheKey = () => 'ciuffifolla'
    let roba = null; if (p.roba) {
      const h = p.roba.geometry, m = new THREE.MeshStandardMaterial({ map: generica, bumpMap: K.rilievo, bumpScale: 1.4, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.93 }), sciarpa = p.roba.userData.map(u => u.cappello.count < u.tutto.count ? con(h, h.attributes.position, u.tutto) : null), cappello = p.roba.userData.map(u => u.cappello.count ? con(h, h.attributes.position, u.cappello) : null)
      m.onBeforeCompile = sh => { folla(sh); sh.fragmentShader = 'varying vec4 vChi, vCome;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.y < .49) diffuseColor.rgb *= vChi.w > .66 ? vec3(.17, .012, .03) : vChi.w > .3 ? vec3(.012) : vec3(.03, .035, .06); diffuseColor.rgb *= vCome.y;') }; m.customProgramCacheKey = () => 'robafolla'
      roba = { m, sciarpa, cappello }
    }
    return { nome, livelli, materiale, semplice, ciuffi, roba, buio: buio(folla) }
  }

  return { persona, gregge, env }
}

// chi canta, chi sbatte gli occhi: la faccia di ognuno, a tempo suo
export function viso(p, t, f, canta) {
  const b = (t * 0.27 + f * 0.61) % 1, chiude = b < 0.035 ? Math.sin((b / 0.035) * Math.PI) : 0; p.faccia('chiude', 0.16 + 0.84 * chiude)
  const a = canta * smoothstep(Math.sin(t * 0.9 + f), -0.7, 0.1), s = Math.sin(t * 6.1 + f * 3) * 0.5 + 0.5, w = Math.sin(t * 2.3 + f) * 0.5 + 0.5
  p.faccia('aa', a * (0.12 + 0.5 * s) * (0.4 + 0.6 * w)); p.faccia('oo', a * (1 - w) * 0.45 * (1 - s * 0.5)); p.faccia('cigli', a * 0.3); p.faccia('ride', 0.12 + 0.3 * (1 - a) * (Math.sin(t * 0.4 + f * 2) * 0.5 + 0.5))
}
