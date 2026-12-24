// Gli adesivi del seggiolino: col mouse sopra si alza un angolo, al clic si staccano e vengono in primo piano, alla chiusura tornano al loro posto.
import * as THREE from 'three'

const { lerp, clamp } = THREE.MathUtils
const morbido = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const NU = 26, NV = 18, DAVANTI = 0.5 // metri dall'occhio quando e' in primo piano

// posa(x, y, fuori) da' il punto del seggiolino per il punto x, y dell'adesivo, staccato di "fuori"
export function creaStacca({ gruppo, sedia, cartella, sporca }) {
  const tutti = [], caricatore = new THREE.TextureLoader()
  const velo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#14060a', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }))
  velo.renderOrder = 90; velo.visible = false; velo.frustumCulled = false; gruppo.add(velo)
  const fermo = matchMedia('(prefers-reduced-motion: reduce)')
  let sopra = null, aperto = null, posto = null
  const p = new THREE.Vector3(), q = new THREE.Vector3(), indietro = new THREE.Vector3(), giu = new THREE.Quaternion()

  function aggiungi({ id, foto, l, h, tondo, map, ordine, azione, posa }) {
    const g = new THREE.PlaneGeometry(1, 1, NU, NV), uv = g.attributes.uv, n = uv.count, piano = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { piano[i * 2] = (uv.getX(i) - 0.5) * l; piano[i * 2 + 1] = (uv.getY(i) - 0.5) * h }
    const vero = { value: 0 }
    const mat = new THREE.MeshPhongMaterial({ map, transparent: true, alphaTest: 0.05, specular: '#666', shininess: 60, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.2 })
    // il retro e' carta bianca; in primo piano i colori sono quelli del file, senza le luci dello stadio
    mat.onBeforeCompile = sh => {
      sh.uniforms.uVero = vero
      sh.fragmentShader = 'uniform float uVero; vec3 colore; float carta;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\ncarta = gl_FrontFacing ? 0. : 1.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .78, .74), carta); colore = diffuseColor.rgb;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(.12), carta);')
        .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(colore*(.55 + .45*abs(normal.z)), 1.)).rgb, uVero);')
    }
    const m = new THREE.Mesh(g, mat); m.renderOrder = ordine
    const a = { id, foto, l, h, mat, vero, m, g, piano, posa, ordine, alza: 0, k: 0, via: false, grande: false, scala: 1, centro: new THREE.Vector3(), destra: new THREE.Vector3(), su: new THREE.Vector3(), verso: new THREE.Vector3() }
    // l'angolo che si stacca e' quello in basso a destra; nei tondi il bordo e' piu' vicino al centro
    a.dx = Math.SQRT1_2; a.dy = -Math.SQRT1_2; a.Q = tondo ? l / 2 : (l + h) / 2 * Math.SQRT1_2
    piega(a); sedia.add(m); tutti.push(a)
    // il puntatore cerca su una copia ferma, cosi' l'angolo che si muove non fa tremare la scelta
    const tocco = new THREE.Mesh(g.clone(), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); tocco.userData.azione = azione; tocco.userData.adesivo = a; sedia.add(tocco)
    return a
  }

  // la carta si arrotola su un cilindro che avanza dall'angolo verso il lato opposto
  function piega(a, volo = 0) {
    const { scala, centro, destra, su, verso } = a, pos = a.g.attributes.position, s = morbido(a.k / 0.55), Q = a.Q
    const q0 = lerp(Q - 0.034 * a.alza, -Q - 0.004, s), R = lerp(0.013, 0.045, s), giro = 2.1
    for (let i = 0; i < pos.count; i++) {
      const x = a.piano[i * 2], y = a.piano[i * 2 + 1], d = x * a.dx + y * a.dy
      let sposta = 0, su_ = 0
      if (d > q0) { const o = Math.min((d - q0) / R, giro), resto = d - q0 - o * R; sposta = q0 + R * Math.sin(o) + resto * Math.cos(o) - d; su_ = R * (1 - Math.cos(o)) + resto * Math.sin(o) }
      if (volo < 1) p.copy(a.posa(x + a.dx * sposta, y + a.dy * sposta, su_)); else p.set(0, 0, 0)
      if (volo > 0) {
        const arco = Math.sin(volo * Math.PI) * 0.35 * a.l * (d / Q) ** 2 * scala
        q.copy(centro).addScaledVector(destra, x * scala).addScaledVector(su, y * scala).addScaledVector(verso, arco); p.lerp(q, volo)
      }
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    pos.needsUpdate = true; a.g.computeVertexNormals(); a.g.computeBoundingSphere()
  }

  // il posto in primo piano lo decide la pagina (posto = riquadro vuoto nella finestra), qui si traduce in metri davanti all'occhio
  function mira(a, camera, W, H, tempo) {
    const { centro, destra, su, verso } = a, r = posto.getBoundingClientRect(); if (!r.width) return // finestra appena chiusa: vale l'ultima posizione
    const e = camera.projectionMatrix.elements, mx = DAVANTI / e[0], my = DAVANTI / e[5]
    destra.setFromMatrixColumn(camera.matrixWorld, 0); su.setFromMatrixColumn(camera.matrixWorld, 1); verso.setFromMatrixColumn(camera.matrixWorld, 2)
    centro.copy(camera.position).addScaledVector(verso, -DAVANTI).addScaledVector(destra, ((r.left + r.width / 2) / W * 2 - 1) * mx).addScaledVector(su, (1 - (r.top + r.height / 2) / H * 2) * my)
    if (!fermo.matches) { const o = Math.sin(tempo * 1.1) * 0.05; destra.addScaledVector(verso, o).normalize(); su.addScaledVector(verso, Math.cos(tempo * 0.9) * 0.03).normalize() }
    sedia.updateMatrixWorld(); sedia.worldToLocal(centro); giu.copy(sedia.quaternion).invert(); for (const v of [destra, su, verso]) v.applyQuaternion(giu)
    a.scala = (r.width / W * 2 * mx) / a.l
  }

  const api = {
    buio: 0, aggiungi,
    passa(a) { sopra = a || null },
    stacca(a, riquadro) {
      if (aperto) aperto.via = false
      aperto = a; a.via = true; sopra = null; posto = riquadro
      if (!a.grande) { a.grande = true; caricatore.load(`${cartella}seggiolino/${a.foto}.webp`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; a.mat.map = a.mat.emissiveMap = t; sporca() }) }
    },
    riattacca() { if (aperto) aperto.via = false; aperto = null },
    muovi(dt, camera, W, H, tempo) {
      let buio = 0
      for (const a of tutti) {
        const meta = a === sopra || a.via ? 1 : 0
        if (!meta && a.alza === 0 && a.k === 0) continue
        if (meta && a.alza === 1 && !a.via && a.k === 0) continue // angolo gia' alzato, niente da rifare
        a.alza = fermo.matches ? meta : meta ? Math.min(1, a.alza + (1.02 - a.alza) * (1 - Math.exp(-dt * 11))) : a.alza < 0.01 ? 0 : a.alza * Math.exp(-dt * 9)
        a.k = fermo.matches ? +a.via : clamp(a.k + (a.via ? dt / 1.05 : -dt / 0.85), 0, 1)
        const volo = morbido((a.k - 0.28) / 0.72); a.vero.value = volo; a.m.renderOrder = a.k > 0 ? 100 : a.ordine
        if (a.via) { camera.updateMatrixWorld(); mira(a, camera, W, H, tempo) } // al ritorno parte da dov'era
        buio = Math.max(buio, volo); piega(a, volo)
      }
      api.buio = buio; velo.visible = buio > 0; velo.material.opacity = 0.8 * buio
      if (velo.visible) { camera.updateMatrixWorld(); const e = camera.projectionMatrix.elements; indietro.setFromMatrixColumn(camera.matrixWorld, 2); velo.position.copy(camera.position).addScaledVector(indietro, -DAVANTI * 1.4); velo.quaternion.copy(camera.quaternion); velo.scale.set(DAVANTI * 3.2 / e[0], DAVANTI * 3.2 / e[5], 1) }
    },
  }
  return api
}
