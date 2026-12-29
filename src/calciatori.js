// I calciatori: stessa gente vera del pubblico (Microsoft Rocketbox, licenza MIT in public/persone), in divisa e con gli scarpini.
// Corpo, otto volti e pose li prepara strumenti/persone/calciatori. Qui si caricano e si disegnano; chi va dove lo decide giocatori.js.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const colore = c => new THREE.Vector3(...new THREE.Color(c).toArray())
// maglia, calzoncini, calzettoni, profili e numero: Roma, avversari, i due portieri, arbitro
const DIVISE = [['#8c1226', '#efeae0', '#8c1226', '#f5b21a'], ['#f2f2f2', '#1a2036', '#f2f2f2', '#1a2036'], ['#2f8f4e', '#1d5c33', '#2f8f4e', '#ffffff'], ['#e88a1c', '#1c1c20', '#e88a1c', '#1c1c20'], ['#1b1c21', '#1b1c21', '#1b1c21', '#c9cf1a']].flat().map(colore)
const SCARPINI = ['#ffffff', '#26262a', '#e8d21e', '#ffffff', '#d8341f'].map(colore)

export async function caricaCalciatori({ renderer, base, leggero, env, quanti }) {
  const t = leggero ? '-tel' : '', via = `${base}persone/calciatori`
  const immagine = async (nome, srgb) => { const x = await new THREE.TextureLoader().loadAsync(nome); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = leggero ? 2 : 8; renderer.initTexture(x); return x }
  const [r, map, normalMap] = await Promise.all([fetch(`${via}${t}.bin`).then(r => { if (!r.ok) throw new Error('calciatori: ' + r.status); return r.arrayBuffer() }), immagine(`${via}${t}.webp`, true), immagine(`${via}-r${t}.webp`), MeshoptDecoder.ready])
  const n = new Uint32Array(r, 0, 1)[0], I = JSON.parse(new TextDecoder().decode(new Uint8Array(r, 4, n))), pezzo = ([da, l]) => new Uint8Array(r, 4 + n + da, l)
  const punti = (Tipo, v, passo, p) => { const a = new Tipo((v * passo) / Tipo.BYTES_PER_ELEMENT); MeshoptDecoder.decodeVertexBuffer(new Uint8Array(a.buffer), v, passo, pezzo(p)); return a }
  const pose = new THREE.DataTexture(new Uint16Array(pezzo(I.foglio).slice().buffer), I.ossa * 3, I.n * I.clip, THREE.RGBAFormat, THREE.HalfFloatType); pose.needsUpdate = true

  // i numeri sulla schiena
  const tela = document.createElement('canvas'); tela.width = 11 * 128; tela.height = 144
  { const x = tela.getContext('2d'); x.font = '124px "Russo One"'; x.textAlign = 'center'; x.fillStyle = '#fff'; for (let i = 0; i < 11; i++) x.fillText(String(i + 1), 64 + i * 128, 118, 118) }
  const numeri = new THREE.CanvasTexture(tela); numeri.anisotropy = 4

  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 })
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uPose: { value: pose }, uNumeri: { value: numeri }, uDivise: { value: DIVISE }, uScarpini: { value: SCARPINI }, uToni: { value: I.volti.map(v => new THREE.Vector3(...v.tono)) } })
    // aPasso = momento del passo per le due andature, quale andatura, quanto della successiva; aCalcio = momento, quanto; aDati = divisa, numero, volto, scarpini
    sh.vertexShader = `attribute vec4 oi, ow, aPasso, aDati; attribute vec2 aCalcio; uniform sampler2D uPose; uniform vec3 uDivise[20], uScarpini[5], uToni[${I.volti.length}];
      varying vec3 vQ, vNq, vMaglia, vCalzoncini, vCalze, vProfilo, vScarpe, vTono; varying float vNumero;
      mat4 osso(int riga) { mat4 m = mat4(0.); for (int i = 0; i < 4; i++) { if (ow[i] < .01) continue; int x = int(oi[i] + .5)*3; m += ow[i]*mat4(texelFetch(uPose, ivec2(x, riga), 0), texelFetch(uPose, ivec2(x + 1, riga), 0), texelFetch(uPose, ivec2(x + 2, riga), 0), vec4(0., 0., 0., 1.)); } return transpose(m); }
      mat4 istante(float clip, float f) { f = fract(f)*${I.n}.; float i = floor(f), da = clip*${I.n}.; return osso(int(da + i))*(1. - f + i) + osso(int(da + mod(i + 1., ${I.n}.)))*(f - i); }
      mat4 posa() {
        mat4 m = mat4(0.); if (aPasso.w < .99) m += istante(aPasso.z, aPasso.x)*(1. - aPasso.w); if (aPasso.w > .01) m += istante(aPasso.z + 1., aPasso.y)*aPasso.w;
        if (aCalcio.y > .01) m = m*(1. - aCalcio.y) + istante(${I.clip - 1}., min(aCalcio.x, .95))*aCalcio.y;
        return m;
      }
` + sh.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 mossa = posa(); vec3 objectNormal = normalize(mat3(mossa)*normal);')
      .replace('#include <begin_vertex>', `vec3 transformed = (mossa*vec4(position, 1.)).xyz; vQ = position; vNq = normal; vNumero = aDati.y; vTono = uToni[int(aDati.z + .5)]; vScarpe = uScarpini[int(aDati.w + .5)];
        int dv = int(aDati.x + .5)*4; vMaglia = uDivise[dv]; vCalzoncini = uDivise[dv + 1]; vCalze = uDivise[dv + 2]; vProfilo = uDivise[dv + 3];`)
    sh.fragmentShader = `uniform sampler2D uNumeri; varying vec3 vQ, vNq, vMaglia, vCalzoncini, vCalze, vProfilo, vScarpe, vTono; varying float vNumero;
` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 rilievo = texture2D(normalMap, vNormalMapUv).xyz; vec2 px = vec2(vMapUv.x*2048., (1. - vMapUv.y)*1536.); float viso = step(1024., max(px.x, px.y)), stoffa = rilievo.b*(1. - viso), lato = min(px.x, 1024. - px.x), pelle = 1. - stoffa;
        vec2 b = vec2(.5 - vQ.x/.27, (vQ.y - ${(I.collo - 0.43).toFixed(3)})/.29); float cifra = texture2D(uNumeri, vec2((clamp(b.x, .02, .98) + vNumero - 1.)/11., b.y)).a; // letta fuori dai rami: dentro, ai bordi verrebbe un contorno
        if (viso < .5) {
          bool corti = lato < 327. && px.y < (lato < 295. ? 210. : 310.), calze = lato < 262. && px.y > 300. && px.y < 600., scarpa = stoffa < .5 && px.y > 700. && lato > 205. && diffuseColor.r - diffuseColor.b < .1;
          float profilo = clamp(1.25 - 1.25*diffuseColor.g/max(diffuseColor.r, .01), 0., 1.); vec3 tinta = corti ? vCalzoncini : calze ? vCalze : vMaglia;
          if (!corti && !calze) {
            if (vNumero > .5 && vNq.z < -.1 && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) profilo = max(profilo, cifra);
            vec2 s = vec2(abs(vQ.x - .075)/.021, (vQ.y - ${(I.collo - 0.19).toFixed(3)})/.028); if (vNq.z > .1 && s.y < 1. && s.x < min(1., 1.05 + s.y*.75) && s.y > -1.3) profilo = 1.; // stemma sul petto
          }
          if (calze) profilo = max(profilo, step(px.y, 362.)*step(338., px.y));
          vec3 panno = vec3(diffuseColor.r*5.)*mix(tinta, vProfilo, profilo);
          diffuseColor.rgb = scarpa ? diffuseColor.rgb*vScarpe : mix(diffuseColor.rgb*vTono, panno, stoffa); if (scarpa) pelle = 0.;
        } else pelle *= smoothstep(.02, .09, diffuseColor.r - diffuseColor.b);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.82, .5, pelle);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN; mapN.xy = rilievo.xy*2. - 1.; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn*mapN);')
  }
  m.customProgramCacheKey = () => 'calciatore'

  const reti = d => {
    const p = punti(Int16Array, d.v, 8, d.p), pos = new Float32Array(d.v * 3); for (let i = 0; i < d.v; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (p[i * 4 + k] / 8191) * 2.2
    const comuni = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(punti(Int8Array, d.v, 4, d.n), 4), 3, 0, true), uv: new THREE.BufferAttribute(punti(Uint16Array, d.v, 4, d.t), 2, true), oi: new THREE.BufferAttribute(punti(Uint8Array, d.v, 4, d.si), 4), ow: new THREE.BufferAttribute(punti(Uint8Array, d.v, 4, d.sw), 4, true) }
    return d.l.map(([da, l, k]) => {
      const g = new THREE.BufferGeometry(), i = new Uint16Array(k); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), k, 2, pezzo([da, l])); g.setIndex(new THREE.BufferAttribute(i, 1))
      for (const a in comuni) g.setAttribute(a, comuni[a]); for (const [a, q] of [['aPasso', 4], ['aCalcio', 2], ['aDati', 4]]) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(quanti * q), q).setUsage(THREE.DynamicDrawUsage))
      const x = new THREE.InstancedMesh(g, m, quanti); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.receiveShadow = true; x.count = 0; return x
    })
  }
  return { corpo: reti(I.corpo), volti: I.volti.map(reti), passi: I.passi }
}
