// Personaggio Rocketbox (FBX) -> geometria leggera: punti saldati, ossa del viso tolte, poche espressioni
import fs from 'fs'; import { pathToFileURL } from 'url'
const P='C:/Users/huawei/Desktop/APP di test/Gradino61/node_modules/three/'
globalThis.window=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})}; console.warn=()=>{}
const {FBXLoader}=await import(pathToFileURL(P+'examples/jsm/loaders/FBXLoader.js')), THREE=await import(pathToFileURL(P+'build/three.module.js'))
const [,,S,D,...chi]=process.argv
const leggi=f=>{const b=fs.readFileSync(f);return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')}
export const MORFI={apre:['AK_25_JawOpen'],aa:['AA_VI_10_aa'],oo:['AA_VI_13_O'],ride:['AK_44_MouthSmileLeft','AK_45_MouthSmileRight'],cigli:['AK_01_BrowDownLeft','AK_02_BrowDownRight'],chiude:['AK_09_EyeBlinkLeft','AK_10_EyeBlinkRight'],su:['AK_03_BrowInnerUp']}
for(const nome of chi){
  const o=leggi(`${S}/${nome}/${nome}_facial.fbx`); o.updateMatrixWorld(true); let m; o.traverse(n=>{if(n.isSkinnedMesh&&(!m||n.geometry.attributes.position.count>m.geometry.attributes.position.count))m=n})
  const g=m.geometry,sk=m.skeleton,N=g.attributes.position.count,mats=[m.material].flat().map(x=>x.name.replace(/^.*?_/,''))
  // ossa da tenere: quelle del viso finiscono nella testa, tranne gli occhi
  const tieni=b=>{while(b&&b.isBone&&/_(M[A-Z]|R[A-Z][a-z]|L[A-Z][a-z])/.test(b.name)&&!/_[LR]Eye$/.test(b.name))b=b.parent;return b}
  const ossa=[];sk.bones.forEach(b=>{const t=tieni(b);if(!ossa.includes(t))ossa.push(t)});
  o.traverse(n=>{if(n.isBone&&tieni(n)===n&&!ossa.includes(n))ossa.push(n)}); const ord=[];o.traverse(n=>ossa.includes(n)&&ord.push(n))
  const mappa=sk.bones.map(b=>ord.indexOf(tieni(b)))
  const c=.01,scheletro=ord.map(b=>{const pa=ord.indexOf(b.parent),L=pa<0?b.matrixWorld:b.matrix,p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();L.decompose(p,q,s);return{n:b.name.replace('Bip01_','').replace('Bip01','base'),pa,p:p.multiplyScalar(c).toArray(),q:q.toArray(),s:s.toArray()}})
  const v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),lin=new THREE.Matrix3().setFromMatrix4(m.matrixWorld)
  const mat=new Uint8Array(N);for(const k of g.groups)mat.fill(k.materialIndex,k.start,k.start+k.count)
  const nomiM=Object.keys(MORFI),att=nomiM.map(k=>MORFI[k].map(x=>g.morphAttributes.position[m.morphTargetDictionary['blendShape1.'+x]]).filter(Boolean))
  const chiave=new Map(),pos=[],nor=[],uv=[],si=[],sw=[],mo=nomiM.map(()=>[]),ma=[],idx=[]
  for(let i=0;i<N;i++){
    v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld).multiplyScalar(c);const p=v.toArray();v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();const n=v.toArray(),u=[g.attributes.uv.getX(i),g.attributes.uv.getY(i)]
    const k=[...p.map(x=>x.toFixed(5)),...n.map(x=>x.toFixed(2)),...u.map(x=>x.toFixed(5)),mat[i]].join()
    let j=chiave.get(k); if(j===undefined){j=pos.length/3;chiave.set(k,j);pos.push(...p);nor.push(...n);uv.push(...u);ma.push(mat[i])
      const w={};for(let q=0;q<4;q++){const a=g.attributes.skinWeight.getComponent(i,q);if(a>0){const b=mappa[g.attributes.skinIndex.getComponent(i,q)];w[b]=(w[b]||0)+a}}
      const l=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),t=l.reduce((s,x)=>s+x[1],0);while(l.length<4)l.push([0,0]);si.push(...l.map(x=>+x[0]));sw.push(...l.map(x=>x[1]/t))
      att.forEach((as,q)=>{const d=new THREE.Vector3();for(const a of as){v.fromBufferAttribute(a,i);d.add(v)}d.applyMatrix3(lin).multiplyScalar(c);mo[q].push(...d.toArray())})}
    idx.push([j,mat[i]])}
  const tri=[[],[],[]];for(let i=0;i<N;i+=3)tri[mat[i]].push(idx[i][0],idx[i+1][0],idx[i+2][0])
  fs.writeFileSync(`${D}/${nome}.json`,JSON.stringify({nome,mats,scheletro,pos:pos.map(x=>+x.toFixed(5)),nor:nor.map(x=>+x.toFixed(3)),uv:uv.map(x=>+x.toFixed(5)),si,sw:sw.map(x=>+x.toFixed(3)),mo:Object.fromEntries(nomiM.map((k,q)=>[k,mo[q].map(x=>+x.toFixed(5))])),tri}))
  console.log(nome,mats,'punti',pos.length/3,'triangoli',tri.map(t=>t.length/3),'ossa',ord.length,'morfi',att.map(a=>a.length).join())
}
