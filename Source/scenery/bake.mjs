// Shrinks scanned plants and rocks (Poly Haven, CC0) for the game. Run once by hand; the game only reads its result.
// usage: node bake.mjs <folder with the glTF scans> <folder with the alpha pictures> <output folder>
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {MeshoptSimplifier as M} from 'meshoptimizer'
import sharp from 'sharp'
const [,,scans,alphas,out]=process.argv;await M.ready
let seed=11;const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
const chunks=[],index={};let size=0
function keep(name,{pos,nor,uv,col,idx}){
 let max=0;for(const v of pos)max=Math.max(max,Math.abs(v))
 const n=pos.length/3,p=new Int16Array(n*4),q=new Int8Array(n*4),t=new Float32Array(uv),c=new Uint8Array(n*4)
 for(let i=0;i<n;i++){for(let k=0;k<3;k++){p[i*4+k]=Math.round(pos[i*3+k]/max*32767);q[i*4+k]=Math.round(nor[i*3+k]*127)}c.fill(col?Math.round(col[i]*255):255,i*4,i*4+4)}
 const entry=index[name]={n,scale:max/32767,at:[]}
 for(const a of [p,q,t,c,new Uint16Array(idx)]){const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),pad=Buffer.alloc((4-b.length%4)%4);entry.at.push([size,a.length]);chunks.push(b,pad);size+=b.length+pad.length}
 console.log(name.padEnd(12),idx.length/3|0,'triangles',n,'points')
}
function open(name){
 const dir=`${scans}/${name}/`,g=JSON.parse(readFileSync(dir+name+'.gltf')),bin=readFileSync(dir+g.buffers[0].uri)
 const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],w={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],C={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType]
  if(v.byteStride&&v.byteStride!==w*C.BYTES_PER_ELEMENT)throw Error('interleaved')
  const at=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),b=bin.buffer.slice(at,at+a.count*w*C.BYTES_PER_ELEMENT);return new C(b)}
 return (node,mat)=>{const n=g.nodes.find(n=>n.name===node),p=g.meshes[n.mesh].primitives.find(p=>g.materials[p.material].name===mat);return {pos:read(p.attributes.POSITION),nor:read(p.attributes.NORMAL),uv:p.attributes.TEXCOORD_0===undefined?null:read(p.attributes.TEXCOORD_0),idx:read(p.indices)}}
}
// Connected pieces of a mesh, as lists of triangles
function pieces({pos,idx}){
 const up=Uint32Array.from({length:pos.length/3},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
 for(let i=0;i<idx.length;i+=3){const a=find(idx[i]);up[find(idx[i+1])]=a;up[find(idx[i+2])]=find(a)}
 const lists=new Map();for(let i=0;i<idx.length;i+=3){const r=find(idx[i]);let l=lists.get(r);if(!l)lists.set(r,l=[]);l.push(idx[i],idx[i+1],idx[i+2])}
 return [...lists.values()]
}
// Rewrites a mesh with only the points its triangles use.
function compact(m,idx,scale=1,ao){
 const map=new Map(),o={pos:[],nor:[],uv:[],col:[],idx:[]}
 for(const i of idx){let k=map.get(i);if(k===undefined){k=map.size;map.set(i,k);for(let q=0;q<3;q++){o.pos.push(m.pos[i*3+q]*scale);o.nor.push(m.nor[i*3+q])}o.uv.push(m.uv[i*2],m.uv[i*2+1]);o.col.push(ao?ao(m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]):1)}o.idx.push(k)}
 return o
}
const join=(...ms)=>{const o={pos:[],nor:[],uv:[],col:[],idx:[]};for(const m of ms){const n=o.pos.length/3;for(const k of ['pos','nor','uv','col'])for(const v of m[k])o[k].push(v);for(const i of m.idx)o.idx.push(i+n)}return o}
function solid(m,triangles,{largest=0,scale=1,ao,rough=false}={}){
 let idx=m.idx
 if(largest){const len=l=>{const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const i of l)for(let k=0;k<3;k++){const v=m.pos[i*3+k];b[k]=Math.min(b[k],v);b[k+3]=Math.max(b[k+3],v)}return Math.hypot(b[3]-b[0],b[4]-b[1],b[5]-b[2])}
  const all=pieces(m).map(l=>[len(l),l]).sort((a,b)=>b[0]-a[0]).slice(0,largest);const o=[];for(const [,l] of all)for(const i of l)o.push(i);idx=o}
 idx=Uint32Array.from(idx)
 const p=Float32Array.from(m.pos)
 let [r]=M.simplify(idx,p,3,triangles*3,rough?1:.3,rough?['Permissive']:[])
 if(r.length>triangles*4.5)[r]=M.simplifySloppy(idx,p,3,null,triangles*3,1)
 return compact(m,r,scale,ao)
}
// A trunk as a clean tube through the middle of the scanned one
function tube(m,rings,sides,scale,tile){
 let lo=1e9,hi=-1e9;for(let i=1;i<m.pos.length;i+=3){lo=Math.min(lo,m.pos[i]);hi=Math.max(hi,m.pos[i])}
 const o={pos:[],nor:[],uv:[],col:[],idx:[]};let v=0,last,before=9
 for(let r=0;r<=rings;r++){
  const y=Math.max(lo,0)+(hi*.985-Math.max(lo,0))*(r/rings)**1.25,band=(hi-lo)*.012;let x=0,z=0,n=0,R=0
  for(let i=0;i<m.pos.length;i+=3)if(Math.abs(m.pos[i+1]-y)<band){x+=m.pos[i];z+=m.pos[i+2];n++}
  if(!n)continue
  x/=n;z/=n;for(let i=0;i<m.pos.length;i+=3)if(Math.abs(m.pos[i+1]-y)<band)R+=Math.hypot(m.pos[i]-x,m.pos[i+2]-z)
  R=Math.max(.012,R/n)
  // The trunk ends where it forks.
  if(r>2&&R>before*1.25)break;before=R;if(last)v+=Math.hypot(x-last[0],y-last[1],z-last[2])*scale/tile;last=[x,y,z]
  const base=o.pos.length/3
  for(let s=0;s<=sides;s++){const a=s/sides*Math.PI*2,c=Math.cos(a),d=Math.sin(a);o.pos.push((x+c*R)*scale,(r?y:y-.25)*scale,(z+d*R)*scale);o.nor.push(c,0,d);o.uv.push(s/sides*Math.max(1,Math.round(.3*6.28*scale/tile*.6)),v);o.col.push(Math.min(1,.55+r/rings*2))
   if(base&&s<sides){const a=base+s,b=a-sides-1;o.idx.push(b,a,b+1,b+1,a,a+1)}}
 }
 return o
}
// Twigs: an even choice from all scanned ones, each as a flat card with its own piece of the picture, enlarged to cover for the missing.
function cards(m,count,grow,{use=()=>true,scale=1,sprig=0,bough=0,drop=0}={}){
 const found=[]
 for(const l of pieces(m)){
  const ids=[...new Set(l)],n=ids.length;if(n<3)continue
  let c=[0,0,0],u0=1e9,v0=1e9,u1=-1e9,v1=-1e9,U=0,V=0
  for(const i of ids){for(let k=0;k<3;k++)c[k]+=m.pos[i*3+k]/n;const u=m.uv[i*2],v=m.uv[i*2+1];U+=u/n;V+=v/n;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
  if(!use(u0,v0,u1,v1)||c[1]<drop+.35)continue
  c[1]-=drop
  let uu=0,uv=0,vv=0;const pu=[0,0,0],pv=[0,0,0]
  for(const i of ids){const u=m.uv[i*2]-U,v=m.uv[i*2+1]-V;uu+=u*u;uv+=u*v;vv+=v*v;for(let k=0;k<3;k++){const p=m.pos[i*3+k]-c[k]-(k===1?drop:0);pu[k]+=p*u;pv[k]+=p*v}}
  const det=uu*vv-uv*uv;if(det<1e-14)continue
  const A=pu.map((p,k)=>(p*vv-pv[k]*uv)/det),B=pu.map((p,k)=>(pv[k]*uu-p*uv)/det)
  found.push({c,A,B,U,V,r:[u0,v0,u1,v1]})
 }
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const f of found)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],f.c[k]);hi[k]=Math.max(hi[k],f.c[k])}
 let a=.01,b=hi[1]-lo[1],best
 for(let t=0;t<22;t++){const s=(a+b)/2,cells=new Map();for(const f of found){const k=f.c.map(v=>Math.floor(v/s)).join();const e=cells.get(k);if(e)e.push(f);else cells.set(k,[f])}if(cells.size>count)a=s;else{b=s;best=cells}}
 const o={pos:[],nor:[],uv:[],col:[],idx:[]},mid=lo.map((v,k)=>(v+hi[k])/2),half=lo.map((v,k)=>(hi[k]-v)/2)
 for(const cell of best.values()){
  const f=cell[random()*cell.length|0],g=grow*(.85+random()*.35),base=o.pos.length/3
  const d=f.c.map((v,k)=>(v-mid[k])/half[k]),depth=Math.min(1,Math.hypot(...d)),shade=Math.min(1,.42+.5*depth**1.5+.14*d[1])
  // A photographed fir twig growing from the start of the scanned stem, in its direction and lying flat
  if(bough){
   const [r,root]=boughs[random()*boughs.length|0],x=f.c[0]-mid[0],z=f.c[2]-mid[2];let e=f.B.map(v=>v/Math.hypot(...f.B));if(e[0]*x+e[2]*z<0)e=e.map(v=>-v)
   const roll=(random()-.5)*1.1,flat=Math.hypot(e[0],e[2])||1,a=[-e[2]/flat,0,e[0]/flat],b=[e[1]*a[2]-e[2]*a[1],e[2]*a[0]-e[0]*a[2],e[0]*a[1]-e[1]*a[0]],s=a.map((v,k)=>v*Math.cos(roll)+b[k]*Math.sin(roll)),k=bough/.36
   Object.assign(f,{A:s.map(v=>v*k),B:e.map(v=>-v*k),U:root,V:r[3]-.06,r})
  }
  // A small branch full of leaves in place of a single one: same place, about the same tilt
  if(sprig){
   const x=f.A,l=Math.hypot(...x),e=x.map(v=>v/l),dot=f.B.reduce((s,v,k)=>s+v*e[k],0),y=f.B.map((v,k)=>v-dot*e[k]),m=Math.hypot(...y),q=random()*4|0,side=random()<.5?1:-1
   Object.assign(f,{A:e.map(v=>v*sprig*2*side),B:y.map(v=>v/m*sprig*2),U:q%2*.5+.25,V:(q>>1)*.5+.25,r:[q%2*.5,(q>>1)*.5,q%2*.5+.5,(q>>1)*.5+.5]})
  }
  for(const [u,v] of [[f.r[0],f.r[1]],[f.r[2],f.r[1]],[f.r[2],f.r[3]],[f.r[0],f.r[3]]]){
   const p=f.c.map((c,k)=>c+((u-f.U)*f.A[k]+(v-f.V)*f.B[k])*g);let n=p.map((v,k)=>(v-mid[k])/half[k]**.5);n[1]+=.35;const l=Math.hypot(...n)||1
   o.pos.push(...p.map(v=>v*scale));o.nor.push(...n.map(v=>v/l));o.uv.push(u,v);o.col.push(shade)
  }
  o.idx.push(base,base+1,base+2,base,base+2,base+3)
 }
 console.log('   of',found.length,'twigs');return o
}
// Twigs in the fir's picture, and where across it each one's stem is
const boughs=[[[.19,.04,.435,.325],.31],[[.645,.035,.95,.385],.82],[[.305,.395,.655,.79],.485],[[.63,.44,.965,.84],.79]]
const only=process.env.ONLY?.split(',')||null,job=(k,f)=>{if(!only||only.includes(k))f()}
job('fir',()=>{
 const get=open('fir_tree_01'),use=(a,b,c,d)=>c<.12&&d-b>.25
 for(const [k,n,trunk,N,g,drop] of [['fir','a','a',1300,1.55,0],['spruce','b','b',1000,1.4,0],['pine','b','b',760,1.45,3.4]]){
  const id=`fir_tree_01_${n}_LOD0`,leaf=get(id,'fir_tree_01_twig'),wood=get(id,'fir_tree_01_trunk_'+trunk),bark=get(id,'fir_tree_01_bark')
  if(drop)for(const m of [wood,bark])for(let i=1;i<m.pos.length;i+=3)m.pos[i]-=drop
  const stem=tube(wood,12,8,1,1.1),limbs=solid(bark,420,{largest:46,ao:()=>.6})
  keep(k+'Wood',join(stem,limbs));keep(k+'Leaf',cards(leaf,N,1,{use,bough:g,drop}));keep(k+'WoodLow',tube(wood,4,5,1,1.1));keep(k+'LeafLow',cards(leaf,N/5|0,1.75,{use,bough:g,drop}))
 }
})
job('leafy',()=>{
 const get=open('tree_small_02'),id='tree_small_02_LOD0',z=3.1,use=(a,b,c,d)=>c-a>.02&&d-b>.02&&a<.72
 const leaf=get(id,'tree_small_02_leaves'),wood=get(id,'tree_small_02_trunk'),bark=get(id,'tree_small_02_branches')
 keep('leafyWood',join(tube(wood,12,8,z,1),solid(bark,700,{largest:40,scale:z,ao:()=>.7})));keep('leafyLeaf',cards(leaf,1700,1,{use,scale:z,sprig:.29}));keep('leafyWoodLow',tube(wood,5,5,z,1));keep('leafyLeafLow',cards(leaf,360,2,{use,scale:z,sprig:.29}))
})
job('broad',()=>{
 const get=open('jacaranda_tree'),id='jacaranda_tree_LOD0',z=.5
 const leaf=get(id,'jacaranda_tree_leaves'),wood=get(id,'jacaranda_tree_trunk'),bark=get(id,'jacaranda_tree_branches')
 keep('broadTrunk',solid(wood,520,{scale:z}));keep('broadWood',solid(bark,900,{largest:60,scale:z,ao:()=>.75}))
 keep('broadLeaf',cards(leaf,1900,5.5,{scale:z}));keep('broadTrunkLow',solid(wood,110,{scale:z}));keep('broadLeafLow',cards(leaf,420,11,{scale:z}))
})
job('small',()=>{
 const rocks=open('rock_moss_set_02'),more=open('rock_moss_set_01'),fern=open('fern_02'),bush=open('searsia_lucida')
 const base=(x,y)=>.45+.55*Math.min(1,Math.max(0,y/.35))
 for(const [k,n] of [['rock0','rock11'],['rock1','rock10'],['rock2','rock12']])keep(k,solid(rocks('rock_moss_set_02_'+n,'rock_moss_set_02'),420,{ao:base}))
 for(const [k,n] of [['crag0','rock01'],['crag1','rock04']])keep(k,solid(more('rock_moss_set_01_'+n,'rock_moss_set_01'),520,{ao:base}))
 keep('dry0',solid(open('namaqualand_boulder_04')('boulder_04','boulder_04'),520,{ao:base}));keep('dry1',solid(open('namaqualand_boulder_02')('boulder_02','boulder_02'),620,{ao:base}))
 keep('fern',solid(fern('fern_02_a','fern_02'),300,{ao:(x,y)=>.4+Math.min(.6,y*2.4)}))
 const id='searsia_lucida_b_LOD0';keep('bushWood',solid(bush(id,'searsia_lucida'),260,{largest:30}));keep('bushLeaf',cards(bush(id,'searsia_lucida_leaves'),230,1,{sprig:.34}))
})
writeFileSync(out+'/nature'+(only?'-'+only.join():'')+'.json',JSON.stringify(index));writeFileSync(out+'/nature'+(only?'-'+only.join():'')+'.bin',Buffer.concat(chunks));console.log('total',size)
