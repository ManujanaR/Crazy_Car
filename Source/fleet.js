import * as T from 'three'
import {mergeGeos} from './track.js'
import {flashing,size} from './vehicles.mjs'
import {filmed} from './film.js'

// Other cars drawn from the real models. One copy of every part is shared by all cars of a kind.
const V=()=>new T.Vector3()
const skip=/^(Upholstery|Leather|Thread|M power|Inner glass|M1|M2|Reflector)$|InteriorTilling|^OpticReverse/
const inside=/^(Engine|Steering|Driver|Passenger|Bench|Throttle|Brake|Wiper)/
const slots=['Tail','Stop','TurnL','TurnR','Front','Grille']
function slot(name){
 const k=name.slice(5)
 return k.startsWith('Turn')?'Turn'+k.at(-1):/^(Day|Projector)/.test(k)?'Front':slots.find(q=>k.startsWith(q))
}
// Join points that lie in the same small cell and look roughly the same way, so edges stay sharp.
export function thin(g,cell){
 const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,cells=new Map(),to=new Uint32Array(p.count),pos=[],norm=[],col=[],num=[]
 for(let i=0;i<p.count;i++){
  const a=[n.getX(i),n.getY(i),n.getZ(i)],key=[p.getX(i)/cell,p.getY(i)/cell,p.getZ(i)/cell,...a.map(v=>v*(cell>.04?.7:1.1))].map(Math.round).join()
  let k=cells.get(key)
  if(k===undefined){cells.set(key,k=num.length);num.push(0);pos.push(0,0,0);norm.push(0,0,0);col.push(0,0,0)}
  to[i]=k;num[k]++
  pos[3*k]+=p.getX(i);pos[3*k+1]+=p.getY(i);pos[3*k+2]+=p.getZ(i)
  for(let j=0;j<3;j++)norm[3*k+j]+=a[j]
  col[3*k]+=c.getX(i);col[3*k+1]+=c.getY(i);col[3*k+2]+=c.getZ(i)
 }
 for(let k=0;k<num.length;k++)for(let j=0;j<3;j++){pos[3*k+j]/=num[k];col[3*k+j]/=num[k]}
 const index=[],I=g.index.array
 for(let i=0;i<I.length;i+=3){const a=to[I[i]],b=to[I[i+1]],d=to[I[i+2]];if(a!==b&&b!==d&&a!==d)index.push(a,b,d)}
 const out=new T.BufferGeometry()
 out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('normal',new T.Float32BufferAttribute(norm,3));out.setAttribute('color',new T.Float32BufferAttribute(col,3))
 out.setIndex(index);out.normalizeNormals();return out
}
// A crushed end: everything beyond the wheel is pushed together.
export const crushed=(z,dent)=>dent&&z*dent.end>.9?dent.end*(.9+(z*dent.end-.9)*(1-dent.depth/1.4)):z
// shortcut: works in WebGL only; with WebGPU a hit car keeps its shape. Write it as a node material if WebGPU becomes the standard.
function bend(m,metal=false){
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 aDent;varying float vMetal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vMetal=aDent.z;
 float past=transformed.z*aDent.x-.9;
 if(aDent.y>0.&&past>0.){
  float deep=aDent.y*smoothstep(0.,.9,past);
  transformed.z=aDent.x*(.9+past*(1.-aDent.y/1.4)+deep*.07*sin(position.x*9.+position.y*13.));
  transformed.y+=deep*(.1*sin(position.x*5.+position.z*6.)+.05*sin(position.x*17.+position.z*11.))*step(.45,position.y);
  transformed.x+=deep*.06*sin(position.y*11.+position.z*7.);
 }`)
  if(metal)shader.fragmentShader='varying float vMetal;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=vMetal;')
 }
 m.customProgramCacheKey=()=>'dent'+metal
 return m.isMeshStandardMaterial?filmed(m):m
}
// The outside of the car as lists of geometry in the car's own space
function outside(car){
 car.updateMatrixWorld(true)
 const home=car.matrixWorld.clone().invert(),parts=new Map(),wheels={},m4=new T.Matrix4(),q=V()
 const add=(key,g,material)=>{if(!parts.has(key))parts.set(key,{material,list:[]});parts.get(key).list.push(g)}
 car.traverse(o=>{
  if(!o.isMesh||!o.visible||o.isInstancedMesh||Array.isArray(o.material))return
  let root=o;while(root.parent&&root.parent!==car)root=root.parent
  const name=o.material.name
  if(!o.material.visible||skip.test(name)||inside.test(root.name)&&!/^Brake[FR][LR]$/.test(root.name))return
  const wheel=/^Wheel([FR][LR])$/.exec(root.name),g=o.geometry.clone()
  g.applyMatrix4(m4.multiplyMatrices(wheel?root.matrixWorld.clone().invert():home,o.matrixWorld))
  // White where the part has no baked shading, times the colour of its material
  if(!g.attributes.normal)g.computeVertexNormals()
  if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()])
  if(!wheel&&name!=='Glazing'){
   // Behind dark glass and closed lids nobody sees the cabin, the engine bay and the boot.
   const p=g.attributes.position,I=g.index.array,keep=[]
   for(let i=0;i<I.length;i+=3){
    q.set(0,0,0);for(let j=0;j<3;j++){q.x+=p.getX(I[i+j])/3;q.y+=p.getY(I[i+j])/3;q.z+=p.getZ(I[i+j])/3}
    const x=Math.abs(q.x),hidden=x<.6&&q.y>.3&&q.y<1.24&&q.z>-1.5&&q.z<.75||x<.55&&q.y>.35&&q.y<.8&&q.z>-2.2&&q.z<1.75
    if(!hidden)keep.push(I[i],I[i+1],I[i+2])
   }
   if(!keep.length)return
   g.setIndex(keep)
  }
  if(wheel){const w=wheels[wheel[1]]??={at:root.getWorldPosition(V()).applyMatrix4(home),parts:new Map()};if(!w.parts.has(name))w.parts.set(name,{material:o.material,list:[]});w.parts.get(name).list.push(g)}
  else if(name.startsWith('Optic')){const k=slot(name);if(k)add('*'+k,g,o.material)}
  else if(name==='Deep metallic blue')add('paint',g,o.material)
  else if(name==='Glazing')add('glass',g,o.material)
  else add(o.material.uuid,g,o.material)
 })
 return {parts,wheels}
}
// Join a list, trimmed to the points in use, with the material's colour in the points if asked
function join(list,tint){
 const g=mergeGeos(list.map(g=>{
  const c=g.attributes.color,n=g.attributes.position.count,out=new Float32Array(n*3).fill(1)
  if(c)for(let i=0;i<n;i++)out.set([c.getX(i),c.getY(i),c.getZ(i)],i*3)
  const q=new T.BufferGeometry();for(const k of ['position','normal','uv'])if(g.attributes[k])q.setAttribute(k,g.attributes[k])
  q.setAttribute('color',new T.BufferAttribute(out,3));q.setIndex(g.index);return q
 }))
 if(tint){const c=g.attributes.color;for(let i=0;i<c.count;i++)c.setXYZ(i,c.getX(i)*tint.r,c.getY(i)*tint.g,c.getZ(i)*tint.b)}
 return g
}
// [colour, metalness]: BMW paints as they come on the road, more quiet ones than bright ones
export const looks=[[0x7b8086,.6],[0x07090d,.6],[0xe6e8e8,.05],[0x4d4e50,.55],[0x123e9b,.68],[0xa80f12,.5],[0x9aa0a6,.65],[0x00664a,.6],[0xf0b000,.05]]
const level=[24,110]

export function fleet(car,scene,max){
 const {parts,wheels}=outside(car),batches=[],color=new T.Color(),body=new T.Matrix4(),place=new T.Object3D(),at=new T.Matrix4()
 const shadowed=bend(new T.MeshDepthMaterial())
 function batch(g,material,shadow){
  const dent=new T.InstancedBufferAttribute(new Float32Array(max*3),3);dent.setUsage(T.DynamicDrawUsage)
  g.setAttribute('aDent',dent);g.setAttribute('aFilm',dent.clone().setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(g,material,max)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,color)
  mesh.castShadow=shadow;mesh.receiveShadow=!material.isMeshBasicMaterial;mesh.customDepthMaterial=shadowed;mesh.frustumCulled=false;mesh.count=0
  scene.add(mesh);batches.push(mesh);return mesh
 }
 const paint=bend(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.27,clearcoat:1,clearcoatRoughness:.05}),true)
 const glass=bend(new T.MeshStandardMaterial({name:'glass',color:0x0a0d10,roughness:.06,metalness:.25,side:T.DoubleSide}))
 const rest=bend(new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.35,side:T.DoubleSide}))
 const tyre=bend(new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.3}))
 const light=bend(new T.MeshBasicMaterial({toneMapped:false}))
 const own=m=>{const c=m.clone();c.vertexColors=true;return bend(c)}
 // Paint, glass and wheels alone give the whole shadow.
 // Three versions: the full model, a lighter one, and one for far away. Each is [body parts, lamps, four wheels].
 const kinds={m5:[0,.022,.06].map(cell=>{
  const set={body:[],lamps:{},wheels:[]},simple=[]
  for(const [key,{material,list}] of parts){
   if(key[0]==='*'){const g=join(list);set.lamps[key.slice(1)]=batch(cell?thin(g,cell*.6):g,light,false);continue}
   const g=join(list,cell&&key!=='paint'&&key!=='glass'?material.color:null)
   if(key==='paint'){set.paint=batch(cell?thin(g,cell):g,paint,true);continue}
   if(key==='glass'){set.body.push(batch(cell?thin(g,cell):g,glass,true));continue}
   if(!cell)set.body.push(batch(g,own(material),false))
   else if(!material.transparent)simple.push(g)
  }
  if(simple.length)set.body.push(batch(thin(mergeGeos(simple),cell),rest,false))
  for(const w of Object.values(wheels)){
   const list=[...w.parts.values()]
   set.wheels.push({at:w.at,meshes:cell?[batch(thin(mergeGeos(list.map(p=>join(p.list,p.material.color))),cell),tyre,true)]:list.map(p=>batch(join(p.list),own(p.material),/^Tire/.test(p.material.name)))})
  }
  return set
 })}
 kinds.m5.spots={Front:[.74,.73,2.22],Tail:[.71,.95,-2.42]}
 // Copies from Ready/: near, mid and far bodies, each with four wheels, and surfaces that glow over the lamps.
 const plain=bend(Object.assign(paint.clone(),{vertexColors:false}),true)
 const glow=bend(new T.MeshBasicMaterial({toneMapped:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
 function enlist(name,root){
  const meshes=o=>o.isMesh?[o]:o.children,known=new Map()
  // Some windows were made inside out.
  const use=m=>{if(m.name==='glass')m.side=T.DoubleSide;if(!known.has(m))known.set(m,m.name==='paint'&&!m.map&&size({model:name}).paints?plain:bend(m));return known.get(m)}
  const all=o=>meshes(o).reduce((n,m)=>n+m.geometry.index.count,0)
  const parts=o=>{const n=all(o);return meshes(o).filter(m=>o.name[0]==='n'||m.geometry.index.count>n*.004).map(m=>batch(m.geometry,use(m.material),!m.material.transparent&&(/^(paint|glass)$/.test(m.material.name)||m.geometry.index.count>n*.12)))}
  const lamps={},spots={},box=new T.Box3()
  for(const o of root.children)if(o.name.startsWith('lamp')){
   const g=meshes(o)[0].geometry,k=o.name.slice(4),p=g.attributes.position,m=[0,0,0]
   for(let i=0;i<p.count;i++){m[0]+=Math.abs(p.getX(i))/p.count;m[1]+=p.getY(i)/p.count}
   box.setFromBufferAttribute(p);m[2]=k==='Tail'?box.min.z:k==='Front'?box.max.z:(box.min.z+box.max.z)/2
   spots[k]=m;lamps[k]=batch(g,glow,false)
  }
  const kind=['near','mid','far'].map(v=>({body:parts(root.getObjectByName(v)),lamps,wheels:['FL','FR','RL','RR'].map(id=>{const o=root.getObjectByName(v+'Wheel'+id);return {at:o.position.clone(),meshes:parts(o)}})}))
  kind.spots=spots;kinds[name]=kind
 }
 function put(mesh,matrix,dent,metal,c=0xffffff,film=null){
  const i=mesh.count++;mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(c))
  mesh.geometry.attributes.aDent.setXYZ(i,dent?.end||0,dent?.depth||0,metal);mesh.geometry.attributes.aFilm.setXYZ(i,film?.wet||0,film?.snow||0,film?.dust||0)
 }
 let full=0
 return {
  batches,enlist,spots:car=>(kinds[car.model]||kinds.m5).spots,radius:wheels.FL?.at.y||.356,
  begin(){full=0;for(const mesh of batches)mesh.count=0},
  // `o` has the place in the world of the picture; cars come nearest first.
  add(o,car,look,far,{night,blink,eco,time=0}){
   const v=far<level[0]*(eco?.5:1)&&full<(eco?1:2)?0:far<level[1]*(eco?.6:1)?1:2,real=kinds[car.model],set=(real||kinds.m5)[v],dent=car.dent,paints=real?size(car).paints:looks,[tint,metal]=paints?paints[look%paints.length]:[0xffffff,0]
   if(!v)full++
   place.position.set(o.x,o.y+.013,o.z);place.rotation.set((car.nod||0)-Math.atan(o.grade),o.yaw,0,'YXZ');place.updateMatrix();body.copy(place.matrix)
   if(set.paint)put(set.paint,body,dent,metal,tint,car.film)
   for(const mesh of set.body)put(mesh,body,dent,metal,mesh.material===plain?tint:0xffffff,car.film)
   const on=night&&!car.off,hazard=car.free&&blink,front=dent?.end===1,rear=dent?.end===-1
   const colors={Tail:rear?0x1a0405:on?0xff1d12:0x5a0b0d,Stop:!rear&&car.braking&&!car.off?0xff3a1c:0x3a0708,
    TurnL:hazard||car.signal===1&&blink?0xff8a10:0x2a1c10,TurnR:hazard||car.signal===2&&blink?0xff8a10:0x2a1c10,
    Front:front||car.off?0x3a3e42:on?0xfffbea:0xdfe9f2,Grille:on&&!front?0xc8dcf0:0x14171b}
   if(real){
    // Their lamps are pictures already; only the light is added.
    const amber=side=>(hazard||car.signal===side&&blink)&&!car.off?0xff7a08:0
    Object.assign(colors,{Tail:rear||car.off?0:car.braking?0xff2412:on?0x8a0c08:0x300405,TurnL:amber(1),TurnR:amber(2),Front:front||car.off?0:on?0xfff4dc:0x4a5058,Blue:flashing(car,time)?.color||0})
   }
   for(const k in set.lamps)if(!real||colors[k])put(set.lamps[k],body,dent,0,colors[k])
   for(const w of set.wheels){
    place.position.set(w.at.x,w.at.y,crushed(w.at.z,dent));place.rotation.set(car.off||car.free?0:(car.m||0)*(car.dir||1)/w.at.y%(2*Math.PI),0,0);place.updateMatrix()
    at.multiplyMatrices(body,place.matrix);for(const mesh of w.meshes)put(mesh,at,null,0)
   }
  },
  end(){for(const mesh of batches)if(mesh.visible=mesh.count>0){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=mesh.geometry.attributes.aDent.needsUpdate=mesh.geometry.attributes.aFilm.needsUpdate=true}}
 }
}
