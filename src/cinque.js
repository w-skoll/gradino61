// La mano di chi sale: si alza quando ci si avvicina a uno dei quattro che aspettano sulla scala e batte contro la sua.
// Dipende solo da dove si e' arrivati, quindi tornando indietro si riabbassa.
import * as THREE from 'three'
import * as P from './pianta.js'
import { SCALA, vestito } from './persone.js'

const { smoothstep } = THREE.MathUtils // TOCCO = metri fra chi sale e chi aspetta quando le mani si incontrano
export function creaBraccio({ scene, forma, persone, leggero }) {
  const TOCCO = leggero ? 1.36 : 1.2
  const mano = new THREE.Mesh(forma, vestito({ maglia: '#1a1b22', pelle: '#c08a6c', capelli: '#17110e' }, { braccio: true })), base = new THREE.Group(); mano.scale.setScalar(SCALA); mano.position.set(-0.3, -1.195, 0); mano.receiveShadow = true; mano.frustumCulled = false; base.add(mano); base.visible = false; scene.add(base)
  const a = P.NOI.scalaSopra * Math.PI / 180, avanti = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), su = new THREE.Vector3(0, 1, 0), destra = avanti.clone().cross(su)
  // il centro del palmo di chi aspetta, a braccio alzato: stesse misure della forma "pcinque" e del vertex shader in src/persone.js
  const tutti = persone.map(({ m, lato }) => { const M = new THREE.Matrix4().fromArray(m), p = new THREE.Vector3(0.335 * lato, 1.55, 0.43).divideScalar(SCALA).applyMatrix4(M), n = new THREE.Vector3(0, 0.2, 0.98).transformDirection(M), q = new THREE.Vector3().setFromMatrixPosition(M); return { p, n, r: Math.hypot(q.x, q.z - P.CENTRO) } })
  const gomito = new THREE.Vector3(), punta = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), stato = { k: 0, lato: 0, tocca: false, chi: -1 }
  return {
    base, tutti,
    vera(m) { m.receiveShadow = true; m.frustumCulled = false; base.remove(mano); base.add(m) }, // la mano fotografata al posto di quella scolpita
    // a che punto e' il gesto: k da 0 a 1, lato = da che parte ci si sporge, tocca = le mani si stanno battendo
    cerca(occhi) {
      const r = Math.hypot(occhi.x, occhi.z - P.CENTRO); stato.k = 0; stato.tocca = false; stato.chi = -1
      tutti.forEach((q, i) => { const d = q.r - r, k = smoothstep(-d, -2.05, -TOCCO - 0.06) * (1 - smoothstep(-d, -0.86, -0.3)); if (k > stato.k) { stato.k = k; stato.chi = i; stato.tocca = d < TOCCO + 0.08 && d > 0.6; stato.lato = Math.sign(X.copy(q.p).sub(occhi).dot(destra)) } })
      return stato
    },
    metti(occhi, colpo) { // colpo: da 1 a 0 subito dopo il tocco, la mano rimbalza
      const { k, chi, lato } = stato; base.visible = k > 0.01; if (!base.visible) return
      const q = tutti[chi]
      gomito.copy(occhi).addScaledVector(destra, 0.34 * lato).addScaledVector(su, -0.62).addScaledVector(avanti, 0.12)
      punta.copy(occhi).addScaledVector(destra, 0.42 * lato).addScaledVector(su, -0.85).addScaledVector(avanti, 0.5)
      punta.lerp(Z.copy(q.p).addScaledVector(q.n, 0.034 + 0.07 * colpo), k)
      Y.copy(punta).sub(gomito).normalize().addScaledVector(su, 0.55).normalize(); Z.copy(q.n).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.copy(Y).cross(Z)
      M.makeBasis(X, Y, Z).setPosition(punta); M.decompose(base.position, base.quaternion, base.scale); base.scale.set(lato, 1, 1)
    },
  }
}
