// Le persone scolpite da strumenti/scolpisci.py: caricamento e materiali.
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RUMORE, uRumore } from './rumore.js'

export const SCALA = 2.2 // le posizioni sono salvate fra -1 e 1
const ZONE = ['maglia', 'pelle', 'calzoni', 'scarpe', 'capelli', 'labbra', 'suola', 'sciarpa', 'bocca'] // stesso ordine dello script

// file fatti da strumenti/snellisci.mjs. "dopo" = aspetta quest'altra cosa prima di scaricare
export async function caricaModelli(url, dopo) {
  await dopo?.catch(() => {})
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`)
  const [b] = await Promise.all([r.arrayBuffer(), MeshoptDecoder.ready]), n = new Uint32Array(b, 0, 1)[0], indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), forme = {}
  const pezzo = ([da, l]) => new Uint8Array(b, 4 + n + da, l)
  for (const [nome, { v, p, n: nz, l }] of Object.entries(indice)) {
    const punti = new Int16Array(v * 4), versi = new Int8Array(v * 4)
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(punti.buffer), v, 8, pezzo(p)); MeshoptDecoder.decodeVertexBuffer(new Uint8Array(versi.buffer), v, 4, pezzo(nz))
    forme[nome] = forma(punti, versi, l.map(([da, quanti, k]) => { const i = new Uint16Array(k); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), k, 2, pezzo([da, quanti])); return i }))
  }
  return forme
}
// una geometria per livello di dettaglio, tutte sugli stessi punti: g.livelli[0] e' g
function forma(punti, versi, indici) {
  const p = new THREE.InterleavedBuffer(punti, 4), n = new THREE.InterleavedBuffer(versi, 4), pos = new THREE.InterleavedBufferAttribute(p, 3, 0, true), nor = new THREE.InterleavedBufferAttribute(n, 3, 0, true), zona = new THREE.InterleavedBufferAttribute(n, 1, 3), buio = new THREE.InterleavedBufferAttribute(p, 1, 3, true)
  const livelli = indici.map(i => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('zona', zona); g.setAttribute('buio', buio); g.setIndex(new THREE.BufferAttribute(i, 1)); return g })
  livelli[0].computeBoundingSphere(); for (const g of livelli) g.boundingSphere = livelli[0].boundingSphere
  return Object.assign(livelli[0], { livelli, grezzo: { punti, versi, indici } })
}
// piu' pezzi della stessa persona in un oggetto solo: [forma, scala x, y, z]
export function unisci(pezzi) {
  const tot = pezzi.reduce((s, [g]) => s + g.grezzo.punti.length, 0), punti = new Int16Array(tot), versi = new Int8Array(tot), da = []; let q = 0
  for (const [g, x = 1, y = 1, z = 1] of pezzi) { const { punti: p, versi: v } = g.grezzo; da.push(q / 4); versi.set(v, q); for (let i = 0; i < p.length; i += 4) { punti[q + i] = p[i] * x; punti[q + i + 1] = p[i + 1] * y; punti[q + i + 2] = p[i + 2] * z; punti[q + i + 3] = p[i + 3] } q += p.length }
  const Tipo = tot / 4 > 65535 ? Uint32Array : Uint16Array
  return forma(punti, versi, pezzi[0][0].grezzo.indici.map((_, k) => { const l = pezzi.map(([g]) => g.grezzo.indici[k]), r = new Tipo(l.reduce((s, i) => s + i.length, 0)); let o = 0; l.forEach((i, j) => { for (const x of i) r[o++] = x + da[j] }); return r }))
}
// figura semplice che fa solo ombra: davanti alla camera non si disegna mai
const niente = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
export function soloOmbra(g, posti = 1, side = THREE.FrontSide) {
  const m = new THREE.InstancedMesh(g, side === THREE.FrontSide ? niente : new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side }), posti); m.setMatrixAt(0, new THREE.Matrix4())
  m.castShadow = true; m.frustumCulled = m.visible = false; m.count = 0; m.userData.quanti = 1
  m.onBeforeShadow = () => { m.count = m.userData.quanti }; m.onAfterShadow = () => { m.count = 0 }
  return m
}

// volto dipinto sulla forma: q in metri, pelo = colore dei capelli
const VOLTO = `
  vec3 volto(vec3 pelle, vec3 q, vec3 pelo, float barba, float fine_, float larga){
    vec3 c = pelle; vec2 f = vec2(abs(q.x), q.y - 1.645); float avanti = smoothstep(.03, .07, q.z);
    c *= mix(vec3(1.), vec3(1.04, .88, .84), avanti*(smoothstep(.03, 0., length(f - vec2(.045, -.022))) + .8*smoothstep(.02, 0., length(f - vec2(0., -.034)))));
    c *= 1. - .3*avanti*smoothstep(.021, .008, length((f - vec2(.032, 0.))*vec2(1., 1.5)));
    float ciglio = smoothstep(.0066, .003, abs(f.y - .0205 - .17*(f.x - .014) + 20.*pow(max(0., f.x - .036), 2.))) * smoothstep(.009, .015, f.x) * smoothstep(.058, .048, f.x) * avanti;
    c = mix(c, pelo, ciglio*(.6 + .4*fine_));
    float giu = smoothstep(-.012, -.05, f.y + .19*max(0., .07 - q.z)) * smoothstep(-.16, -.115, f.y) * smoothstep(-.055, -.012, q.z);
    giu *= smoothstep(.75, 1.15, length((f - vec2(0., -.066))/vec2(.026, .0125))) * smoothstep(.008, .02, length((f - vec2(0., -.04))*vec2(.8, 1.)));
    c = mix(c, pelo*1.15, giu*barba*(.5 + .5*fine_));
    // attaccatura dei capelli sfumata
    float cuoio = min(-(q.z - .058)*.72 + (f.y - .052)*.9, f.y + .052 - .5*clamp(q.z + .045, -1., 0.));
    return mix(c, pelo, smoothstep(-.016, .002, cuoio + (fine_ - .5)*.014 + (larga - .5)*.006));
  }`

// persona vista da vicino: colori per zona, trama della stoffa, barba e sopracciglia, stampe della maglietta che seguono le pieghe
export function vestito(colori, { barba = 0, petto = null, schiena = null, braccio = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 })
  if (braccio) m.defines.BRACCIO = 1
  const c = ZONE.map(z => new THREE.Color(colori[z] || '#222'))
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRumore, uC: { value: c }, uC7: { value: c[7] }, uBarba: { value: barba }, uPelo: { value: new THREE.Color(colori.capelli) }, uPetto: { value: petto }, uSchiena: { value: schiena } })
    sh.vertexShader = `attribute float zona, buio; varying float vBuio; uniform vec3 uC[9]; varying vec3 vTinta, vDove, vVerso; varying float vPelle, vMaglia, vLucido, vLana;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBuio = buio; int z = int(zona + .5); vTinta = uC[z]; vDove = position*${SCALA}; vVerso = normal; vPelle = z == 1 || z == 5 ? 1. : 0.; vMaglia = z == 0 ? 1. : 0.; vLana = z == 7 && vDove.y > 1.3 ? 1. : 0.; vLucido = z == 5 || z == 8 ? .45 : z == 1 ? .28 : z == 3 ? .3 : 0.;`)
    sh.fragmentShader = `uniform sampler2D uPetto, uSchiena; uniform vec3 uPelo, uC7; uniform float uBarba; varying vec3 vTinta, vDove, vVerso; varying float vPelle, vMaglia, vLucido, vLana, vBuio;\n${RUMORE}\n${VOLTO}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 q = vDove; float fine_ = nube(q*420.), larga = nube(q*34.);
        diffuseColor.rgb = vTinta * mix(.84 + .3*larga + .12*(fine_ - .5), .93 + .1*larga + .06*(fine_ - .5), vPelle);
        if (vPelle > .5 && q.y > 1.5 && abs(q.x) < .11 && abs(q.z) < .16) diffuseColor.rgb = volto(diffuseColor.rgb, q, uPelo, uBarba, fine_, larga);
        if (vPelle > .5) diffuseColor.rgb *= 1. - .38*smoothstep(1.625, 1.668, q.y)*step(.02, q.z); // visiera
        if (vLana > .5) { // maglia a coste e le due righe
          float giroL = atan(q.x, q.z - .01), h = q.y - .26*(q.z - .1) - .006*sin(giroL*3.), coste = .5 + .5*sin(giroL*150.);
          vec3 filo = uC7.r > .3 ? vec3(.17, .012, .025) : vec3(.6, .29, .012);
          diffuseColor.rgb = mix(diffuseColor.rgb, filo, max(smoothstep(.0052, .0042, abs(h - 1.592)), smoothstep(.0052, .0042, abs(h - 1.574)))*.95);
          diffuseColor.rgb *= .74 + .3*coste + .14*fine_; diffuseColor.rgb *= .68 + .32*smoothstep(1.44, 1.56, q.y);
        }
        if (vMaglia > .5) {
          vec2 a = vec2((q.x - .04)/.142, (q.y - 1.247)/.0574), b = vec2(.5 - q.x/.37, (q.y - .93)/.434);
          if (vVerso.z > .1 && all(greaterThan(a, vec2(0.))) && all(lessThan(a, vec2(1.)))) { vec4 s = texture2D(uPetto, a); diffuseColor.rgb = mix(diffuseColor.rgb, s.rgb*.9, s.a); }
          if (vVerso.z < -.1 && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) { vec4 s = texture2D(uSchiena, b); diffuseColor.rgb = mix(diffuseColor.rgb, s.rgb*.9, s.a*(.9 + .1*fine_)); }
        }`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef BRACCIO
        { // il braccio di chi sale e' a due palmi dagli occhi: grinze della giacca, polsino a coste con una riga gialla, pelle con pieghe e vene
          vec3 q = vDove; float alto, giroB = atan(q.x - .3, q.z), polso = smoothstep(1.052, 1.056, q.y);
          if (vPelle > .5) {
            float nocche = 0.; for (int i = 0; i < 3; i++) { float y = i == 0 ? 1.252 : i == 1 ? 1.279 : 1.3; nocche += smoothstep(.0035, .0, abs(q.y - y + (q.x - .3)*(q.x - .3)*6. - .002*sin(q.x*900.)))*step(1.24, q.y); }
            float vene = smoothstep(.12, .0, abs(nube(vec3(q.x*48., q.y*17., 3.)) - .5))*step(vVerso.z, -.2)*smoothstep(1.24, 1.2, q.y);
            alto = nube(q*520.)*.05 + nube(vec3(q.x*260., q.y*90., q.z*260.))*.1 - nocche*.1 + vene*.16;
            diffuseColor.rgb *= (.9 + .2*nube(q*38.))*(1. - .22*nocche); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.08, .8, .74), smoothstep(1.27, 1.31, q.y)*.5 + .25*smoothstep(.55, .7, nube(q*24.))); diffuseColor.rgb *= 1. - vene*vec3(.12, .05, .02);
          } else {
            alto = mix(nube(vec3(q.x*20., q.y*34., q.z*20.) + nube(q*11.)*2.4)*1.7 + nube(q*170.)*.12, .5 + .5*sin(giroB*46.), polso);
            diffuseColor.rgb = mix(diffuseColor.rgb*(.7 + .6*nube(q*30.)), mix(vec3(.2, .008, .025), vec3(.75, .36, .01), step(abs(q.y - 1.083), .007))*(.55 + .45*alto), polso);
          }
          vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
          vec3 gr = sign(det)*(dFdx(alto)*r1 + dFdy(alto)*r2); normal = normalize(abs(det)*normal - gr*mix(.006, .0045, vPelle)*(gl_FrontFacing ? 1. : -1.));
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor -= vLucido*(.7 + .6*fine_);')
      .replace('#include <opaque_fragment>', `
        float orlo = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
        { float chiuso = clamp(vBuio*1.25, 0., 1.); outgoingLight *= mix(vec3(1.), mix(vec3(.16, .15, .2), vec3(.42, .2, .15), vPelle), chiuso); }
        outgoingLight += diffuseColor.rgb*vPelle*vec3(.16, .045, .03) + orlo*mix(vec3(.05, .022, .016), vec3(.16, .06, .035), vPelle)*(.5 + .5*normal.y);
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'vestito' + braccio
  return m
}

// Teste per chi ti passa accanto: volto scolpito del gruppo, occhi veri e quattro modi di portare i capelli
export function teste(gruppo, folla) {
  const g = new THREE.SphereGeometry(0.0118, 12, 8), p = g.attributes.position, n = g.attributes.normal, q = p.count, punti = new Int16Array(q * 8), versi = new Int8Array(q * 8), I = [...g.index.array]
  ;[1, -1].forEach((l, k) => { for (let i = 0; i < q; i++) { const o = (k * q + i) * 4; punti.set([p.getX(i) + l * 0.032, p.getY(i) + 1.6445, p.getZ(i) + 0.0768].map(x => (x / SCALA) * 32767), o); versi.set([n.getX(i) * 127, n.getY(i) * 127, n.getZ(i) * 127, 9], o) } })
  const occhi = { grezzo: { punti, versi, indici: [Uint16Array.from([...I, ...I.map(i => i + q)])] } }, prima = f => ({ grezzo: { ...f.grezzo, indici: [f.grezzo.indici[Math.min(1, f.grezzo.indici.length - 1)]] } })
  const { testa, canta, capelli, fascia } = gruppo, { berretto, ciuffo } = folla
  return [[testa, capelli], [testa, ciuffo], [canta, berretto], [testa, fascia, berretto]].map(l => unisci([...l.map(f => [prima(f)]), [occhi]]))
}
export const specchia = g => { // la stessa persona con l'altra mano
  const { punti, versi, indici } = g.grezzo, p = punti.slice(), v = versi.slice(); for (let i = 0; i < p.length; i += 4) { p[i] = -p[i]; v[i] = -v[i] }
  return forma(p, v, indici.map(l => { const r = l.slice(); for (let i = 0; i < r.length; i += 3) { r[i] = l[i + 1]; r[i + 1] = l[i] } return r }))
}
// Il carattere di una persona (un numero fra 0 e 1) viaggia nei decimali del rosso della giacca: cosi' scheda video e pagina scelgono le stesse cose
export const conCarattere = (c, k) => [Math.fround(Math.floor(c.r * 1023) + Math.min(0.998, Math.max(0.002, k))), c.g, c.b]
export const testaDi = k => { const f = k % 1, h3 = (f * 417.3) % 1, h5 = (f * 23.7) % 1; return Math.floor(h3 * 6) >= 4 ? (h5 < 0.5 ? 3 : 2) : h5 < 0.5 ? 0 : 1 } // chi ha il berretto a volte ha anche la sciarpa sul naso

// gente intorno: una sola chiamata per posa, i colori li sceglie la scheda video persona per persona.
// vicino = chi sta a un passo: stoffe in rilievo, pelle e capelli. cinque = braccio che si alza quando arrivi
export function folla(tempo, salto, scuro = 1, { occhi = { value: new THREE.Vector3(0, -99, 0) }, vicino = false, cinque = 0, leggero = false } = {}) {
  const m = new THREE.MeshLambertMaterial()
  if (vicino) m.defines = { VICINO: 1, ...(cinque && { CINQUE: cinque.toFixed(1) }), ...(leggero && { LEGGERO: 1 }) }
  const v = (...a) => `vec3[${a.length}](${a.map(x => { const c = new THREE.Color(x); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})` }).join(',')})`
  m.onBeforeCompile = sh => {
    sh.uniforms.uRumore = uRumore; sh.uniforms.uT = tempo; sh.uniforms.uS = salto; sh.uniforms.uScuro = { value: scuro }; sh.uniforms.uOcchi = occhi
    sh.vertexShader = `attribute float zona, buio; varying float vBuio; uniform float uT, uS; uniform vec3 uOcchi; varying vec3 vTinta, vDove, vPelo; varying float vPelle, vGiacca, vFase, vZona;\n` + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 pm = position*${SCALA}; float giraT = 0., colloT = 0., cinqueK = 0., cinqueP = 0.;
      #ifdef USE_INSTANCING
      float fase = .5;
      #ifdef USE_INSTANCING_COLOR
      fase = fract(instanceColor.r);
      #endif
      // la testa si guarda in giro, e quasi tutti si girano verso chi gli passa accanto
      vec3 vs = uOcchi - instanceMatrix[3].xyz; float dist = length(vs.xz), verso = atan(dot(vs, instanceMatrix[0].xyz), dot(vs, instanceMatrix[2].xyz));
      float ozio = sin(uT*(.35 + .3*fase) + fase*50.)*.3 + sin(uT*.83 + fase*91.)*.12, attento = smoothstep(4.2, 2.2, dist)*step(.25, fract(fase*7.7))*smoothstep(2.3, 1.5, abs(verso))*step(abs(vs.y - 1.6), 2.5);
      giraT = mix(ozio, clamp(verso, -1.05, 1.05), attento);
      colloT = smoothstep(1.45, 1.57, pm.y)*smoothstep(.2, .15, abs(pm.x));
      float ag = giraT*colloT, cg = cos(ag), sg = sin(ag); objectNormal.xz = vec2(objectNormal.x*cg + objectNormal.z*sg, objectNormal.z*cg - objectNormal.x*sg);
      #ifdef CINQUE
      cinqueK = smoothstep(2.6, 4.8, dist)*1.25 - .2 + .07*sin(uT*5.)*smoothstep(1.3, 1.9, dist); cinqueP = smoothstep(.12, .2, pm.x*CINQUE)*smoothstep(-.02, .16, pm.z)*cinqueK; float cc = cos(cinqueP), sc = sin(cinqueP); objectNormal.yz = vec2(objectNormal.y*cc - objectNormal.z*sc, objectNormal.y*sc + objectNormal.z*cc);
      #endif
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float h2 = fract(fase*91.7), h3 = fract(fase*417.3), h4 = fract(fase*53.1);
      vec3 pantaloni[5] = ${v('#1b2233', '#15161b', '#2b3850', '#3b3a3d', '#1f2430')}; vec3 pelli[4] = ${v('#c99477', '#b98062', '#d6a489', '#9c6a4e')}; vec3 chiome[6] = ${v('#17110e', '#241914', '#3a2a1f', '#0e0d0e', '#5b1522', '#4c4744')}; vec3 lane[4] = ${v('#7b1a2a', '#95172e', '#e09c0a', '#c98a08')}; vec3 suole[3] = ${v('#d8d4cc', '#1b1b1f', '#6d6a66')};
      int z = int(zona + .5); vec3 giacca = vec3(.02);
      #ifdef USE_INSTANCING_COLOR
      giacca = vec3(floor(instanceColor.r)/1023., instanceColor.gb);
      #endif
      float righe = step(.5, fract(position.y*${SCALA}*7.));
      vTinta = z == 0 ? giacca : z == 1 ? pelli[int(h2*4.)] : z == 2 ? pantaloni[int(h3*5.)] : z == 3 ? suole[int(h4*3.)] : z == 4 ? chiome[int(h3*6.)] : z == 5 ? vec3(.3, .1, .085) : z == 6 ? vec3(.6) : z == 8 ? vec3(.03, .008, .008) : z == 9 ? vec3(.5, .46, .42) : h4 < .5 ? mix(lane[0], lane[2], righe) : lane[int(h2*4.)];
      vPelle = z == 1 ? 1. : 0.; vGiacca = z == 0 ? 1. : 0.; vDove = position*${SCALA}; vFase = fase; vPelo = chiome[int(h3*6.)];
      vZona = float(z); vBuio = buio;
      bool suNaso = z == 7 && pm.y > 1.4; // sciarpa al collo: qualcuno non ce l'ha
      #ifdef VICINO
      if (z == 7 && h3 > .55 && length(pm.xz) < .4 && pm.y < 1.6 && int(h3*6.) < 4) transformed = vec3(0., .62, 0.);
      #else
      if (z == 7 && h3 > .55) transformed = vec3(0., .62, 0.);
      #endif
      { float ag = giraT*colloT, cg = cos(ag), sg = sin(ag), zz = transformed.z + .01; transformed.xz = vec2(transformed.x*cg + zz*sg, zz*cg - transformed.x*sg - .01); }
      #ifdef CINQUE
      { vec2 sp = vec2(1.365, -.012)/${SCALA}, yz = transformed.yz - sp; float cc = cos(cinqueP), sc = sin(cinqueP); transformed.yz = vec2(yz.x*cc - yz.y*sc, yz.x*sc + yz.y*cc) + sp; }
      #endif
      transformed.z += sin(uT*3.4 + fase*6.3)*.05*uS*smoothstep(1.4, 1.95, pm.y)*smoothstep(.14, .22, abs(pm.x)); // braccia alzate che vanno a tempo
      transformed.y += abs(sin(uT*3.4 + fase*.9)) * .075 * uS * step(.25, fase);
      transformed.x += sin(uT*1.3 + fase*6.3) * .014 * smoothstep(.22, .8, position.y);
      #endif`)
    sh.fragmentShader = `uniform float uScuro; varying float vBuio; varying vec3 vTinta, vDove, vPelo; varying float vPelle, vGiacca, vFase, vZona;\n${RUMORE}\n${VOLTO}
      #ifdef VICINO
      float tipoG = 0., lucido = 0.;
      // quanto sporge la stoffa in quel punto: piumino a bande, giubbotto con le grinze, felpa, jeans, lana, capelli, pelle
      float rilievo(vec3 q, vec3 s, int z){
        if (z == 0) {
          float grinze = nube(s*vec3(13., 7., 13.) + nube(s*6.)*2.)*.9 + nube(s*vec3(34., 15., 34.))*.35;
          if (tipoG < .24) { float asse = q.z > .13 && q.y > 1.22 ? q.z*.9 : q.y, b = fract(asse/.105 + (nube(s*9.) - .5)*.16); return (1. - pow(abs(b*2. - 1.), 4.))*.8 + nube(s*vec3(55., 24., 55.))*.55*(1. - b*(1. - b)*3.) + grinze*.75; }
          if (tipoG < .72) return grinze*1.5 + smoothstep(.835, .825, q.y)*(.5 + .5*sin(atan(q.x, q.z)*110.))*.35;
          return grinze*1.05 + nube(s*210.)*.14 + smoothstep(.835, .825, q.y)*(.5 + .5*sin(atan(q.x, q.z)*120.))*.4;
        }
        if (z == 2) return nube(s*vec3(16., 22., 16.))*1.1*(.5 + smoothstep(.5, .1, q.y)) + sin((q.x + q.y)*1500.)*.03;
        if (z == 7) return sin(atan(q.x, q.z)*95.)*.22 + nube(s*160.)*.4 + nube(s*22.)*.5;
        if (z == 4) return vPelo.r > .1 || vPelo.r > vPelo.g*2.6 ? .3*abs(sin(atan(q.x, q.z + .012)*42.)) + nube(s*190.)*.18 : nube(vec3(s.x*330., s.y*60., s.z*70.))*.5 + nube(vec3(s.x*110., s.y*26., s.z*30.))*.5;
        if (z == 1) return nube(s*300.)*.04;
        return nube(s*70.)*.2;
      }
      #endif\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 q = vDove, s = q + vFase*40.; float dc = length(vViewPosition), vic = 1. - smoothstep(7., 14., dc), larga = nube(s*26.), fine_ = vic > 0. ? mix(.5, nube(s*300.), vic) : .5;
        diffuseColor.rgb = vTinta * mix(.82 + .36*larga, 1., vPelle*.7) * (.93 + .14*fine_);
        if (vPelle > .5 && q.y > 1.5 && dc < 26. && abs(q.x) < .11 && abs(q.z) < .16) { // da lontano il viso e' meno di un puntino
          diffuseColor.rgb = volto(diffuseColor.rgb, q, vPelo, step(.45, fract(vFase*7.3))*.85, fine_, larga);
          #ifndef VICINO
          vec2 f = vec2(abs(q.x), q.y - 1.645), o = (f - vec2(.032, .0005))/vec2(.0135, .0058); float av = step(.05, q.z), occ = smoothstep(1.15, .85, length(o))*av;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .52, .49), occ); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .02, .015), smoothstep(.0058, .0044, length(f - vec2(.032, .001)))*occ);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .03, .025), smoothstep(.0022, .0008, abs(f.y - .0065 + 14.*pow(f.x - .032, 2.)))*step(abs(f.x - .032), .015)*av);
          vec2 b = vec2(f.x/.0235, (f.y + .0635)/.0095); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .12, .1), smoothstep(1.1, .8, length(b))*av*.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .015, .015), smoothstep(1., .7, length(b*vec2(1.25, 2.2 - 1.2*step(.5, fract(vFase*13.)))))*av);
          #endif
        }
        if (vGiacca > .5) { // lampo, tasche, fondo elastico, riga sul petto per qualcuno
          float zip = smoothstep(.0055, .003, abs(q.x))*step(.02, q.z)*step(q.y, 1.47), fondo = smoothstep(.83, .825, q.y);
          diffuseColor.rgb *= 1. - .55*zip; diffuseColor.rgb *= 1. - fondo*(.25 + .2*sin(atan(q.x, q.z)*90.));
          float tasca = smoothstep(.004, .002, abs((q.y - 1.0) + (abs(q.x) - .13)*1.4))*step(.07, abs(q.x))*step(abs(q.x), .165)*step(.05, q.z); diffuseColor.rgb *= 1. - .5*tasca;
          if (fract(vFase*31.) > .72) diffuseColor.rgb = mix(diffuseColor.rgb, fract(vFase*31.) > .86 ? vec3(.62, .3, .02) : vec3(.6, .57, .52), smoothstep(.035, .03, abs(q.y - 1.235))*step(abs(q.x), .2)*.85);
        }
        #ifdef VICINO
        int z = int(vZona + .5); if (q.y > 1.5 && abs(vZona - float(z)) > .01) z = 1; tipoG = fract(vFase*17.3); // fra labbra e pelle la zona sfuma e passerebbe dai capelli
        if (z == 9) { // occhio: iride, pupilla, palpebra che fa ombra e un riflesso
          vec2 e = vec2(abs(q.x) - .032, q.y - 1.6448); float r = length(e); vec3 iride = fract(vFase*5.1) > .75 ? vec3(.1, .13, .12) : vec3(.075, .036, .017);
          diffuseColor.rgb = mix(vec3(.5, .45, .41), iride, smoothstep(.0062, .0054, r)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006), smoothstep(.0029, .0022, r)); diffuseColor.rgb *= .45 + .55*smoothstep(.0055, -.002, e.y);
        }
        if (z == 2) { float usura = smoothstep(.1, .0, abs(abs(q.x) - .1))*step(0., q.z)*smoothstep(.35, .6, q.y); diffuseColor.rgb *= 1. + .5*usura*step(.45, fract(vFase*9.1)); diffuseColor.rgb *= 1. - .4*smoothstep(.0035, .0015, abs(abs(q.x) - .185)); }
        if (z == 4) { float ciocche = nube(vec3(s.x*330., s.y*60., s.z*70.)); diffuseColor.rgb *= .62 + .75*ciocche; }
        if (z == 0) { float alt = rilievo(q, s, 0); diffuseColor.rgb *= tipoG < .24 ? .74 + .2*min(1.3, alt*.8) : .82 + .16*alt; }
        if (z == 1) { diffuseColor.rgb *= .93 + .14*nube(s*95.); }
        lucido = z == 0 ? (tipoG < .24 ? .4 : tipoG < .72 ? .28 : .05) : z == 9 ? 2.4 : z == 1 ? .2 : z == 5 ? .5 : z == 4 ? .16 : z == 3 ? .3 : .03;
        #endif`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef VICINO
        { float alto = rilievo(vDove, vDove + vFase*40., z); vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), sm = smoothstep(4.5, 2., dc);
          vec3 gr = sign(det)*(dFdx(alto)*r1 + dFdy(alto)*r2); normal = normalize(abs(det)*normal - gr*.011*sm); }
        #endif`)
      .replace('#include <opaque_fragment>', `
        float orlo = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.);
        #ifdef VICINO
        { vec3 vv = normalize(vViewPosition), hh = normalize(vv + directionalLights[0].direction); float sp = pow(max(0., dot(normal, hh)), vZona > 8.5 ? 90. : 22.); outgoingLight += directionalLights[0].color*sp*lucido*.075 + diffuseColor.rgb*vPelle*vec3(.1, .02, .008)*pow(1. - abs(dot(normal, vv)), 2.); }
        #endif
        { float chiuso = clamp(vBuio*1.25, 0., 1.); outgoingLight *= mix(vec3(1.), mix(vec3(.16, .15, .2), vec3(.42, .2, .15), max(vPelle, step(abs(vZona - 5.), .6))), chiuso*(vDove.y > 1.5 && vPelle > .5 ? .55 : 1.)); }
        outgoingLight *= mix(.42, 1., smoothstep(.05, 1.3, vDove.y)); // in mezzo alla folla la luce non arriva ai piedi
        outgoingLight = outgoingLight*uScuro + diffuseColor.rgb*vPelle*vec3(.12, .03, .02)*uScuro + orlo*vec3(.30, .12, .05)*smoothstep(.8, 6., dc)*(.4 + .6*clamp(normal.y + .3, 0., 1.));
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'folla' + JSON.stringify(m.defines || '')
  return m
}

// occhiali scuri a mascherina
let lenti
export function occhiali() {
  if (!lenti) {
    const g = new THREE.PlaneGeometry(1, 1, 24, 6), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2, b = p.getY(i) * 2, k = Math.abs(a), alto = 0.0165 * (k < 0.16 ? 0.42 + k * 3.6 : Math.sqrt(Math.max(0.12, 1 - Math.max(0, k - 0.55) ** 2 * 3.4))); p.setXYZ(i, Math.sin(a * 0.95) * 0.0855, 1.6455 + b * alto + (b < 0 ? 0 : 0.002), Math.cos(a * 0.95) * 0.068 + 0.045 + (1 - b * b) * 0.003) }
    g.computeVertexNormals()
    const st = new THREE.BoxGeometry(0.003, 0.006, 0.105), aste = [1, -1].map(s => [st, s])
    lenti = { g, st, aste, vetro: new THREE.MeshPhongMaterial({ color: '#08080b', specular: '#2a2624', shininess: 30, side: THREE.DoubleSide }), osso: new THREE.MeshLambertMaterial({ color: '#0c0c0f' }) }
  }
  return [new THREE.Mesh(lenti.g, lenti.vetro), ...lenti.aste.map(([g, s]) => { const m = new THREE.Mesh(g, lenti.osso); m.position.set(s * 0.0755, 1.648, 0.035); m.rotation.y = s * -0.09; return m })]
}

// occhi: sfera con l'iride davanti
let occhio
export function occhi() {
  if (!occhio) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')
    x.fillStyle = '#b8aea3'; x.fillRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 64, 4, 64, 64, 30); g.addColorStop(0, '#0a0605'); g.addColorStop(0.42, '#0a0605'); g.addColorStop(0.5, '#4a2c18'); g.addColorStop(0.9, '#2c190e'); g.addColorStop(1, 'rgba(60,40,30,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const o = x.createLinearGradient(0, 28, 0, 70); o.addColorStop(0, 'rgba(20,10,8,.85)'); o.addColorStop(1, 'rgba(20,10,8,0)'); x.fillStyle = o; x.fillRect(0, 0, 128, 70); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(56, 54, 3.4, 0, 7); x.fill()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const s = new THREE.SphereGeometry(0.0118, 14, 10), p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 0.0236, p.getZ(i) < 0 ? 0 : 0.5 + p.getY(i) / 0.0236)
    occhio = [s, new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 })]
  }
  return [1, -1].map(k => { const m = new THREE.Mesh(...occhio); m.position.set(k * 0.032, 1.6445, 0.0768); return m })
}
