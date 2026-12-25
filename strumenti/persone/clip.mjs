import fs from 'fs'; import { pathToFileURL } from 'url'
const P='C:/Users/huawei/Desktop/APP di test/Gradino61/node_modules/three/'
globalThis.window=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};console.warn=()=>{}
const {FBXLoader}=await import(pathToFileURL(P+'examples/jsm/loaders/FBXLoader.js')), THREE=await import(pathToFileURL(P+'build/three.module.js'))
const [,,S,D,...L]=process.argv, FPS=12
for(const f of L){const b=fs.readFileSync(`${S}/anim/${f}.max.fbx`),o=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),''),c=o.animations[0],n=Math.min(Math.round(c.duration*FPS),FPS*12),out={}
  const nome=x=>x.replace(/\.(quaternion|position|scale)$/,'').replace('Bip01_','').replace('Bip01','base')
  const mx=new THREE.AnimationMixer(o);mx.clipAction(c).play();const ossa=[];o.traverse(x=>x.isBone&&ossa.push(x))
  const via=/^(M[A-Z]|R[A-Z][a-z]|L[A-Z][a-z])/
  for(let i=0;i<=n;i++){mx.setTime(Math.min(c.duration-1e-3,i/FPS));o.updateMatrixWorld(true);for(const x of ossa){const k=nome(x.name);if(via.test(k)||/Nub|Footsteps/.test(k))continue;const t=out[k]??={q:[],p:[]};if(k==='base'){const q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3();x.matrixWorld.decompose(p,q,s);t.q.push(...q.toArray());t.p.push(...p.multiplyScalar(.01).toArray())}else t.q.push(...x.quaternion.toArray())}}
  for(const k in out){out[k].q=out[k].q.map(x=>+x.toFixed(4));if(!out[k].p.length)delete out[k].p;else out[k].p=out[k].p.map(x=>+x.toFixed(4))}
  fs.writeFileSync(`${D}/${f}.json`,JSON.stringify({fps:FPS,n:n+1,ossa:out}));console.log(f,c.duration.toFixed(1),n,Object.keys(out).length,JSON.stringify(out.base.p.slice(0,3)))}
