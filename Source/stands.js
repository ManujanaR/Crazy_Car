import * as T from 'three'
import {snowy} from './track.js'

// Buildings and trees from the prepared models. One copy of every part is shared by all of a kind.
const levels=['near','mid','far'],most=40
// shortcut: buildings beyond the 40 nearest of a kind are not drawn; raise `most` if streets ever get that full.
export function stands(scene,origin){
 const types=new Map(),place=new T.Matrix4(),turn=new T.Quaternion(),at=new T.Vector3(),size=new T.Vector3(),up=new T.Vector3(0,1,0),gone=new Set()
 let lit=[]
 // Casts the shadow of a building whose finest version would be too much work to draw twice.
 const ghost=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
 // `keep`: always near, never taken out of the memory
 function enlist(name,root,keep){
  const [w,,l]=root.userData.size||[8,8,8],type={reach:Math.hypot(w,l)/2,near:[],mid:[],far:[],cast:[],keep,seen:0},shared=new Map()
  const material=m=>{
   if(shared.has(m))return shared.get(m)
   m.envMapIntensity=.8
   // At night the walls catch a little of the light around them, and signs shine.
   const sign=m.emissive.getHex()>0
   if(!sign&&!m.transparent){m.emissive.set(0xffdcb0);m.emissiveMap=m.map;m.emissiveIntensity=0;
    // Painted parts keep their colour in this light.
    if(m.vertexColors){m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;')};m.customProgramCacheKey=()=>'painted'}
   }
   lit.push([m,sign?[.35,1.6]:[0,/station|racetrac/.test(name)?.2:.09]]);if(!m.transparent)snowy(m)
   shared.set(m,m);return m
  }
  const batch=(g,m)=>{const mesh=new T.InstancedMesh(g,m,most);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);return mesh}
  for(const level of levels){
   const node=root.getObjectByName(level)||root.getObjectByName('near'),parts=[];node.traverse(o=>{if(o.isMesh)parts.push(o)})
   const heavy=parts.reduce((n,o)=>n+o.geometry.index.count/3,0)>45000
   for(const o of parts){const mesh=batch(o.geometry,material(o.material));mesh.receiveShadow=true;mesh.castShadow=level!=='far'&&!heavy&&!o.material.transparent;type[level].push(mesh)}
   type[level].heavy=heavy
  }
  for(const o of type.mid)if(!o.material.transparent){const mesh=batch(o.geometry,ghost);mesh.castShadow=true;type.cast.push(mesh)}
  types.set(name,type);gone.delete(name)
 }
 // Nobody has been near one for a while: its memory is free for others. It is read again when the road comes to the next one.
 function release(name,type){
  const own=new Set()
  for(const level of [...levels,'cast'])for(const m of type[level]){scene.remove(m);m.dispose();m.geometry.dispose();if(m.material!==ghost)own.add(m.material)}
  for(const m of own){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}
  lit=lit.filter(([m])=>!own.has(m));types.delete(name);gone.add(name)
 }
 // Buildings around the car that have left the memory
 const lost=sites=>sites.find(q=>gone.has(q.name))?.name
 // Behind the camera only what is near is drawn, for shadows and mirrors.
 // `sites`: every building around the car as {name,x,y,z,yaw} and perhaps a scale
 function update(sites,s,eco,camera){
  const e=camera?.matrixWorld.elements
  for(const [name,type] of types){
   if(type.keep||s.time<type.seen||sites.some(q=>q.name===name))type.seen=s.time;else if(s.time-type.seen>45){release(name,type);continue}
   const count={near:0,mid:0,far:0,cast:0}
   const put=(level,site)=>{if(count[level]===most)return;turn.setFromAxisAngle(up,site.yaw);place.compose(at.set(site.x-origin.x,site.y,site.z-origin.z),turn,size.setScalar(site.scale||1));for(const m of type[level])m.setMatrixAt(count[level],place);count[level]++}
   const mine=[],reach=Math.min(480,type.reach*(eco?14:22))
   for(const q of sites)if(q.name===name){
    const d=Math.hypot(q.x-s.x,q.z-s.z)-type.reach*.8,ahead=e?-(q.x-origin.x-e[12])*e[8]-(q.z-origin.z-e[14])*e[10]:0
    if(d<reach&&(d<30||ahead>-type.reach))mine.push([d,q])
   }
   mine.sort((a,b)=>a[0]-b[0])
   for(const [i,[d,q]] of mine.entries()){
    const level=(!i||!type.near.heavy)&&d<(eco?9:18)?'near':d<(eco?30:50)?'mid':'far'
    put(level,q);if(type[level].heavy&&!type.mid.heavy)put('cast',q)
   }
   for(const k in count)for(const m of type[k]){if(count[k]||m.count){m.count=count[k];m.instanceMatrix.needsUpdate=true}m.visible=count[k]>0}
  }
 }
 const evening=v=>{for(const [m,[day,night]] of lit)m.emissiveIntensity=day+(night-day)*v}
 return {enlist,update,evening,lost,ready:types}
}
