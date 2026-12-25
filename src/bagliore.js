// Ultimo passaggio sull'immagine: le luci forti sbavano come in una foto notturna, piu' contrasto, bordi piu' scuri e un filo di grana.
// Lavora sul fotogramma gia' disegnato e levigato, quindi non cambia i colori di stemmi, foto e bandiere.
import * as THREE from 'three'

export function creaBagliore(renderer, { leggero }) {
  const occhio = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scena = new THREE.Scene(), quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadro.frustumCulled = false; scena.add(quadro)
  const bersaglio = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), vicino = [bersaglio(), bersaglio()], largo = [bersaglio(), bersaglio()]
  const passata = (uniforms, codice) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vU; ${codice}` })
  const luci = passata({ m: { value: null }, p: { value: new THREE.Vector2() } }, `uniform sampler2D m; uniform vec2 p;
    vec3 forte(vec2 u){ vec3 c = texture2D(m, u).rgb; float l = max(c.r, max(c.g, c.b)), bianco = min(c.r, min(c.g, c.b)); return c*smoothstep(.8, 1., l)*(.35 + .65*bianco); }
    void main(){ gl_FragColor = vec4((forte(vU + p) + forte(vU - p) + forte(vU + p*vec2(1., -1.)) + forte(vU - p*vec2(1., -1.)))*.25, 1.); }`)
  const sfuma = passata({ m: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D m; uniform vec2 d;
    void main(){ vec3 c = texture2D(m, vU).rgb*.227; c += (texture2D(m, vU + d*1.385).rgb + texture2D(m, vU - d*1.385).rgb)*.316; c += (texture2D(m, vU + d*3.231).rgb + texture2D(m, vU - d*3.231).rgb)*.0703; gl_FragColor = vec4(c, 1.); }`)
  const finale = passata({ m: { value: null }, a: { value: vicino[0].texture }, b: { value: largo[0].texture }, p: { value: new THREE.Vector2() }, t: { value: 0 }, f: { value: 1 }, u: { value: 0 } }, `uniform sampler2D m, a, b; uniform vec2 p; uniform float t, f, u;
    void main(){ vec3 c = texture2D(m, vU).rgb;
      ${leggero ? '' : 'vec3 attorno = (texture2D(m, vU + vec2(p.x, 0.)).rgb + texture2D(m, vU - vec2(p.x, 0.)).rgb + texture2D(m, vU + vec2(0., p.y)).rgb + texture2D(m, vU - vec2(0., p.y)).rgb)*.25; c = clamp(c + (c - attorno)*.2, 0., 1.);'}
      float l = dot(c, vec3(.3, .59, .11)); c = mix(c, c*c*(3. - 2.*c), .16);
      c += mix(vec3(-.004, .001, .012), vec3(.014, .006, -.008), smoothstep(.05, .7, l)); // ombre fredde, luci calde
      vec3 alone = texture2D(a, vU).rgb*.55 + texture2D(b, vU).rgb*.6; alone *= f; c = 1. - (1. - clamp(c, 0., 1.))*(1. - clamp(alone, 0., 1.));
      vec2 q = vU - .5; c *= 1. - .4*smoothstep(.34, .95, length(q*vec2(1.05, 1.15)));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(t)*91., vec2(12.9898, 78.233)))*43758.5453) - .5)*.022;
      c = 1. - (1. - c)*(1. - u*vec3(1., .97, .9)*(.55 + .45*smoothstep(.75, .0, length(q)))); // occhi che si abituano alla luce uscendo dalla scalinata
      gl_FragColor = vec4(c, 1.); }`)
  let foto = null, w = 0, h = 0
  const passo = (mat, dove) => { quadro.material = mat; renderer.setRenderTarget(dove); renderer.render(scena, occhio) }
  const sfumatura = ([x, y], l, k) => { for (let i = 0; i < k; i++) { sfuma.uniforms.m.value = x.texture; sfuma.uniforms.d.value.set(1 / l.x, 0); passo(sfuma, y); sfuma.uniforms.m.value = y.texture; sfuma.uniforms.d.value.set(0, 1 / l.y); passo(sfuma, x) } }
  const lv = new THREE.Vector2(), ll = new THREE.Vector2()
  return {
    attivo: true,
    passa(tempo, forza = 1, abbaglio = 0) { // forza dell'alone: si spegne quando un adesivo e' in primo piano
      const tela = renderer.domElement
      if (tela.width !== w || tela.height !== h) {
        w = tela.width; h = tela.height; foto?.dispose(); foto = new THREE.FramebufferTexture(w, h); foto.minFilter = foto.magFilter = THREE.LinearFilter
        lv.set(Math.max(2, w >> 2), Math.max(2, h >> 2)); ll.set(Math.max(2, w >> 4), Math.max(2, h >> 4))
        for (const r of vicino) r.setSize(lv.x, lv.y); for (const r of largo) r.setSize(ll.x, ll.y)
        luci.uniforms.m.value = finale.uniforms.m.value = foto; luci.uniforms.p.value.set(1 / w, 1 / h); finale.uniforms.p.value.set(1 / w, 1 / h)
      }
      renderer.copyFramebufferToTexture(foto)
      const ombre = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false
      passo(luci, vicino[0]); sfumatura(vicino, lv, 1)
      sfuma.uniforms.m.value = vicino[0].texture; sfuma.uniforms.d.value.set(1.5 / lv.x, 0); passo(sfuma, largo[0]); sfumatura(largo, ll, 2)
      finale.uniforms.t.value = tempo; finale.uniforms.f.value = forza; finale.uniforms.u.value = abbaglio * 0.8; passo(finale, null); renderer.shadowMap.autoUpdate = ombre
    },
  }
}
