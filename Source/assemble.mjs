import {bakeCar} from "./bake.mjs"
import * as T from 'three'
import fs from 'node:fs'
const file=fs.readFileSync('G90-original.glb'), b=file.readUInt32LE(12)+20
const j=JSON.parse(file.subarray(20,b))
const nodes=j.nodes.map(x=>{let o=new T.Object3D();o.name=x.name;if(x.rotation)o.quaternion.fromArray(x.rotation);if(x.translation)o.position.fromArray(x.translation);if(x.scale)o.scale.fromArray(x.scale);return o})
j.nodes.forEach((x,i)=>x.children?.forEach(k=>nodes[i].add(nodes[k])))
nodes.at(-1).updateMatrixWorld(true)
let fmt=v=>v.toArray().map(a=>a.toFixed(3)).join(' ')
let meshes=[]
j.nodes.forEach((x,i)=>{
 if(x.mesh==null)return
 let p=j.meshes[x.mesh].primitives[0],a=j.accessors[p.attributes.POSITION]
 let box=new T.Box3(new T.Vector3(...a.min),new T.Vector3(...a.max)).applyMatrix4(nodes[i].matrixWorld)
 let info=[i,nodes[i].parent.name,p.material,a.count,fmt(box.min),fmt(box.max)]
 meshes.push({i,p,box,info})
})
const read=k=>{
 let a=j.accessors[k],v=j.bufferViews[a.bufferView],buf=j.buffers[v.buffer],raw=buf.uri?Buffer.from(buf.uri.split(',')[1],'base64'):file.subarray(b+8)
 const typ={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
 return new typ(raw.buffer,raw.byteOffset+(a.byteOffset||0)+(v.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]))
}
function parts({i,p}){
 const pos=read(p.attributes.POSITION),ind=read(p.indices),points=[],uf=[],seen=new Map(),groups=new Map()
 const find=x=>uf[x]===x?x:uf[x]=find(uf[x])
 for(let k=0;k<pos.length/3;k++){
  const point=new T.Vector3().fromArray(pos,3*k).applyMatrix4(nodes[i].matrixWorld)
  const key=point.toArray().map(x=>Math.round(x*5000)).join(',')
  points.push(point);uf.push(seen.get(key)??k);seen.set(key,k)
 }
 const ids=[]
 for(let k=2;k<ind.length;k+=p.mode===5?1:3){
  let [u,v,w]=[ind[k-2],ind[k-1],ind[k]]
  if(u===v||v===w||w===u)continue
  if(p.mode===5 && k%2)[v,u]=[u,v]
  uf[find(u)]=find(w);uf[find(v)]=find(w);ids.push(u,v,w)
 }
 for(let k of ids){
  let h=find(k);if(!groups.has(h))groups.set(h,{box:new T.Box3(),idx:[]})
  let g=groups.get(h);g.idx.push(k);g.box.expandByPoint(points[k])
 }
 return Array.from(groups.values()).sort((a,b)=>b.idx.length-a.idx.length)
}
const out={asset:{version:'2.0',generator:'BMW G90 review assembly',copyright:'MattDoesBlender • CC BY-NC-SA 4.0 • adapted for review'},extras:{source:'https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141',license:'https://creativecommons.org/licenses/by-nc-sa/4.0/'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],images:[],textures:[],animations:[],extensionsUsed:['KHR_materials_clearcoat']}
const blobs=[];let offset=0
function buffer(b){
 let index=out.bufferViews.push({buffer:0,byteLength:b.length,byteOffset:offset})-1
 blobs.push(b,Buffer.alloc((-b.length)&3));offset+=b.length+((-b.length)&3)
 return index
}
function attr(values,size,index=false){
 const raw=index?new Uint32Array(values):new Float32Array(values)
 let min=Array(size).fill(Infinity),max=Array(size).fill(-Infinity)
 raw.forEach((v,i)=>{if(!Number.isFinite(v))throw Error('NaN');min[i%size]=Math.min(min[i%size],v);max[i%size]=Math.max(max[i%size],v)})
 return out.accessors.push({bufferView:buffer(Buffer.from(raw.buffer)),componentType:index?5125:5126,count:values.length/size,type:['','SCALAR','VEC2','VEC3','VEC4'][size],min,max})-1
}
let textures=new Map(),materials=new Map()
function texture(index){
 if(!textures.has(index)){
  let im=j.images[index]
  let source=out.images.push({name:im.uri.split('/')[1],bufferView:buffer(fs.readFileSync(im.uri)),mimeType:'image/png'})-1
  textures.set(index,out.textures.push({source})-1)
 }
 return {index:textures.get(index)}
}
function material(k){
 if(materials.has(k))return materials.get(k)
 const orig=j.materials[k],pbr=orig?.pbrMetallicRoughness,tex=pbr?.baseColorTexture?.index
 const props={baseColorFactor:[.024,.029,.038,1],roughnessFactor:.38,metallicFactor:.18}
 const desc={name:orig?.name??String(k),doubleSided:true,pbrMetallicRoughness:props}
 const set=(name,color,r,m)=>{desc.name=name;props.baseColorFactor=[...color,1];props.roughnessFactor=r;props.metallicFactor=m}
 if(tex!==undefined&&tex!==20){
  props.baseColorTexture=texture(tex);props.baseColorFactor=[1,1,1,1];props.metallicFactor=.06;props.roughnessFactor=.54
  if(orig.alphaMode==='MASK'){desc.alphaMode='MASK';desc.alphaCutoff=.38}
 }
 if(k===8){
  set('Deep metallic blue',drive?[.006,.048,.328]:[.004,.043,.212],.196,.62)
  desc.extensions={KHR_materials_clearcoat:{clearcoatFactor:1,clearcoatRoughnessFactor:.066}}
 }
 if(k===26||k===27){
  set(k===26?'Glazing':'Inner glass',[.095,.132,.17],.09,.12)
  props.baseColorFactor[3]=k===26?.42:.05;desc.alphaMode='BLEND';desc.doubleSided=false
 }
 if(k===22)set('Leather',drive?[.558,.0034,.0176]:[.68,.176,.039],.56,0)
 if(k===20)set('Upholstery',[.86,.86,.87],.66,0)
 if(k===13)set('M power',[1,1,1],.39,.22)
 if(k===23)set('Lamp housings',[.29,.32,.36],.18,.53)
 if(k===2||k===5||k===12||k===29||k===40)set('Carbon '+k,[.145,.155,.182],.25,.46)
 if(k===25||k===54||k===11)set('Trim '+k,[.006,.008,.012],.235,.45)
 if(k===43||k===46||k===47||k===50){
  set('Graphite wheels '+k,drive?[.037,.041,.053]:[.074,.079,.087],.47,.61)
  props.metallicRoughnessTexture=texture(19)
  desc.normalTexture={...texture(15),scale:.65}
 }
 if([44,45,48,49].includes(k))set('Brakes '+k,[.264,.219,.15],.36,.72)
 if(k==='DRL'||k==='Rear LED'){
   const c=k==='DRL'?[.78,.896,1]:[1,.008,.003]
   set(k,c,.22,.23);desc.emissiveFactor=c
 }
 if(k==='Tail glass'){set(k,[.24,.005,.004],.16,.22);props.baseColorFactor[3]=.52;desc.alphaMode='BLEND'}
 if(k==='Headlight lens'){set(k,[.13,.17,.22],.075,.12);props.baseColorFactor[3]=.16;desc.alphaMode='BLEND';desc.doubleSided=false}
 if(k==='Rim'){set(k,drive?[.0097,.011,.015]:[.085,.096,.116],.19,.83)}
 if(k==='Tire')set(k,[.015,.016,.019],.74,.02)
 if(drive&&String(k).startsWith('Mirror'))set(k,[.25,.31,.36],.06,1)
 if(drive&&(k==='M1'||k==='M2'))set(k,[.6,.006,.011],.24,.17)
 if(drive&&k==='Thread'){
  set(k,[1,1,1],.7,0)
 }
 if(drive&&k==='Reflector')set(k,[.43,.49,.55],.17,.89)
 if(drive&&String(k).startsWith('Optic')){
  const c=k.includes('Tail')||k.includes('Stop')?[1,.003,.001]:k.includes('Turn')?[1,.27,.002]:[.76,.9,1]
  set(k,k.includes('Tail')?c.map(v=>v*.15):[.045,.05,.055],.15,.3);desc.emissiveFactor=c
 }
 materials.set(k,out.materials.push(desc)-1)
 return materials.get(k)
}
const drive=process.argv.includes('--drive')
const rolling={2275:'WheelRL',2300:'WheelRR',2285:'WheelFL',2289:'WheelFR',2282:'BrakeFR',2293:'BrakeFL'}
const pivots={Body:[0,0,0],Hood:[0,1.039,.572,-1.04],Trunk:[0,1.138,-2.32,1.16],
 WheelFL:[.86,.391,1.212],WheelFR:[-.852,.391,1.212],WheelRL:[.8,.4,-1.793],WheelRR:[-.793,.4,-1.791],
 BrakeFL:[.86,.391,1.212],BrakeFR:[-.852,.391,1.212],Steering:[.395,.986,-.012],
 Throttle:[.272,.332,.46],Brake:[.396,.55,.52],
 WindowFrontLeft:[0,0,0],WindowFrontRight:[0,0,0],WindowRearLeft:[0,0,0],WindowRearRight:[0,0,0],
 FrontLeft:[.88,.736,.482,-1.075],FrontRight:[-.88,.736,.482,1.075],
 RearLeft:[.88,.72,-.636,-1.02],RearRight:[-.88,.72,-.636,1.02],
 Driver:[0,0,0],Passenger:[0,0,0],Bench:[0,0,0],Engine:[0,0,0]}
let groups={}
function assign(i,k,g){
 const {min:l,max:h}=g.box,c=g.box.getCenter(new T.Vector3()),x=Math.abs(c.x),z=c.z,y=c.y,w=h.x-l.x
 const front=c.x>0?'FrontLeft':'FrontRight',rear=c.x>0?'RearLeft':'RearRight'
 if(drive){
  if(rolling[i])return rolling[i]
  if(l.x>.195&&h.x<.61&&l.y>.795&&h.z<.134&&l.z>-.14&&z<.05)return 'Steering'
  if(i===66&&l.z>.4&&h.z<.61&&l.y>.32&&h.y<.55&&l.x>.23&&h.x<.45)return x<.345?'Throttle':'Brake'
  if([46,2153,2155].includes(i)&&x>.6&&l.y>1&&h.y>1.35&&l.z> -1.42&&h.z<.23)return 'Window'+(z<-.65?rear:front)
 }
 if(i>=2275&&i<=2300)return 'Body'
 if(i===2339||i===32||i===40||i===62||i===60||i===44&&z>1.85&&y>.81)return 'Hood'
 if(i===52)return 'Engine'
 if(i===2188||i===2170||i===2257||i===36&&z< -2.49&&y>.84&&w>1.2)return 'Trunk'
 if(i===66&&w>1.1&&z< -2.41)return 'Trunk'
 if(z< -2.7&&x<.56&&y>.7&&y<1.105&&w<.8&&l.y>.668)return 'Trunk'
 if(i===66||i===67||i===71){
   if(x>.335&&x<.5&&l.y<.6&&h.y>.88&&l.z<-.53&&h.z<.01&&z>-.8)return c.x>0?'Driver':'Passenger'
   if(i===71&&z<-.99)return 'Bench'
 }
 if(i===58&&x>.65&&l.z> -1.66&&h.z<.43)return z<-.62?rear:front
 if(i===66&&x>.657&&x<.78&&y>.4&&y<1.008&&l.z> -1.51&&h.z<.4&&w<.148&&h.z-l.z<.4&&Math.abs(z+.63)>.12)return z<-.62?rear:front
 if(k===25&&x>.64&&l.z>-.755&&h.z>.42&&h.y>1.42&&l.y>1.02)return front
 if(i===36&&g.idx.length===2722*3||i===66&&w>.21&&x>.7&&l.z>-.71&&h.z>.4&&l.y<.4)return front
 if(i===36&&g.idx.length===1942*3||i===66&&w>.18&&x>.69&&l.z< -1.66&&h.z<-.6&&l.y<.46)return rear
 if(x>.605&&w<.48&&l.y>.305&&h.y<1.47&&l.z> -1.775&&h.z<.545){
  if(x>.86&&z< -1.175&&y<1)return rear
  if(i===36&&x<.925&&y<.925&&g.idx.length<400)return 'Body'
  if((x>.756||y>1.017||k===26||k===27)&&z>-.599&&l.z>-.745)return front
  if((x>.704||y>1.01)&&z<-.69&&h.z<-.65)return rear
 }
 return 'Body'
}
const keep=new Set([24,32,36,44,46,48,50,52,54,56,58,60,62,64,66,67,69,71,73,2151,2153,2155,2167,2170,2188,2209,2239,2275,2278,2282,2285,2289,2293,2297,2300,2331,2339])
for(const e of meshes){
 let {i,p}=e,k=p.material
 if(drive&&i===32)continue
 if(!keep.has(i)&&!(i>=77&&i<2149))continue
 const geom=p.attributes,world=nodes[i].matrixWorld,normalMatrix=new T.Matrix3().getNormalMatrix(world)
 const pos=read(geom.POSITION),normal=read(geom.NORMAL),uv=geom.TEXCOORD_0!==undefined?read(geom.TEXCOORD_1??geom.TEXCOORD_0):null
 const occlusion=k===8&&geom.COLOR_0!=null?read(geom.COLOR_0):null
 const remaps=new Map()
 const pieces=parts(e)
 if(drive&&i===66){
  // The rear-view glass shares the headliner mesh. Isolate only its front face.
  const shell=pieces[0],glass=[],rest=[]
  for(let j=0;j<shell.idx.length;j+=3){
   const tri=shell.idx.slice(j,j+3)
   const face=tri.every(q=>{
    const v=new T.Vector3().fromArray(pos,q*3).applyMatrix4(world)
    return Math.abs(v.x)<.12&&v.y>1.25&&v.y<1.325&&v.z>.007&&v.z<.011
   })
   ;(face?glass:rest).push(...tri)
  }
  if(!glass.length)throw Error('Rear-view glass missing')
  shell.idx=rest;pieces.push({box:shell.box,idx:glass,mirror:true})
 }
 for(let g of pieces){
  const id=assign(i,k,g),center=g.box.getCenter(new T.Vector3()),{min,max}=g.box
  let mat=k
  if(id==='Steering'&&i===66&&[242*3,249*3].includes(g.idx.length))mat=center.x>.395?'M1':'M2'
  if(drive&&(i===163||i===229||g.mirror))mat=g.mirror?'MirrorCenter':i===163?'MirrorLeft':'MirrorRight'
  if(k===26&&center.z< -2.4)mat='Tail glass'
  if(k===26&&center.z>1.45&&Math.abs(center.x)>.49&&center.y>.65)mat='Headlight lens'
  if(!drive&&k===23&&center.z< -2.4&&max.y-min.y<.054)mat='Rear LED'
  if([43,46,47,50].includes(k)){
   const radius=Math.max(max.z-min.z,max.y-min.y)*.5
   if(radius>.304)mat='Tire'
   else if(radius>.108)mat='Rim'
  }
  const bins=groups[id]??={}
  const data=bins[mat]??={pos:[],norm:[],uv:[],idx:[],color:[]}
  const key=id+':'+mat
  if(!remaps.has(key))remaps.set(key,new Map())
  const map=remaps.get(key)
  for(let ix=0;ix<g.idx.length;ix++){
   const q=g.idx[world.determinant()<0?ix+[0,1,-1][ix%3]:ix]
   if(!map.has(q)){
    map.set(q,data.pos.length/3)
    const point=new T.Vector3().fromArray(pos,q*3).applyMatrix4(world).sub(new T.Vector3(...pivots[id]))
    data.pos.push(...point);data.norm.push(...new T.Vector3().fromArray(normal,q*3).applyNormalMatrix(normalMatrix))
    if(k===8){
     // Original paint stores cavity shading in RGB and zero in alpha.
     const ao=.065+.935*(occlusion?.[q*4]??1)
     data.color.push(ao,ao,ao)
    }
    if(uv)data.uv.push(uv[2*q],uv[2*q+1])
   }
   data.idx.push(map.get(q))
  }
 }
}
// Twin running lights follow the lens sweep measured on the original headlamps.
if(!drive){
const strips=groups.Body.DRL={pos:[],norm:[],idx:[],uv:[]}
for(const s of [-1,1])for(const path of [
 [[.625,.709,1.928],[.62,.75,1.939],[.612,.776,1.941],[.598,.793,1.932]],
 [[.765,.732,1.837],[.76,.765,1.843],[.752,.792,1.848],[.739,.812,1.845]]
]){
 for(const [i,[x,y,z]] of path.entries()){
  const a=strips.pos.length/3
  for(const d of [-1,1]){
   strips.pos.push(s*(x+d*.0065),y,z-d*.0045)
   strips.norm.push(s*.6,0,.8)
  }
  if(i)strips.idx.push(a-2,a-1,a,a,a-1,a+1)
 }
}
}else{
 // Follow the actual rim, including its flattened lower edge.
 const rimData=groups.Steering[20],rim=new T.BufferGeometry()
 // Round the grip toward the driver without moving the switches or the hub.
 for(let i=0;i<rimData.pos.length;i+=3){
  const radius=Math.hypot(rimData.pos[i],rimData.pos[i+1]/.92)
  const crown=Math.max(0,1-((radius-.172)/.023)**2)
  if(rimData.norm[i+2]<0)rimData.pos[i+2]-=.0025*crown
 }
 rim.setAttribute('position',new T.Float32BufferAttribute(rimData.pos,3));rim.setIndex(rimData.idx)
 const wheel=new T.Mesh(rim,new T.MeshBasicMaterial({side:T.DoubleSide}))
 const stitches=groups.Steering.Thread={pos:[],norm:[],uv:[],color:[],idx:[]}
 for(let i=0;i<190;i++){
  const a=2*Math.PI*i/190
  if(Math.abs(Math.sin(a))<.19||Math.abs(Math.cos(a))<.1)continue
  const p=new T.Vector3(.166*Math.cos(a),.153*Math.sin(a),-.21)
  const hit=new T.Raycaster(p,new T.Vector3(0,0,1)).intersectObject(wheel)[0]
  if(!hit)continue
  const tangent=new T.Vector3(-Math.sin(a),.92*Math.cos(a),.36*Math.cos(a))
  const across=new T.Vector3(Math.cos(a),.92*Math.sin(a),.36*Math.sin(a))
  const base=hit.point;base.z-=.00065
  for(const [j,col] of [[-1,[.13,.53,.9]],[0,[.03,.09,.42]],[1,[.6,.016,.02]]]){
   const n=stitches.pos.length/3
   for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const point=base.clone().addScaledVector(tangent,u*.0019).addScaledVector(across,j*.0011+v*.00041)
    stitches.pos.push(...point);stitches.norm.push(0,.36,-.93);stitches.color.push(...col)
   }
   stitches.idx.push(n,n+1,n+2,n+1,n+2,n+3)
  }
 }
 // Trace the horn pad below the badge with a second, smaller stitch path.
 const hub=new T.CatmullRomCurve3([[0,.999],[.045,.986],[.059,.949],[.049,.894],[0,.88],[-.049,.894],[-.059,.949],[-.045,.986]].map(([x,y])=>new T.Vector3(x,y-.951,0)),true)
 for(let i=0;i<88;i++){
  const p=hub.getPointAt(i/88),t=hub.getTangentAt(i/88)
  const hit=new T.Raycaster(p.setZ(-.14),new T.Vector3(0,0,1)).intersectObject(wheel)[0]
  if(!hit||Math.abs(hit.face.normal.z)<.3)continue
  const n=stitches.pos.length/3,normal=hit.face.normal
  for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
   const dx=u*.00135*t.x-v*.00038*t.y,dy=u*.00135*t.y+v*.00038*t.x
   stitches.pos.push(p.x+dx,p.y+dy,hit.point.z-.00046-(normal.x*dx+normal.y*dy)/normal.z)
   stitches.norm.push(...normal);stitches.color.push(.29,.265,.25)
  }
  stitches.idx.push(n,n+1,n+2,n+1,n+2,n+3)
 }
 // Project the double seam onto both front seat cushions, following the side bolsters.
 for(const seat of ['Driver','Passenger']){
  const upholstery=groups[seat][22],geo=new T.BufferGeometry()
  // Cut the shoulder inserts on the original triangles so both hides meet without a gap.
  const shell=groups[seat][20],center=seat==='Driver'?.395:-.395
  const edge=y=>.157+.026*Math.cos((y-.90)*10)-.05*T.MathUtils.smoothstep(y,1.012,1.118)
  const verts=[]
  for(let i=0;i<shell.pos.length;i+=3){
   const x=Math.abs(shell.pos[i]-center),y=shell.pos[i+1]-.035,z=shell.pos[i+2]+.395
   const d=Math.min(x-edge(y),y-.627,1.274-y,z+.278+(y-.83)*.41)
   verts.push({d,index:i/3})
  }
  const black=[],red=new Map()
  for(let i=0;i<shell.idx.length;i+=3){
   const tri=shell.idx.slice(i,i+3).map(j=>verts[j])
   if(tri.every(v=>v.d<=0)){black.push(...shell.idx.slice(i,i+3));continue}
   const sides=[[],[]]
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3],side=Number(a.d>0)
    sides[side].push(a.index)
    if(side===Number(b.d>0))continue
    const t=a.d/(a.d-b.d),cut=shell.pos.length/3
    for(const field of ['pos','norm','uv']){
     const data=shell[field],size=field==='uv'?2:3
     for(let k=0;k<size;k++)data.push(T.MathUtils.lerp(data[size*a.index+k],data[size*b.index+k],t))
    }
    new T.Vector3().fromArray(shell.norm,3*cut).normalize().toArray(shell.norm,3*cut)
    sides[0].push(cut);sides[1].push(cut)
   }
   const insert=sides[1].map(j=>{
    if(!red.has(j)){
     red.set(j,upholstery.pos.length/3)
     for(const field of ['pos','norm'])upholstery[field].push(...shell[field].slice(j*3,j*3+3))
     if(upholstery.uv.length)upholstery.uv.push(0,0)
    }
    return red.get(j)
   })
   for(const [face,dst] of [[sides[0],black],[insert,upholstery.idx]]){
    for(let j=2;j<face.length;j++)dst.push(face[0],face[j-1],face[j])
   }
  }
  shell.idx=black
  geo.setAttribute('position',new T.Float32BufferAttribute(upholstery.pos,3));geo.setIndex(upholstery.idx)
  const cushion=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
  const seams=groups[seat].Thread={pos:[],norm:[],uv:[],color:[],idx:[]}
  for(const side of [-1,1])for(let i=0;i<65;i++){
   const y=.754+i*.005
   const x=center+side*(edge(y)+.005)
   const hit=new T.Raycaster(new T.Vector3(x,y+.035,0),new T.Vector3(0,0,-1)).intersectObject(cushion)[0]
   if(!hit||Math.abs(hit.face.normal.z)<.36)continue
   const n=seams.pos.length/3,normal=hit.face.normal
   for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const dx=u*.00055,dy=v*.00172
    seams.pos.push(x+dx,y+.035+dy,hit.point.z+.00055-(normal.x*dx+normal.y*dy)/normal.z)
    seams.norm.push(...normal);seams.color.push(.07,.015,.018)
   }
   seams.idx.push(n,n+1,n+2,n+1,n+2,n+3)
  }
  for(const side of [-1,1])for(const offset of [.126,.131])for(let i=0;i<68;i++){
   const z=i*.0055-.049,x=center+side*(offset+.015*z)
   const hit=new T.Raycaster(new T.Vector3(x,1,z-.395),new T.Vector3(0,-1,0)).intersectObject(cushion)[0]
   if(!hit)continue
   const n=seams.pos.length/3,normal=hit.face.normal
   if(Math.abs(normal.y)<.4)continue
   for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const dx=u*.00055,dz=v*.0019
    seams.pos.push(x+dx,hit.point.y+.00046-(normal.x*dx+normal.z*dz)/normal.y,z-.395+dz)
    seams.norm.push(...normal);seams.color.push(.15,.117,.11)
   }
   seams.idx.push(n,n+1,n+2,n+1,n+2,n+3)
  }
 }
 // Lens profiles sampled in vehicle space. Split the rear light guides at the trunk seam.
 const front=[]
 for(const id of ['Body','Hood'])for(const [k,data] of Object.entries(groups[id])){
  if(![8,11,25,54].includes(+k))continue
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data.pos,3));g.setIndex(data.idx)
  const part=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  part.position.fromArray(pivots[id]);part.updateMatrixWorld();front.push(part)
 }
 function guide(id,key,path,r,side){
  let points=path.map(([x,y,z])=>new T.Vector3(x*side,y+.035,z-.395).sub(new T.Vector3(...pivots[id])))
  if(key==='Grille'){
   points=new T.CatmullRomCurve3(points).getSpacedPoints(100)
   for(const p of points){
    const hit=new T.Raycaster(new T.Vector3(p.x,p.y,2.4),new T.Vector3(0,0,-1)).intersectObjects(front)[0]
    if(hit)p.z=Math.max(p.z,hit.point.z+.0035)
   }
  }
  const tube=new T.TubeGeometry(new T.CatmullRomCurve3(points),path.length*4,r,10,false)
  const material=key==='Reflector'?key:'Optic'+key+(side>0?'L':'R')
  const data=groups[id][material]??={pos:[],norm:[],uv:[],idx:[]}
  const n=data.pos.length/3
  data.pos.push(...tube.attributes.position.array);data.norm.push(...tube.attributes.normal.array)
  for(const ix of tube.index.array)data.idx.push(n+ix)
 }
 for(const side of [1,-1]){
  guide('Body','Grille',[[.03,.691,2.509],[.055,.766,2.479],[.097,.788,2.458],[.26,.788,2.459],[.42,.773,2.446],[.478,.739,2.446],[.46,.649,2.445],[.398,.581,2.46],[.16,.575,2.488],[.06,.588,2.50],[.03,.691,2.509]],.002,side)
  for(const path of [
   [[.625,.68,2.332],[.62,.715,2.34],[.614,.741,2.345],[.602,.755,2.346]],
   [[.765,.696,2.235],[.76,.728,2.242],[.751,.756,2.25],[.74,.769,2.251]]
  ])guide('Body','Day',path,.006,side)
  guide('Body','TurnFront',[[.555,.738,2.373],[.616,.748,2.342],[.69,.758,2.29],[.767,.772,2.229],[.81,.786,2.188]],.004,side)
  for(const [x,y,z] of [[.577,.724,2.353],[.704,.737,2.28]]){
   const bezel=Array.from({length:17},(_,i)=>{
    const a=i*Math.PI/8,u=.019*Math.cos(a)
    return [x+u,y+.012*Math.sin(a),z-u*.54]
   })
   guide('Body','Reflector',bezel,.0018,side)
   guide('Body','Projector',[[x-.01,y,z+.005],[x,y,z+.002],[x+.01,y,z-.005]],.006,side)
  }
  for(const y of [.878,.931]){
   const upper=y>.9
   const row=[[upper?.38:.32,y,upper?-2.421:-2.423],[.43,y,-2.416],[.54,y,-2.399],[.613,y,-2.383]]
   const corner=[[.626,y,-2.378],[.7,y,-2.353],[.745,y+.004,-2.326],[.775,y+.017,-2.289],[.793,y+.018,upper?-2.22:-2.25]]
   guide('Trunk','Tail',row,.005,side);guide('Body','Tail',corner,.006,side)
   if(upper)guide('Body','Stop',corner.map(([x,h,z])=>[x,h-.01,z]),.005,side)
  }
  guide('Body','TurnRear',[[.628,.907,-2.378],[.7,.908,-2.351],[.746,.912,-2.32],[.78,.924,-2.274]],.004,side)
  guide('Trunk','Reverse',[[.33,.902,-2.426],[.41,.902,-2.419],[.48,.902,-2.41]],.004,side)
 }
}
if(drive)bakeCar(groups,pivots)
for(let [name,bins] of Object.entries(groups)){
 const pivot=pivots[name],translation=pivot.slice(0,3);translation[1]-=.035;translation[2]+=.395
 const node=out.nodes.push({name,translation,mesh:out.meshes.length})-1
 out.scenes[0].nodes.push(node)
 const primitives=[]
 for(const [key,data] of Object.entries(bins)){
  const attributes={POSITION:attr(data.pos,3),NORMAL:attr(data.norm,3)}
  if(data.color?.length){
   const colors=Buffer.alloc(data.color.length/3*4,255)
   for(let i=0;i<data.color.length;i++)colors[i+Math.floor(i/3)]=Math.round(255*Math.min(1,Math.max(0,data.color[i])))
   attributes.COLOR_0=out.accessors.push({bufferView:buffer(colors),componentType:5121,normalized:true,count:colors.length/4,type:'VEC4'})-1
  }
  if(data.uv.length){if(data.uv.length*3!==data.pos.length*2)throw Error(key);attributes.TEXCOORD_0=attr(data.uv,2)}
  primitives.push({attributes,indices:attr(data.idx,1,true),material:material(Number.isNaN(+key)?key:+key)})
 }
 out.meshes.push({name,primitives})
 console.log(name,primitives.length,Object.values(bins).reduce((a,d)=>a+d.idx.length/3,0))
 if(pivot.length===4){
  const axis=['Hood','Trunk'].includes(name)?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
  const keys=Array.from({length:31},(_,i)=>i/30)
  const output=keys.flatMap(t=>new T.Quaternion().setFromAxisAngle(axis,pivot[3]*t*t*(3-2*t)).toArray())
  out.animations.push({name,samplers:[{input:attr(keys,1),output:attr(output,4),interpolation:'LINEAR'}],channels:[{sampler:0,target:{node,path:'rotation'}}]})
 }
}
for(const [i,node] of out.nodes.entries()){
 if(!node.name.startsWith('Window'))continue
 const door=out.nodes.find(n=>n.name===node.name.slice(6))
 door.children=[i]
 node.translation=node.translation.map((x,k)=>x-door.translation[k])
 out.scenes[0].nodes.splice(out.scenes[0].nodes.indexOf(i),1)
}
out.buffers=[{byteLength:offset}]
const raw=Buffer.from(JSON.stringify(out)),json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)])
const head=(...args)=>Buffer.from(new Uint32Array(args).buffer)
fs.writeFileSync(drive?'G90-drive.glb':'G90-review.glb',Buffer.concat([head(0x46546c67,2,28+json.length+offset,json.length,0x4e4f534a),json,head(offset,0x004e4942),...blobs]))
