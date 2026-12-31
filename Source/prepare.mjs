// Makes light, game-ready copies of the downloaded models: node Source/prepare.mjs [name ...]
// Reads Traffic/ and Places/ and writes Ready/. The downloads stay as they are.
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
import {models} from './models.mjs'

globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()))
const hex=c=>new T.Color(c)
const V=()=>new T.Vector3()

// All triangles of the model in metres, standing on the ground, front to +z. One list entry for each mesh.
async function read(m){
 const b=fs.readFileSync(m.file),gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 const root=new T.Group();root.add(gltf.scene);if(m.turn)gltf.scene.applyMatrix4(m.turn);root.updateMatrixWorld(true)
 const list=[],box=new T.Box3(),keep=m.keep&&new RegExp(m.keep),only=m.only&&new RegExp(m.only),drop=m.drop&&new RegExp(m.drop)
 root.traverse(o=>{
  if(!o.isMesh)return
  const name=o.material.name,g=o.geometry
  if(drop&&drop.test(name)||keep&&!keep.test(name)||only&&!only.test(o.parent.name+' '+o.name)||o.material.opacity<.02)return
  const move=(o.material.map||o.material.normalMap)?.matrix;(o.material.map||o.material.normalMap)?.updateMatrix()
  const n=g.attributes.position.count,index=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:n},(_,i)=>i)
  if(!g.attributes.normal)g.computeVertexNormals()
  const pos=new Float32Array(n*3),norm=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3).fill(1),v=V(),k=new T.Matrix3().getNormalMatrix(o.matrixWorld)
  for(let i=0;i<n;i++){
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld).toArray(pos,i*3)
   v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(k).normalize().toArray(norm,i*3)
   if(g.attributes.uv){uv[2*i]=g.attributes.uv.getX(i);uv[2*i+1]=g.attributes.uv.getY(i);if(move){const [x,y]=new T.Vector2(uv[2*i],uv[2*i+1]).applyMatrix3(move).toArray();uv[2*i]=x;uv[2*i+1]=y}}
   if(g.attributes.color&&o.material.vertexColors)v.fromBufferAttribute(g.attributes.color,i).toArray(col,i*3)
  }
  // A mirrored part has its triangles inside out.
  if(o.matrixWorld.determinant()<0)for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]]
  list.push({material:o.material,name:o.name,pos,norm,uv,col,index})
 })
 const crop=m.crop&&new T.Box3(V().fromArray(m.crop[0]),V().fromArray(m.crop[1])),grow=()=>{box.makeEmpty();const v=V();for(const l of list)for(const i of l.index)box.expandByPoint(v.fromArray(l.pos,i*3))}
 grow()
 // `crop` is in shares of the whole size, before scaling.
 if(crop){const size=box.getSize(V()),v=V();for(const l of list){const out=[];for(let i=0;i<l.index.length;i+=3){let ok=true;for(let j=0;j<3;j++)ok&&=crop.containsPoint(v.fromArray(l.pos,l.index[i+j]*3).sub(box.min).divide(size));if(ok)out.push(l.index[i],l.index[i+1],l.index[i+2])}l.index=Uint32Array.from(out)};grow()}
 const size=box.getSize(V()),scale=m.length?m.length/size.z:m.scale||1,mid=box.getCenter(V())
 for(const l of list)for(let i=0;i<l.pos.length;i+=3){l.pos[i]=(l.pos[i]-mid.x)*scale;l.pos[i+1]=(l.pos[i+1]-box.min.y)*scale;l.pos[i+2]=(l.pos[i+2]-mid.z)*scale}
 // The ground of a scan slopes; the game's stops are flat.
 if(m.level)for(const l of list)for(let i=0;i<l.pos.length;i+=3)l.pos[i+1]-=m.level(l.pos[i],l.pos[i+2])
 // A plain model gets its colours by position, and an open building gets its missing roof or body: boxes, each as opposite corners in metres and a colour.
 if(m.shade)for(const l of list)for(let i=0;i<l.pos.length;i+=3)hex(m.shade(l.pos[i],l.pos[i+1],l.pos[i+2],l.norm[i],l.norm[i+2])).toArray(l.col,i)
 if(m.box){
  for(const [a,b,c,d,e,f,color] of m.box){const g=new T.BoxGeometry(d-a,e-b,f-c).translate((a+d)/2,(b+e)/2,(c+f)/2),n=g.attributes.position.count
  list.push({material:new T.MeshStandardMaterial({name:'Box',color,roughness:.9}),name:'Box',pos:g.attributes.position.array,norm:g.attributes.normal.array,uv:g.attributes.uv.array,col:new Float32Array(n*3).fill(1),index:Uint32Array.from(g.index.array)})}
 }
 if(m.tinted)for(const l of list.filter(l=>l.material.name===m.tinted[0])){
  const high=l.index.map((_,i,a)=>l.pos[3*a[i-i%3]+1]>m.tinted[1]?1:0)
  list.push({...l,window:true,index:l.index.filter((_,i)=>high[i])});l.index=l.index.filter((_,i)=>!high[i])
 }
 return {list:list.filter(l=>l.index.length),size:size.multiplyScalar(scale)}
}

// Join lists, and points that are the same in every way.
function weld(lists){
 const at=new Map(),pos=[],norm=[],uv=[],col=[],index=[]
 for(const l of lists){
  const to=new Map()
  for(const i of l.index){
   let k=to.get(i)
   if(k===undefined){
    const key=[l.pos[3*i],l.pos[3*i+1],l.pos[3*i+2]].map(v=>Math.round(v*2e4))+','+[l.norm[3*i],l.norm[3*i+1],l.norm[3*i+2]].map(v=>Math.round(v*24))+','+Math.round(l.uv[2*i]*4096)+','+Math.round(l.uv[2*i+1]*4096)+','+[0,1,2].map(j=>Math.round(l.col[3*i+j]*64))
    k=at.get(key)
    if(k===undefined){at.set(key,k=pos.length/3);for(let j=0;j<3;j++){pos.push(l.pos[3*i+j]);norm.push(l.norm[3*i+j]);col.push(l.col[3*i+j])}uv.push(l.uv[2*i],l.uv[2*i+1])}
    to.set(i,k)
   }
   index.push(k)
  }
 }
 const out=[];for(let i=0;i<index.length;i+=3)if(index[i]!==index[i+1]&&index[i+1]!==index[i+2]&&index[i]!==index[i+2])out.push(index[i],index[i+1],index[i+2])
 return {pos:new Float32Array(pos),norm:new Float32Array(norm),uv:new Float32Array(uv),col:new Float32Array(col),index:Uint32Array.from(out)}
}
// Only the points in use
function compact(g,index){
 const to=new Map(),pick=[];const out=index.map(i=>{let k=to.get(i);if(k===undefined){to.set(i,k=pick.length);pick.push(i)}return k})
 const take=(a,n)=>{const r=new Float32Array(pick.length*n);pick.forEach((i,k)=>{for(let j=0;j<n;j++)r[k*n+j]=a[i*n+j]});return r}
 return {pos:take(g.pos,3),norm:take(g.norm,3),uv:take(g.uv,2),col:take(g.col,3),index:Uint32Array.from(out)}
}
// Loose pieces up to `crumb` metres may go; anything larger is a panel or a wheel and stays.
const lighter=(g,error,crumb=.02)=>reduce(reduce(g,Math.min(error,crumb),['Prune']),error,[])
function reduce(g,error,flags){
 if(g.index.length<36)return g
 const n=g.pos.length/3,a=new Float32Array(n*5);for(let i=0;i<n;i++){a.set(g.norm.subarray(3*i,3*i+3),5*i);a[5*i+3]=g.uv[2*i];a[5*i+4]=g.uv[2*i+1]}
 const [index]=simplifier.simplifyWithAttributes(g.index,g.pos,3,a,5,[.05,.05,.05,.02,.02],null,0,error,['ErrorAbsolute',...flags])
 return compact(g,index)
}
// The smallest error in metres that brings all parts together under the wanted number of triangles
// Fewer but larger leaves: simplifying would crumple them like paper.
function sparse(g,share){
 const up=Array.from({length:g.pos.length/3},(_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},at=new Map()
 // Points in the same place belong to the same leaf, whatever their normals.
 for(let i=0;i<up.length;i++){const k=[0,1,2].map(j=>Math.round(g.pos[3*i+j]*500)).join();if(at.has(k))up[root(i)]=root(at.get(k));else at.set(k,i)}
 for(let i=0;i<g.index.length;i+=3){up[root(g.index[i])]=root(g.index[i+1]);up[root(g.index[i])]=root(g.index[i+2])}
 const leaves=new Map(),out=[],pos=g.pos.slice(),grow=Math.min(2.6,1/Math.sqrt(share))
 for(let i=0;i<g.index.length;i+=3){const k=root(g.index[i]);if(!leaves.has(k))leaves.set(k,[]);leaves.get(k).push(g.index[i],g.index[i+1],g.index[i+2])}
 let due=0
 for(const l of leaves.values()){
  if((due+=share)<1)continue
  due--;out.push(...l);const own=[...new Set(l)]
  for(let j=0;j<3;j++){const mid=own.reduce((n,i)=>n+g.pos[3*i+j],0)/own.length;for(const i of own)pos[3*i+j]=mid+(g.pos[3*i+j]-mid)*grow}
 }
 return compact({...g,pos},Uint32Array.from(out))
}
function fit(parts,wanted){
 const count=l=>l.reduce((n,p)=>n+p.g.index.length/3,0)
 if(count(parts)<=wanted)return parts
 const green=parts.filter(p=>p.look.leaf)
 if(green.length){
  // Every kind of leaf gets the same number of triangles, and what a small one leaves over goes to the others.
  let left=Math.min(count(green),wanted*.5);const rest=parts.filter(p=>!p.look.leaf),out=[]
  for(const [i,p] of green.sort((a,b)=>a.g.index.length-b.g.index.length).entries()){const n=p.g.index.length/3,own=Math.min(n,left/(green.length-i));left-=own;out.push(own<n?{...p,g:sparse(p.g,own/n)}:p)}
  return [...out.filter(p=>p.g.index.length),...fit(rest,wanted-count(out))]
 }
 // The smallest crumbs that can reach the number at all
 const all=(e,crumb)=>parts.map(p=>({...p,g:lighter(p.g,e,crumb)})),crumb=[.02,.05,.12].find(c=>count(all(.6,c))<=wanted)
 let low=.0002,high=.6,best
 if(crumb)for(let i=0;i<9;i++){const e=Math.sqrt(low*high),l=all(e,crumb);if(count(l)>wanted)low=e;else{high=e;best=l}}
 if(!best){
  // Many small loose pieces: only the rough method gets them down.
  best=all(.03);const share=wanted/count(best)
  console.warn('rough version',wanted);if(share<1)best=best.map(p=>p.g.index.length<120?p:{...p,g:compact(p.g,simplifier.simplifySloppy(p.g.index,p.g.pos,3,null,Math.floor(p.g.index.length*share/3)*3,1)[0])})
 }
 return best.filter(p=>p.g.index.length)
}

// What a part looks like in the game. Plain parts become one mesh with the colours in its points.
function look(m,l){
 const s=l.material,over=Object.entries(m.colors||{}).find(([k])=>new RegExp(k).test(s.name))?.[1]
 const glass=m.glass&&new RegExp(m.glass).test(s.name),paint=m.paint&&new RegExp(m.paint).test(s.name)
 if(glass||l.window)return {key:'glass',color:0x0a0d10,rough:.06,metal:.25,solid:true}
 const color=over?hex(over[0]):s.color.clone(),metal=over?over[1]:s.isMeshBasicMaterial?0:s.metalness,rough=over?over[2]:s.isMeshBasicMaterial?1:s.roughness
 const map=over?null:s.map,through=s.transmission>0?.25:s.opacity,clear=!over&&(s.transmission>0||s.transparent&&(through<.99||map)),cutout=Object.entries(m.cutout||{}).find(([k])=>new RegExp(k).test(s.name))?.[1],cut=!over&&!clear&&(s.alphaTest>0||!!cutout)
 // Some makers gave the tyres the body's material.
 if(paint&&l.wheel)return {key:'tyre',color:0x141516,rough:.85,metal:0}
 if(paint)return {key:'paint',color,rough:.27,metal:Math.min(.6,metal),map}
 if(map||s.normalMap&&!over&&m.kind!=='car')return {key:s.uuid,leaf:!!m.leaves&&new RegExp(m.leaves).test(s.name),color,rough:cutout?1:rough,metal:cutout?0:metal,map,normal:s.normalMap,orm:cutout?null:s.metalnessMap,emissive:s.emissiveMap,clear,cut,cutout,opacity:through,both:s.side===T.DoubleSide,unlit:s.isMeshBasicMaterial}
 if(clear)return {key:'clear'+Math.round(through*5)+color.getHexString(),color,rough,metal,clear,opacity:through}
 return {key:'plain'+Math.round(Math.min(metal,.9)*2)+Math.round(rough*2),bake:color,rough,metal:Math.min(metal,.9),both:true,glow:!over&&s.emissive&&s.emissiveIntensity>0&&s.emissive.getHex()>0&&m.kind!=='car'?s.emissive:null}
}
function group(m,list){
 const by=new Map()
 for(let l of list){
  l={...l};const k=look(m,l)
  if(k.glow){k.key='glow'+k.glow.getHexString();k.color=k.glow}
  else if(k.bake){l.col=l.col.slice();for(let i=0;i<l.col.length;i+=3){l.col[i]*=k.bake.r;l.col[i+1]*=k.bake.g;l.col[i+2]*=k.bake.b}}
  if(!by.has(k.key))by.set(k.key,{look:k,list:[]});by.get(k.key).list.push(l)
 }
 return [...by.values()].map(({look,list})=>({look,g:weld(list)}))
}

// Drops the triangles nobody outside can see, so the lighter versions spend theirs on what shows.
function visible(m,list){
 const R=640,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],depth=new Float32Array(R*R)
 for(const l of list)for(const i of l.index)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],l.pos[3*i+j]);hi[j]=Math.max(hi[j],l.pos[3*i+j])}
 const mid=lo.map((v,j)=>(v+hi[j])/2),reach=Math.hypot(...hi.map((v,j)=>v-lo[j]))/2*1.01,k=R/2/reach,near=Math.max(.012,reach/R*2.5)
 const see=list.map(l=>new Uint8Array(l.index.length/3)),solid=list.map(l=>!look(m,l).clear&&!look(m,l).cut),flat=list.map(l=>new Float32Array(l.pos.length))
 for(let d=0;d<44;d++){
  const y=-.12+1.08*(d+.5)/44,a=d*2.39996,h=Math.sqrt(1-y*y),f=[Math.cos(a)*h,y,Math.sin(a)*h],s=[-Math.sin(a),0,Math.cos(a)],u=[f[1]*s[2],f[2]*s[0]-f[0]*s[2],-f[1]*s[0]]
  depth.fill(-1e9)
  list.forEach((l,q)=>{const p=l.pos,o=flat[q];for(let i=0;i<p.length;i+=3){const x=p[i]-mid[0],y=p[i+1]-mid[1],z=p[i+2]-mid[2];o[i]=R/2+k*(x*s[0]+z*s[2]);o[i+1]=R/2+k*(x*u[0]+y*u[1]+z*u[2]);o[i+2]=x*f[0]+y*f[1]+z*f[2]}
   if(!solid[q])return
   for(let t=0;t<l.index.length;t+=3){
    const a=3*l.index[t],b=3*l.index[t+1],c=3*l.index[t+2],ax=o[a],ay=o[a+1],bx=o[b]-ax,by=o[b+1]-ay,cx=o[c]-ax,cy=o[c+1]-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-9)continue
    const x1=Math.min(R-1,Math.floor(ax+Math.max(0,bx,cx))),y1=Math.min(R-1,Math.floor(ay+Math.max(0,by,cy)))
    for(let y=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)));y<=y1;y++)for(let x=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)));x<=x1;x++){const v=((x-ax)*cy-(y-ay)*cx)/det,w=((y-ay)*bx-(x-ax)*by)/det;if(v<0||w<0||v+w>1)continue;const e=o[a+2]+v*(o[b+2]-o[a+2])+w*(o[c+2]-o[a+2]);if(e>depth[y*R+x])depth[y*R+x]=e}
   }
  })
  const shows=(x,y,z)=>z>=depth[Math.min(R-1,Math.max(0,Math.round(y)))*R+Math.min(R-1,Math.max(0,Math.round(x)))]-near
  list.forEach((l,q)=>{const o=flat[q],v=see[q];for(let t=0;t<v.length;t++){if(v[t])continue;const a=3*l.index[3*t],b=3*l.index[3*t+1],c=3*l.index[3*t+2];if(shows(o[a],o[a+1],o[a+2])||shows(o[b],o[b+1],o[b+2])||shows(o[c],o[c+1],o[c+2])||shows((o[a]+o[b]+o[c])/3,(o[a+1]+o[b+1]+o[c+1])/3,(o[a+2]+o[b+2]+o[c+2])/3))v[t]=1}})
 }
 return list.map((l,q)=>({...l,index:l.index.filter((_,i)=>see[q][i/3|0])})).filter(l=>l.index.length)
}

// Wheels: each touches the ground at one place, and its tyre is the circle through that place.
function wheels(m,list,size){
 const found={}
 for(const front of [1,-1]){
  const low=[];for(const l of list)for(const i of l.index){const x=l.pos[3*i],y=l.pos[3*i+1],z=l.pos[3*i+2];if(y<.03&&z*front>size.z*.1&&Math.abs(x)>size.x*.25)low.push(z)}
  if(!low.length)throw Error(m.name+': no wheel touches the ground')
  low.sort((a,b)=>a-b);const z=m.axles?m.axles[front>0?0:1]:(low[low.length*.02|0]+low[low.length*.98|0])/2
  let best=0,radius=m.radius
  if(!radius)for(let r=.28;r<.62;r+=.005){let n=0;for(const l of list)for(let i=0;i<l.pos.length;i+=3)if(Math.abs(l.pos[i])>size.x*.28&&Math.abs(l.pos[i+2]-z)<r&&l.pos[i+1]<2*r&&Math.abs(Math.hypot(l.pos[i+1]-r,l.pos[i+2]-z)-r)<.006)n++;if(n/r>best){best=n/r;radius=r}}
  for(const side of [1,-1])found[(front>0?'F':'R')+(side>0?'L':'R')]={z,radius,side}
 }
 const named=m.wheel&&new RegExp(m.wheel),parts={}
 for(const [id,w] of Object.entries(found)){
  let lo=9,hi=-9;const mine=[]
  for(const l of list){
   const inside=[],rest=[]
   for(let i=0;i<l.index.length;i+=3){
    let ok=true
    for(let j=0;j<3&&ok;j++){const k=3*l.index[i+j];ok=l.pos[k]*w.side>size.x*.24&&Math.hypot(l.pos[k+1]-w.radius,l.pos[k+2]-w.z)<w.radius*(named?1.12:1.015)}
    ;(ok&&(!named||named.test(l.material.name))?inside:rest).push(l.index[i],l.index[i+1],l.index[i+2])
   }
   if(inside.length){for(const i of inside){lo=Math.min(lo,l.pos[3*i]);hi=Math.max(hi,l.pos[3*i])}mine.push({...l,index:Uint32Array.from(inside)});l.index=Uint32Array.from(rest)}
  }
  const at=[(lo+hi)/2,w.radius,w.z]
  // Moved to its own middle, with its own copy of the points
  parts[id]={at,radius:w.radius,list:mine.map(l=>{const c=compact(l,l.index);for(let i=0;i<c.pos.length;i+=3)for(let j=0;j<3;j++)c.pos[i+j]-=at[j];return outward({...l,...c,wheel:true})})}
 }
 return parts
}
// Some makers left the wheels of one side inside out.
function outward(l){
 const {pos:p,norm:n,index}=l;let volume=0
 const cross=t=>{const [a,b,c]=[0,1,2].map(j=>V().fromArray(p,3*index[t+j]));return [a,b.sub(a).cross(c.sub(a))]}
 for(let t=0;t<index.length;t+=3){const [a,k]=cross(t);volume+=a.dot(k)}
 if(volume<0)for(let t=0;t<index.length;t+=3)[index[t],index[t+1]]=[index[t+1],index[t]]
 let agree=0;for(let t=0;t<index.length;t+=3)agree+=Math.sign(cross(t)[1].dot(V().fromArray(n,3*index[t])))
 if(agree<0)for(let i=0;i<n.length;i++)n[i]=-n[i]
 return l
}
// Light that is added over the lamps: copies of the lamp surfaces, a little in front of them. Boxes in shares of the size.
function lamps(m,list,size){
 const out={}
 for(const [slot,names,[x0,x1],[y0,y1],[z0,z1]] of m.lamps||[]){
  const test=new RegExp(names)
  for(const side of slot==='Turn'?[1,-1]:[0]){
   const mine=[]
   for(const l of list){
    if(!test.test(l.material.name))continue
    const index=[]
    for(let i=0;i<l.index.length;i+=3){
     const c=[0,0,0],n=[0,0,0];for(let j=0;j<3;j++)for(let k=0;k<3;k++){c[k]+=l.pos[3*l.index[i+j]+k]/3;n[k]+=l.norm[3*l.index[i+j]+k]}
     const x=Math.abs(c[0])/size.x*2,y=c[1]/size.y,z=c[2]/size.z+.5
     if(x>=x0&&x<=x1&&y>=y0&&y<=y1&&z>=z0&&z<=z1&&(!side||c[0]*side>0)&&(slot==='Blue'||n[2]*(z-.5)>-.3))index.push(l.index[i],l.index[i+1],l.index[i+2])
    }
    if(!index.length)continue
    const c=compact(l,index);for(let i=0;i<c.pos.length;i++)c.pos[i]+=c.norm[i]*.004;c.col.fill(1);c.uv.fill(0);mine.push(c)
   }
   const key=slot+(side>0?'L':side<0?'R':'');if(mine.length)(out[key]??=[]).push(...mine)
  }
 }
 return Object.fromEntries(Object.entries(out).map(([k,l])=>[k,weld(l)]))
}

// --- Writing ---
export function write(file,nodes,extras,limit){
 const chunks=[];let length=0;const json={asset:{version:'2.0',generator:'prepare.mjs'},extensionsUsed:['EXT_texture_webp'],extensionsRequired:['EXT_texture_webp'],scene:0,scenes:[{nodes:[],extras}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987}],buffers:[]}
 const view=(bytes,target)=>{const pad=(4-bytes.length%4)%4;json.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length,...(target?{target}:{})});chunks.push(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.length),Buffer.alloc(pad));length+=bytes.length+pad;return json.bufferViews.length-1}
 const raw=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
 const accessor=(a,type,componentType,count,target,more={})=>json.accessors.push({bufferView:view(raw(a),target),componentType,count,type,...more})-1
 const images=new Map(),materials=new Map()
 function texture(t,max,flat,cutout){
  const img=t.image,key=(t.source?.uuid||t.uuid)+max
  if(!images.has(key)){
   const s=Math.min(1,max/Math.max(img.width,img.height)),c=createCanvas(Math.max(1,Math.round(img.width*s)),Math.max(1,Math.round(img.height*s))),x=c.getContext('2d')
   x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height)
   // Some leaf pictures lost what is see-through: `cutout` tells by colour what belongs to the leaf.
   if(cutout){const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4)if(!cutout(d.data[i],d.data[i+1],d.data[i+2]))d.data[i+3]=0;else for(let j=0;j<3;j++)d.data[i+j]*=1.6;x.putImageData(d,0,0)}
   json.images.push({mimeType:'image/webp',bufferView:view(c.toBuffer('image/webp',flat?88:84))});json.textures.push({sampler:0,extensions:{EXT_texture_webp:{source:json.images.length-1}}})
   images.set(key,json.textures.length-1)
  }
  return {index:images.get(key)}
 }
 function material(k){
  if(!materials.has(k.key)){
   const c=k.bake?[1,1,1]:(k.color?.isColor?k.color:hex(k.color)).toArray(),m={name:k.key,doubleSided:!!k.both,pbrMetallicRoughness:{baseColorFactor:[...c,k.clear?k.opacity:1],metallicFactor:k.metal,roughnessFactor:k.rough}}
   if(k.map)m.pbrMetallicRoughness.baseColorTexture=texture(k.map,limit,false,k.cutout)
   if(k.orm)m.pbrMetallicRoughness.metallicRoughnessTexture=texture(k.orm,limit/2,true)
   if(k.normal)m.normalTexture=texture(k.normal,limit/2,true)
   if(k.emissive){m.emissiveTexture=texture(k.emissive,limit/2);m.emissiveFactor=[1,1,1]}
   if(k.glow)m.emissiveFactor=k.glow.toArray().map(v=>Math.min(1,v))
   if(k.clear)m.alphaMode='BLEND';else if(k.cut){m.alphaMode='MASK';m.alphaCutoff=k.cutout?.3:.45}
   json.materials.push(m);materials.set(k.key,json.materials.length-1)
  }
  return materials.get(k.key)
 }
 for(const {name,parts,at,extras} of nodes){
  const primitives=parts.map(({g,look})=>{
   const n=g.pos.length/3,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<g.pos.length;i++){lo[i%3]=Math.min(lo[i%3],g.pos[i]);hi[i%3]=Math.max(hi[i%3],g.pos[i])}
   const normal=new Int8Array(n*4),color=new Uint8Array(n*4).fill(255);for(let i=0;i<n;i++)for(let j=0;j<3;j++){normal[4*i+j]=Math.round(g.norm[3*i+j]*127);color[4*i+j]=Math.round(Math.min(1,g.col[3*i+j])*255)}
   const attributes={POSITION:accessor(g.pos,'VEC3',5126,n,34962,{min:lo,max:hi}),NORMAL:accessor(normal,'VEC3',5120,n,34962,{normalized:true})}
   json.bufferViews[json.accessors[attributes.NORMAL].bufferView].byteStride=4
   if(look.map||look.normal||look.orm||look.emissive)attributes.TEXCOORD_0=accessor(g.uv,'VEC2',5126,n,34962)
   if(color.some(c=>c<255))attributes.COLOR_0=accessor(color,'VEC4',5121,n,34962,{normalized:true})
   return {attributes,indices:accessor(n<65536?Uint16Array.from(g.index):g.index,'SCALAR',n<65536?5123:5125,g.index.length,34963),material:material(look)}
  })
  if(!primitives.length)continue
  json.meshes.push({name,primitives});json.nodes.push({name,mesh:json.meshes.length-1,...(at?{translation:at}:{}),...(extras?{extras}:{})});json.scenes[0].nodes.push(json.nodes.length-1)
 }
 json.buffers.push({byteLength:length})
 let text=Buffer.from(JSON.stringify(json));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)])
 const head=Buffer.alloc(20);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+length,8);head.writeUInt32LE(text.length,12);head.write('JSON',16)
 const bin=Buffer.alloc(8);bin.writeUInt32LE(length,0);bin.write('BIN\0',4)
 fs.writeFileSync(file,Buffer.concat([head,text,bin,...chunks]))
 return 28+text.length+length
}

// One download with several things in it: each becomes its own node, standing on the ground around its own middle.
async function collection(m){
 const nodes=[],triangles={}
 for(const [name,only] of Object.entries(m.pieces)){const {list}=await read({...m,only}),parts=group(m,list),lighter=m.leaves?[['',1],['Far',.22]]:[['',1]];for(const [end,share] of lighter){const full=parts.reduce((n,p)=>n+p.g.index.length/3,0),own=fit(parts,full*share);triangles[name+end]=own.reduce((n,p)=>n+p.g.index.length/3,0);nodes.push({name:name+end,parts:own})}}
 fs.mkdirSync('Ready',{recursive:true})
 return {name:m.name,triangles,MB:+(write('Ready/'+m.name+'.glb',nodes,{kind:m.kind},m.texture||1024)/1e6).toFixed(1)}
}
export async function prepare(m){
 await simplifier.ready
 if(m.pieces)return collection(m)
 const {list,size}=await read(m),nodes=[],triangles={},car=m.kind==='car'
 const lit=car?lamps(m,list,size):{},turning=car?wheels(m,list,size):{},budget=m.budget||(car?[100000,40000,20000]:[150000,40000,10000]),rest=list.filter(l=>l.index.length),seen=budget[1]?visible(m,rest):rest,body=group(m,car?seen:rest),shell=car?body:group(m,seen)
 for(const [i,wanted] of budget.entries()){
  const name=['near','mid','far'][i],parts=fit(i?shell:body,wanted*(car?.76:1));triangles[name]=parts.reduce((n,p)=>n+p.g.index.length/3,0)
  nodes.push({name,parts})
  for(const [id,w] of Object.entries(turning)){w.parts??=group(m,visible(m,w.list));const p=fit(w.parts,wanted*.06);triangles[name]+=p.reduce((n,p)=>n+p.g.index.length/3,0);nodes.push({name:name+'Wheel'+id,parts:p,at:w.at,extras:{radius:w.radius}})}
 }
 for(const [slot,g] of Object.entries(lit))nodes.push({name:'lamp'+slot,parts:fit([{g,look:{key:'lamp',color:0xffffff,rough:1,metal:0}}],1500)})
 fs.mkdirSync('Ready',{recursive:true})
 const bytes=write('Ready/'+m.name+'.glb',nodes,{size:size.toArray(),kind:m.kind},m.texture||1024)
 return {name:m.name,size:size.toArray().map(v=>+v.toFixed(2)),triangles,draws:body.length,wheels:Object.fromEntries(Object.entries(turning).map(([k,w])=>[k,[...w.at,w.radius].map(v=>+v.toFixed(2)).join(' ')])),lamps:Object.keys(lit).join(' '),MB:+(bytes/1e6).toFixed(1)}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const only=process.argv.slice(2)
 for(const m of models)if(!only.length||only.includes(m.name))console.log(JSON.stringify(await prepare(m)))
}
