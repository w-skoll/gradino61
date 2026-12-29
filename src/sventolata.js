// "Finche' vedrai", Roma-Athletic del 6 marzo 2025: tutto lo stadio sventola. Migliaia di bandiere in un disegno solo,
// ognuna con asta, tempo, misura e colori suoi; il movimento lo calcola la scheda video. Lo striscione e' quello vero, dalla foto.
import * as THREE from 'three'
import * as P from './pianta.js'

export function creaSventolata({ u, nebbia, leggero }) {
  let seme = 1927; const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647)
  const gruppo = new THREE.Group(); gruppo.visible = false

  // telo a quadretti piu' l'asta (u = -1)
  const NX = leggero ? 6 : 8, NY = 2, pos = [], idx = []
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pos.push(i / NX, j / NY, 0)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b + 1, a, b + 1, b) }
  { const a = pos.length / 3; pos.push(-1, 0, 0, -1, 0, 1, -1, 1, 1, -1, 1, 0); idx.push(a, a + 1, a + 2, a, a + 2, a + 3) }

  const materiale = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform float uK, uT; attribute vec4 aP, aD; varying vec2 vU; varying float vL, vD; varying vec2 vC;
      void main(){
        float r = aD.x, largo = aD.y, alto = largo*mix(.66, .95, fract(r*17.3)), asta = alto + .75 + fract(r*7.1)*.9;
        float k = clamp(uK*1.7 - r*.7, 0., 1.); k = k*k*(3. - 2.*k);
        float q = uT*(1.5 + fract(r*31.7)*1.1) + r*43., va = cos(q), lato = clamp(va*1.7, -1., 1.); lato = abs(lato) < .12 ? .12*(lato < 0. ? -1. : 1.) : lato; // il telo resta indietro rispetto all'asta
        vec3 p; float x = position.x, piega = 0.;
        if (x < 0.) p = vec3((position.z - .5)*.05, position.y*asta, 0.);
        else {
          float o = uT*7. + r*60., giu = 1. - position.y;
          float f1 = x*6.2 - o + giu*1.3, f2 = x*12.5 - o*1.4 + position.y*2.;
          p = vec3(-x*largo*lato*(1. - .12*x), asta - alto*giu + sin(x*4. - o*.6)*.11*x*largo - x*x*largo*(.12 + .5*(1. - abs(lato))), (sin(f1)*.17 + sin(f2)*.05)*x*largo + x*largo*.7*(1. - abs(lato)));
          piega = (cos(f1) + .55*cos(f2))*smoothstep(0., .25, x);
        }
        float a = sin(q)*(.42 + .3*fract(r*5.3)), c = cos(a), s = sin(a); p = vec3(p.x*c + p.y*s, -p.x*s + p.y*c, p.z + p.y*.12*sin(q*.7 + r*9.));
        p *= k; p.y += mix(.4, 1.35, k);
        float g = aP.w + sin(q*.5 + r*20.)*.5, sg = sin(g), cg = cos(g);
        vec4 m = modelViewMatrix*vec4(aP.xyz + vec3(p.x*cg + p.z*sg, p.y, -p.x*sg + p.z*cg), 1.);
        vU = vec2(x, position.y); vC = aD.zw; vL = .78 + .34*piega + .16*position.y; vD = length(m.xyz); gl_Position = k < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix*m;
      }`,
    fragmentShader: `varying vec2 vU, vC; varying float vL, vD;
      void main(){
        vec3 oro = mix(vec3(.86, .5, .012), vec3(.9, .33, .02), step(.86, vC.y)), porpora = vec3(.235, .008, .03);
        float meta = step(.5, vU.x); if (vC.x > .84) meta = 0.; else if (vC.x > .76) meta = 1.; else if (vC.x > .6) meta = 1. - meta;
        vec3 c = vU.x < 0. ? vec3(.3, .2, .1) : mix(oro, porpora, meta)*clamp(vL, .25, 1.4);
        gl_FragColor = vec4(c, 1.); ${nebbia}
      }`,
  })
  const distesa = posti => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
    const p = new Float32Array(posti.length * 4), d = new Float32Array(posti.length * 4)
    posti.forEach(([x, y, z, a], i) => { p.set([x, y, z, a], i * 4); const grande = caso(); d.set([caso(), grande > 0.93 ? 2.9 + caso() * 0.9 : 1.15 + caso() * 1.15, caso(), caso()], i * 4) })
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = posti.length
    g.boundingSphere = new THREE.Box3().setFromPoints(posti.map(q => new THREE.Vector3(q[0], q[1], q[2]))).getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 4
    gruppo.add(new THREE.Mesh(g, materiale))
  }
  const file = []; for (let f = 1; f <= 75; f++) if (f !== 39 && f !== 40) file.push(f)
  // la Sud, piu' fitta
  const sud = []; for (let i = 0; sud.length < (leggero ? 1700 : 2600) && i < 9000; i++) {
    const f = file[Math.floor(caso() * file.length)], g = -60 + caso() * 120; if (caso() > P.raggio(f) / 106 || !P.libero(g, f)) continue
    sud.push([...P.punto(g, P.raggio(f) + 0.3, P.quota(f)), Math.PI - g / 57.296])
  }
  distesa(sud)
  // il resto dello stadio, uno spicchio per volta: quelli alle spalle non si disegnano
  const giro = P.anello(24, 12), spicchi = { mario: [], nord: [], tevere: [] }
  for (let i = 0, n = 0; n < (leggero ? 900 : 2600) && i < 9000; i++) {
    const k = 1 + Math.floor(caso() * (giro.length - 1)), a = giro[k - 1], b = giro[k]; if (a.zona === 'sud' && b.zona === 'sud') continue
    const f = file[Math.floor(caso() * file.length)], t = caso(), r = P.raggio(f) + 0.3, y = P.quota(f), p = P.suAnello(a, r, y), q = P.suAnello(b, r, y)
    if (a.zona === 'nord' && f > 50 && Math.abs(a.g) < P.tabellone(f) + 3) continue
    const x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t; spicchi[a.zona === 'sud' ? b.zona : a.zona].push([x, y, z, Math.atan2(-x, -z)]); n++
  }
  for (const l of Object.values(spicchi)) if (l.length) distesa(l)

  // lo striscione, steso sulla vetrata sopra quelli dei gruppi
  const L = 43, H = L * 138 / 2048, R = 53.3, GIU = 1.36, telo = new THREE.PlaneGeometry(1, 1, 60, 3), tp = telo.attributes.position
  for (let i = 0; i < tp.count; i++) tp.setXYZ(i, ...P.punto((tp.getX(i) * L / R) * 57.296, R, GIU + (tp.getY(i) + 0.5) * H))
  telo.computeBoundingSphere()
  const scritta = new THREE.Mesh(telo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...u, uM: { value: null } },
    vertexShader: `uniform float uT, uK; varying vec2 vU; varying float vD; void main(){ vU = uv; vec3 p = position; float k = smoothstep(.25, .8, uK - abs(uv.x - .5)*.3); p.y = ${(GIU + H).toFixed(3)} - (${(GIU + H).toFixed(3)} - p.y)*k + sin(uv.x*40. + uT*2.)*.05*k; p.z += sin(uv.x*55. - uT*2.6 + uv.y*2.)*.07; vec4 m = modelViewMatrix*vec4(p, 1.); vD = length(m.xyz); gl_Position = projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D uM; uniform float uT; varying vec2 vU; varying float vD; void main(){ gl_FragColor = vec4(texture2D(uM, vU).rgb*(.95 + .08*sin(vU.x*110. - uT*2.6)), 1.); ${nebbia} }`,
  }))
  gruppo.add(scritta)
  return { gruppo, striscione(mappa) { scritta.material.uniforms.uM.value = mappa } }
}
