// Rumore a tre dimensioni pronto in una texture: una lettura al posto di otto conti per ogni punto dello schermo.
import * as THREE from 'three'

const L = 64, dati = new Uint8Array(L ** 3)
{ let s = 61; for (let i = 0; i < dati.length; i++) { s = (s * 16807) % 2147483647; dati[i] = (s >> 8) & 255 } }
const cubo = new THREE.Data3DTexture(dati, L, L, L)
Object.assign(cubo, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true })

export const uRumore = { value: cubo }
export const RUMORE = `
  uniform highp sampler3D uRumore;
  float caso3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
  float nube(vec3 x){ vec3 i = floor(x), f = x - i; return textureLod(uRumore, (i + f*f*(3. - 2.*f) + .5)/${L}., 0.).r; }`
