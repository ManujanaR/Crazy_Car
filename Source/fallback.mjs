import * as T from 'three'
import fs from 'node:fs'

const drive=process.argv.includes('--drive')
const out={asset:{version:'2.0',generator:'Crazy_Car procedural fallback',copyright:'GPL-3.0-only'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],images:[],textures:[],animations:[],extensionsUsed:['KHR_materials_clearcoat']}
const blobs=[];let offset=0
const buffer=b=>{const i=out.bufferViews.push({buffer:0,byteLength:b.length,byteOffset:offset})-1;blobs.push(b,Buffer.alloc((-b.length)&3));offset+=b.length+((-b.length)&3);return i}
const attr=(values,size,type=5126,normalized=false)=>{
 const raw=type===5125?new Uint32Array(values):type===5121?new Uint8Array(values):new Float32Array(values)
 const min=Array(size).fill(Infinity),max=Array(size).fill(-Infinity)
 for(let i=0;i<raw.length;i++){min[i%size]=Math.min(min[i%size],raw[i]);max[i%size]=Math.max(max[i%size],raw[i])}
 const acc={bufferView:buffer(Buffer.from(raw.buffer)),componentType:type,count:raw.length/size,type:['','SCALAR','VEC2','VEC3','VEC4'][size]}
 if(type!==5121){acc.min=min;acc.max=max}else if(normalized)acc.normalized=true
 return out.accessors.push(acc)-1
}
const mats=new Map()
function mat(name,color,r=.4,m=.2,opts={}){
 if(mats.has(name))return mats.get(name)
 const desc={name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...color,opts.alpha??1],roughnessFactor:r,metallicFactor:m},...opts.extra}
 if(opts.alpha!==undefined)desc.alphaMode='BLEND'
 if(opts.emissive)desc.emissiveFactor=opts.emissive
 const i=out.materials.push(desc)-1;mats.set(name,i);return i
}
const box=(w,h,d,x=0,y=0,z=0)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);return g}
const cyl=(r,w,x=0,y=0,z=0,seg=20)=>{const g=new T.CylinderGeometry(r,r,w,seg);g.rotateZ(Math.PI/2);g.translate(x,y,z);return g}
const plane=(w,h,x=0,y=0,z=0,rx=0,ry=0)=>{const g=new T.PlaneGeometry(w,h,3,3);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);g.translate(x,y,z);return g}
function merge(list){
 const pos=[],norm=[],uv=[],idx=[]
 for(const g of list){
  const base=pos.length/3,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index
  for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(u?u.getX(i):0,u?u.getY(i):0)}
  for(let i=0;i<ix.count;i++)idx.push(base+ix.getX(i))
 }
 return {pos,norm,uv,idx}
}
function prim(geos,material,shade=false){
 const {pos,norm,uv,idx}=merge(Array.isArray(geos)?geos:[geos])
 const attributes={POSITION:attr(pos,3),NORMAL:attr(norm,3),TEXCOORD_0:attr(uv,2)}
 if(shade){
  const c=[];for(let i=0;i<pos.length;i+=3){const v=pos[i+1]<.65?190:245;c.push(v,v,v)}
  attributes.COLOR_0=attr(c,3,5121,true)
 }
 return {attributes,indices:attr(idx,1,5125),material}
}
function node(name,primitives,translation=[0,0,0],parent=null){
 const mesh=out.meshes.push({name,primitives})-1
 const i=out.nodes.push({name,mesh,translation})-1
 if(parent===null)out.scenes[0].nodes.push(i)
 else(out.nodes[parent].children??=[]).push(i)
 return i
}

const paint=mat('Deep metallic blue',[.006,.048,.328],.196,.62,{extra:{extensions:{KHR_materials_clearcoat:{clearcoatFactor:1,clearcoatRoughnessFactor:.066}}}})
const trim=mat('Trim 25',[.02,.025,.035],.3,.4)
const glass=mat('Glazing',[.095,.132,.17],.09,.12,{alpha:.42})
const innerGlass=mat('Inner glass',[.095,.132,.17],.09,.12,{alpha:.05})
const leather=mat('Leather',[.558,.0034,.0176],.56,0)
const uph=mat('Upholstery',[.86,.86,.87],.66,0)
const thread=mat('Thread',[.82,.82,.84],.55,0)
const tire=mat('Tire',[.08,.08,.09],.82,0)
const rim=mat('Rim',[.14,.15,.18],.24,.9)
const caliper=mat('Brakes 44',[.264,.219,.15],.36,.72)
const lamp=mat('Lamp housings',[.29,.32,.36],.18,.53)
const headLens=mat('Headlight lens',[.85,.92,1],.08,.25,{alpha:.11})
const tailLens=mat('Tail glass',[.24,.005,.004],.16,.22,{alpha:.32})
const mirrorL=mat('MirrorLeft',[.25,.31,.36],.06,1)
const mirrorR=mat('MirrorRight',[.25,.31,.36],.06,1)
const mirrorC=mat('MirrorCenter',[.25,.31,.36],.06,1)
const m1=mat('M1',[.8,.08,.08],.3,.2)
const m2=mat('M2',[.8,.08,.08],.3,.2)
const optic=(k,c)=>mat('Optic'+k,c,.22,.23,{emissive:[0,0,0]})

node('Body',[
 prim([box(1.92,.24,4.8,0,.28,0),box(1.92,.36,.7,0,.64,2.05),box(1.92,.44,.6,0,.68,-2.1),box(1.42,.12,1.8,0,1.44,-.4),box(.12,.52,.12,.74,1.22,.48),box(.12,.52,.12,-.74,1.22,.48),box(.12,.52,.12,.74,1.22,-1.35),box(.12,.52,.12,-.74,1.22,-1.35)],paint),
 prim([box(1.52,.34,.55,0,.85,.62),box(.28,.24,1.4,0,.48,-.1)],trim),
 prim([plane(1.4,.52,0,1.22,.56,-.55),plane(1.36,.44,0,1.2,-1.42,.62,Math.PI)],glass),
 prim([box(.02,.02,.02,0,.9,-1.2)],innerGlass),
 prim([box(.24,.08,.05,.72,.78,2.42),box(.24,.08,.05,-.72,.78,2.42)],lamp),
 prim([box(.26,.1,.02,.72,.78,2.45),box(.26,.1,.02,-.72,.78,2.45)],headLens),
 prim([box(.3,.08,.02,.72,.82,-2.42),box(.3,.08,.02,-.72,.82,-2.42)],tailLens),
 prim(plane(.16,.055,0,1.3,.3,0,Math.PI),mirrorC),
 prim(box(.24,.06,.02,.72,.78,2.43),optic('ProjectorL',[.9,.95,1])),
 prim(box(.24,.06,.02,-.72,.78,2.43),optic('ProjectorR',[.9,.95,1])),
 prim(box(.22,.02,.02,.72,.83,2.43),optic('DayL',[.78,.896,1])),
 prim(box(.22,.02,.02,-.72,.83,2.43),optic('DayR',[.78,.896,1])),
 prim(box(.18,.04,.02,.15,.72,2.43),optic('GrilleL',[.78,.896,1])),
 prim(box(.18,.04,.02,-.15,.72,2.43),optic('GrilleR',[.78,.896,1])),
 prim(box(.1,.03,.02,.84,.76,2.43),optic('TurnFrontL',[1,.55,.05])),
 prim(box(.1,.03,.02,-.84,.76,2.43),optic('TurnFrontR',[1,.55,.05])),
 prim(box(.26,.04,.02,.72,.82,-2.41),optic('TailL',[1,.04,.02])),
 prim(box(.26,.04,.02,-.72,.82,-2.41),optic('TailR',[1,.04,.02])),
 prim(box(.18,.04,.02,.72,.86,-2.41),optic('StopL',[1,.02,.01])),
 prim(box(.18,.04,.02,-.72,.86,-2.41),optic('StopR',[1,.02,.01])),
 prim(box(.1,.03,.02,.84,.78,-2.41),optic('TurnRearL',[1,.55,.05])),
 prim(box(.1,.03,.02,-.84,.78,-2.41),optic('TurnRearR',[1,.55,.05])),
 prim(box(.1,.03,.02,.6,.78,-2.41),optic('ReverseL',[1,1,1])),
 prim(box(.1,.03,.02,-.6,.78,-2.41),optic('ReverseR',[1,1,1]))
])

const anim=(name,pivot,axis,angle,geos,extra=[])=>{
 const id=node(name,[prim(geos,paint),...extra],pivot)
 const keys=Array.from({length:31},(_,i)=>i/30)
 const output=keys.flatMap(t=>new T.Quaternion().setFromAxisAngle(axis,angle*t*t*(3-2*t)).toArray())
 out.animations.push({name,samplers:[{input:attr(keys,1),output:attr(output,4)}],channels:[{sampler:0,target:{node:id,path:'rotation'}}]})
 return id
}

anim('Hood',[0,1.02,.92],new T.Vector3(1,0,0),-1.05,[box(1.56,.08,1.45,0,0,.72)])
anim('Trunk',[0,1.02,-1.65],new T.Vector3(1,0,0),1.05,[box(1.48,.18,.82,0,-.06,-.41)])

const fl=anim('FrontLeft',[.94,.72,.72],new T.Vector3(0,1,0),-1.15,[box(.09,.58,.98,0,0,-.49)],
 [prim(box(.18,.11,.08,.12,.26,-.16),trim),prim(plane(.16,.09,.12,.26,-.16,0,Math.PI),mirrorL)])
const fr=anim('FrontRight',[-.94,.72,.72],new T.Vector3(0,1,0),1.15,[box(.09,.58,.98,0,0,-.49)],
 [prim(box(.18,.11,.08,-.12,.26,-.16),trim),prim(plane(.16,.09,-.12,.26,-.16,0,Math.PI),mirrorR)])
const rl=anim('RearLeft',[.94,.72,-.26],new T.Vector3(0,1,0),-1.15,[box(.09,.58,.98,0,0,-.49)])
const rr=anim('RearRight',[-.94,.72,-.26],new T.Vector3(0,1,0),1.15,[box(.09,.58,.98,0,0,-.49)])

for(const [name,parent] of [['WindowFrontLeft',fl],['WindowFrontRight',fr],['WindowRearLeft',rl],['WindowRearRight',rr]]){
 node(name,[prim(box(.02,.38,.86,0,0,0),glass)],[0,.46,-.49],parent)
}

node('Engine',[prim([box(.86,.36,.95,0,0,0)],trim),prim([box(.6,.06,.65,0,.21,0)],paint)],[0,.7,1.82])
node('Bench',[prim([box(1.42,.18,.52,0,0,0),box(1.42,.56,.16,0,.32,-.2)],leather,true)],[0,.48,-1.05])
for(const [name,x] of [['Driver',.39],['Passenger',-.39]]){
 node(name,[
  prim([box(.52,.18,.62,0,-.05,.04),box(.5,.66,.16,0,.28,-.22)],leather,true),
  prim([box(.44,.03,.03,0,.04,.24)],thread)
 ],[x,.56,-.06])
}
node('Steering',[
 prim(new T.TorusGeometry(.17,.022,12,28),uph),
 prim(box(.16,.12,.04,0,0,0),trim),
 prim(box(.03,.02,.02,.09,.02,0),m1),
 prim(box(.03,.02,.02,-.09,.02,0),m2)
],[.39,.89,.35])
node('Throttle',[prim(box(.06,.16,.02,0,0,0),trim)],[.28,.38,.72])
node('Brake',[prim(box(.1,.1,.02,0,0,0),trim)],[.39,.4,.72])

for(const [id,x,z,w] of [['FL',.84,1.5,.285],['FR',-.84,1.5,.285],['RL',.84,-1.45,.295],['RR',-.84,-1.45,.295]]){
 node('Wheel'+id,[prim(cyl(.35,w),tire),prim(cyl(.24,w*.88),rim)],[x,.35,z])
 if(id[0]==='F')node('Brake'+id,[prim([cyl(.19,.04),box(.08,.12,.06,0,.14,-.08)],caliper)],[x*.88,.35,z])
}

out.buffers=[{byteLength:offset}]
const raw=Buffer.from(JSON.stringify(out)),json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)])
const head=(...args)=>Buffer.from(new Uint32Array(args).buffer)
fs.writeFileSync(drive?'G90-drive.glb':'G90-review.glb',Buffer.concat([head(0x46546c67,2,28+json.length+offset,json.length,0x4e4f534a),json,head(offset,0x004e4942),...blobs]))
