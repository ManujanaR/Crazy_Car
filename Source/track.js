import {parkedAs,size} from './vehicles.mjs'
import {bays} from './parking.mjs'
import {CELLS,fbm,ground,inPit,noise2,railed,ridge,smooth,terrainY,TILE} from './ground.mjs'
import {limit,solid} from './rules.mjs'
import {LINE,lights} from './junction.mjs'
import {camera as trap} from './fines.mjs'
import * as T from 'three'
import {SIDE,at as route,changes,corners,crossings,distance,first,layby,laybys,origin,REACH,ROUND,RUN,spacing,spot,STUB,survey,world as fromLayby} from './course.mjs'
import {roadUsers} from './road-users.js'
import {props} from './places.js'
import {floor,nature} from './nature.js'
import {sky} from './sky.js'
import {look} from './weather.mjs'
import {stands} from './stands.js'
import {carWash} from './carwash.js'
import {rooms,solids,stops,town,tunnel} from './stops.mjs'
import {corners as cornersOf,overlap,within} from './plots.mjs'
import {audible,bank as gravel,HALF,line,puddle,shore,waterAt,waters} from './waters.mjs'
import {falling,flow,lakeSheet,mirrorPool,riverSheet,seaSheet,water} from './surf.js'
import {cloud} from './dust.js'

const V=(...v)=>new T.Vector3(...v)
// live: drawn on the CPU, so frequent repaints do not stall the graphics card.
export function canvasMap(w,h,draw,live=false){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d',live?{willReadFrequently:true}:undefined))
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return t
}

// --- Deterministic PRNG & smooth 2D noise ---
export function makeRng(seed=1337){
 let s=seed>>>0
 const next=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 return {next,range:(a,b)=>a+(b-a)*next()}
}
// --- Merge BufferGeometries (position, normal, uv, optional color) ---
export function mergeGeos(geos){
 let vCount=0,iCount=0
 const hasColor=geos.some(g=>g.getAttribute('color'))
 for(const g of geos){
  const p=g.getAttribute('position');vCount+=p.count
  iCount+=g.index?g.index.count:p.count
 }
 const pos=new Float32Array(vCount*3),norm=new Float32Array(vCount*3)
 const uv=new Float32Array(vCount*2),col=hasColor?new Float32Array(vCount*3):null
 const idx=new (vCount>65535?Uint32Array:Uint16Array)(iCount)
 let vo=0,io=0
 for(const g of geos){
  if(!g.getAttribute('normal'))g.computeVertexNormals()
  const p=g.getAttribute('position'),n=g.getAttribute('normal')
  const u=g.getAttribute('uv'),c=g.getAttribute('color')
  for(let i=0;i<p.count;i++){
   const k=(vo+i)*3
   pos[k]=p.getX(i);pos[k+1]=p.getY(i);pos[k+2]=p.getZ(i)
   norm[k]=n.getX(i);norm[k+1]=n.getY(i);norm[k+2]=n.getZ(i)
   if(u){uv[(vo+i)*2]=u.getX(i);uv[(vo+i)*2+1]=u.getY(i)}
   if(col){
    col[k]=c?c.getX(i):1;col[k+1]=c?c.getY(i):1;col[k+2]=c?c.getZ(i):1
   }
  }
  if(g.index){
   const arr=g.index.array
   for(let i=0;i<arr.length;i++)idx[io+i]=arr[i]+vo
   io+=arr.length
  }else{
   for(let i=0;i<p.count;i++)idx[io+i]=i+vo
   io+=p.count
  }
  vo+=p.count
 }
 const out=new T.BufferGeometry()
 out.setAttribute('position',new T.BufferAttribute(pos,3))
 out.setAttribute('normal',new T.BufferAttribute(norm,3))
 out.setAttribute('uv',new T.BufferAttribute(uv,2))
 if(col)out.setAttribute('color',new T.BufferAttribute(col,3))
 out.setIndex(new T.BufferAttribute(idx,1))
 return out
}
export function paintVerts(geo,fn){
 const p=geo.getAttribute('position'),n=geo.getAttribute('normal')
 const c=new Float32Array(p.count*3),tmp=new T.Color()
 for(let i=0;i<p.count;i++){
  fn(p.getX(i),p.getY(i),p.getZ(i),n?n.getX(i):0,n?n.getY(i):1,n?n.getZ(i):0,tmp,i)
  c[i*3]=tmp.r;c[i*3+1]=tmp.g;c[i*3+2]=tmp.b
 }
 geo.setAttribute('color',new T.BufferAttribute(c,3))
 return geo
}

// --- Load embedded Poly Haven textures from #scenery JSON (works on file://) ---
function readSceneryBank(){
 try{const el=document.getElementById('scenery');return el?JSON.parse(el.textContent||'{}'):{}}
 catch{return {}}
}
export const bank=readSceneryBank()
export function loadEmbeddedTexture(b64,opts={},onLoad){
 if(!b64)return null
 const img=new Image(),tex=new T.Texture(img)
 tex.colorSpace=opts.linear?T.NoColorSpace:T.SRGBColorSpace
 if(opts.repeat){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(opts.repeat[0],opts.repeat[1])}
 if(opts.anisotropy)tex.anisotropy=opts.anisotropy
 if(opts.mapping)tex.mapping=opts.mapping
 img.onload=()=>{tex.needsUpdate=true;onLoad?.(tex)}
 img.src='data:image/jpeg;base64,'+b64
 return tex
}

// Moss, meadow, cliff rock and snow caps, with gravel beside the road.
function groundColor(x,y,z,ny,d,c,sand=0,town=0){
 const n=fbm(x*.03,z*.03,3),edge=1-smooth(8.4,13.5,d)
 let r=.30+n*.14,g=.38+n*.15,b=.21+n*.07
 const mix=(t,R,G,B)=>{r+=(R-r)*t;g+=(G-g)*t;b+=(B-b)*t}
 mix(smooth(8,36,y)*(1-smooth(42,78,y))*.35,.46,.54,.28)
 const rs=.48+n*.2;mix(Math.max(1-smooth(.62,.86,ny),smooth(48,88,y)*.75),rs,rs*.98,rs*1.03)
 mix(smooth(86,124,y)*smooth(.52,.78,ny),.92,.95,1)
 mix(sand,1.08+n*.25,.90+n*.2,.70+n*.14)
 mix(edge,.48,.47,.40)
 mix(town*(1-smooth(12,34,d))*.8,.55,.54,.51)
 c.setRGB(r,g,b)
}

// Share of rock, sand, gravel and meadow at a place. The rest is forest floor.
function lie(x,y,z,ny,d,sand=0,town=0){
 return [Math.max(1-smooth(.66,.88,ny),smooth(48,88,y)*.75),sand,(1-smooth(9,14,d))*.75*(1-sand*.6),Math.max(town,smooth(.42,.62,fbm(x*.011+7,z*.011-3,3)))]
}

// --- Prop Geometry Builders ---
export function curvedBough(length,width,droop,fold,segs=4){
 const g=new T.PlaneGeometry(width,length,2,segs)
 const p=g.getAttribute('position'),uv=g.getAttribute('uv')
 for(let i=0;i<p.count;i++){
  const ox=p.getX(i),oy=p.getY(i)
  const t=Math.min(1,Math.max(0,(oy+length*.5)/length)) // 0 = trunk attachment, 1 = outer tip
  const side=ox/(width*.5||1) // -1, 0, +1
  const outZ=t*length
  // Graceful downward arch with slight upward sweep at tip like real fir/spruce
  const dropY=-droop*Math.pow(t,1.35)+droop*.22*Math.pow(t,3)
  // V-fold cross section so bough reads volumetric from any viewing angle
  const foldY=Math.abs(side)*fold*(1-t*.35)
  p.setXYZ(i,ox*(.35+.75*Math.sin(Math.min(1,t+.15)*Math.PI*.82)),dropY+foldY,outZ)
  uv.setXY(i,(side+1)*.5,t)
 }
 g.computeVertexNormals()
 // Bake interior-to-tip ambient occlusion in vertex color
 return paintVerts(g,(x,y,z,nx,ny,nz,c)=>{
  const t=Math.min(1,Math.max(0,z/Math.max(.1,length)))
  const ao=.38+.62*Math.pow(t,.72)
  c.setRGB(ao*.95,ao,ao*.94)
 })
}

function buildFallenLog(){
 const g=new T.CylinderGeometry(.24,.32,4.4,9,6)
 g.rotateZ(Math.PI/2)
 const p=g.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const bow=Math.sin((x+2.2)*.7)*.14
  p.setXYZ(i,x,y+.16+bow*.5,z+bow)
 }
 g.computeVertexNormals()
 return paintVerts(g,(x,y,z,nx,ny,nz,c)=>{
  const moss=smooth(.35,.85,ny)
  c.setRGB(.42*(1-moss)+.26*moss,.32*(1-moss)+.39*moss,.22*(1-moss)+.18*moss)
 })
}

function buildWRailSegment(len){
 // Profiled W-beam rail aligned along local +Z so yaw = atan2(dx, dz) fits seamlessly
 const shape=new T.Shape()
 shape.moveTo(0,-.15);shape.lineTo(.06,-.11);shape.lineTo(.06,-.04);shape.lineTo(.02,0)
 shape.lineTo(.06,.04);shape.lineTo(.06,.11);shape.lineTo(0,.15)
 shape.lineTo(-.02,.15);shape.lineTo(.035,.1);shape.lineTo(.035,.045);shape.lineTo(-.005,0)
 shape.lineTo(.035,-.045);shape.lineTo(.035,-.1);shape.lineTo(-.02,-.15);shape.closePath()
 const g=new T.ExtrudeGeometry(shape,{depth:len,bevelEnabled:false,steps:1})
 g.translate(0,0,-len*.5);g.computeVertexNormals()
 return g
}

// --- Subtle wind sway vertex shader for foliage ---
export function addWind(mat,uniforms,amp=.16){
 mat.onBeforeCompile=shader=>{
  shader.uniforms.uWindTime=uniforms.uWindTime;shader.uniforms.uGust=uniforms.uGust
  shader.uniforms.uWindAmp={value:amp}
  shader.vertexShader=`uniform float uWindTime;\nuniform float uWindAmp;\nuniform vec2 uGust;\n`+shader.vertexShader.replace(
   '#include <begin_vertex>',
   `#include <begin_vertex>
    float wPhase = uWindTime + position.x * 0.45 + position.z * 0.45;
    #ifdef USE_INSTANCING
      wPhase += instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.19;
    #endif
    float hMask = clamp(position.y / 10.0, 0.0, 1.0);
    transformed.x += (sin(wPhase) * uGust.x + uGust.y) * uWindAmp * hMask * hMask;
    transformed.z += cos(wPhase * 0.83) * uGust.x * uWindAmp * 0.6 * hMask * hMask;`
  )
 }
 return mat
}

// Snow lies on whatever faces up, first in patches. On the road the wheels of others keep two tracks darker in each lane.
const snowCover={value:0}
export function snowy(mat,where='ground'){
 const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.onBeforeCompile=(shader,renderer)=>{
  before.call(mat,shader,renderer);shader.uniforms.uSnow=snowCover
  shader.fragmentShader='uniform float uSnow;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(uSnow>.001){
   float faceUp=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
   float patchy=dot(diffuseColor.rgb,vec3(.4));
   float cover=${where==='leaves'?'smoothstep(.1,.95,faceUp*.5+.5)*.62':'smoothstep(.35,.75,faceUp)'}*smoothstep(patchy*.5,patchy*.5+.45,uSnow);
   ${where==='road'?'#ifdef USE_MAP\n float lane=abs(abs(vMapUv.x-.5)*14.4-2.65);cover*=1.-.5*smoothstep(.42,.12,abs(lane-.8));\n#endif':''}
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.87,.93),cover);roughnessFactor=mix(roughnessFactor,.88,cover);metalnessFactor*=1.-cover;
  }`)
 }
 mat.customProgramCacheKey=()=>key+'snow'+where
 return mat
}

// --- Main entry point: an endless road, built in pieces around the car ---
export function circuit(world,renderer){
 const scene=new T.Group()
 world.add(scene)
 const rng=makeRng(2026),rr=rng.range
 const dummy=new T.Object3D(),tmpColor=new T.Color()
 dummy.rotation.order='YXZ'
 const windUniforms={uWindTime:{value:0},uGust:{value:new T.Vector2(1,0)}}
 // --- Atmospheric fog & directional Alpine sun ---
 world.fog=new T.FogExp2(0xb4c6d0,.0016)
 const paintSky=sky(world,scene,renderer,loadEmbeddedTexture(bank.clouds,{repeat:[1,1]}))
 const hemi=new T.HemisphereLight(0xd3dfe8,0x354728,1.2),amb=new T.AmbientLight(0xd2dde6,.25),sun=new T.DirectionalLight(0xfff0d8,3.6)
 const sunOffset=V(75,135,120)
 sun.position.copy(sunOffset)
 sun.castShadow=true
 sun.shadow.camera.left=-95;sun.shadow.camera.right=95;sun.shadow.camera.top=95;sun.shadow.camera.bottom=-95
 sun.shadow.camera.near=15;sun.shadow.camera.far=480
 sun.shadow.mapSize.setScalar(2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.045;sun.shadow.radius=1.8
 const fill=new T.DirectionalLight(0x88aed4,.42)
 fill.position.set(120,75,-105)
 scene.add(hemi,amb,sun,fill,sun.target)
 scene.userData.sun=sun
 world.userData.sun=sun

 // --- Ground & distant mountains ---
 const terrainTex=loadEmbeddedTexture(bank.forest,{repeat:[1,1],anisotropy:8}),gravelTex=loadEmbeddedTexture(bank.gravel,{repeat:[4,4],anisotropy:8})
 const terrainMat=floor(bank,terrainTex)

 // The mountains stay on the horizon and travel with the car.
 const far=new T.RingGeometry(560,1080,220,26);far.rotateX(-Math.PI/2)
 {
  const p=far.getAttribute('position')
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z)
   // Their foot reaches far down, for the view from a hilltop.
   p.setY(i,-260+smooth(590,700,r)*276+smooth(630,840,r)*(40+ridge(x*.0031-7.1,z*.0031+3.4,5)*200+fbm(x*.008,z*.008,3)*22))
  }
  far.computeVertexNormals()
  // Woods up to the tree line, then rock with snow in its hollows
  paintVerts(far,(x,y,z,nx,ny,nz,c)=>{
   const n=fbm(x*.02,z*.02,4),wood=smooth(.62,.8,ny+n*.3)*(1-smooth(95,150,y+n*50)),snow=smooth(165,215,y+n*45)*smooth(.55,.75,ny)
   c.setRGB(.8+n*.25,.8+n*.25,.84+n*.25);c.lerp(tmpColor.setRGB(.16+n*.12,.24+n*.16,.13+n*.06),wood);c.lerp(tmpColor.setRGB(2.4,2.5,2.7),snow)
  })
  const uv=far.getAttribute('uv');for(let i=0;i<uv.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i));uv.setXY(i,a/Math.PI*9,p.getY(i)/190+Math.hypot(p.getX(i),p.getZ(i))/400)}
 }
 const heights=Float32Array.from({length:far.getAttribute('position').count},(_,i)=>far.getAttribute('position').getY(i));let opened=0
 const mountains=new T.Mesh(far,snowy(new T.MeshStandardMaterial({map:loadEmbeddedTexture(bank.cliff,{repeat:[1,1],anisotropy:4}),vertexColors:true,roughness:1,envMapIntensity:.6})));mountains.frustumCulled=false;scene.add(mountains)

 // --- Road surface, Poly Haven Asphalt 02 ---
 const roadMap=loadEmbeddedTexture(bank.road,{repeat:[1,1],anisotropy:8})
 const roadNormal=loadEmbeddedTexture(bank.normal,{repeat:[1,1],linear:true,anisotropy:8})
 const roadRough=loadEmbeddedTexture(bank.rough,{repeat:[1,1],linear:true,anisotropy:8})
 const roadMat=new T.MeshStandardMaterial({
  map:roadMap||undefined,
  normalMap:roadNormal||undefined,
  normalScale:new T.Vector2(.75,.75),
  roughnessMap:roadRough||undefined,
  color:roadMap?0xcfd3d6:0x585d62,
  roughness:.78,
  metalness:.03,
  envMapIntensity:.85
 })
 const shoulderMat=new T.MeshStandardMaterial({map:gravelTex,color:0xd8d4c8,roughness:1,metalness:0})
 // The loose edge of the road fades into the ground.
 const vergeMat=new T.MeshStandardMaterial({map:gravelTex,color:0xd8d4c8,roughness:1,transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})

 const lineMat=new T.MeshStandardMaterial({color:0xefefdf,roughness:.75,polygonOffset:true,polygonOffsetFactor:-1})
 const kerbWhite=new T.MeshStandardMaterial({color:0xe5e3da,roughness:.8})
 const kerbRed=new T.MeshStandardMaterial({color:0xb5302a,roughness:.8})
 // Puddles spread in the rain from the lowest spots, mirror the sky, and dry from the edge.
 const puddleMat=mirrorPool()
 const puddleGeo=new T.CircleGeometry(1,18);puddleGeo.rotateX(-Math.PI/2)
 const timberMat=new T.MeshStandardMaterial({color:0x4a3524,roughness:.9})
 const steelMat=new T.MeshStandardMaterial({color:0x323840,roughness:.42,metalness:.72})
 const winMat=new T.MeshStandardMaterial({color:0xffe4ad,emissive:0xffc970,emissiveIntensity:.25,roughness:.2})
 // W-beam steel guardrails, timber posts and amber reflector bollards
 const railMat=new T.MeshStandardMaterial({color:0xaeb5bc,roughness:.36,metalness:.78,envMapIntensity:1.15})
 const postMat=new T.MeshStandardMaterial({color:0x5b4a3a,roughness:.88})
 const railLength=spacing*2*1.06
 const bolMat=new T.MeshStandardMaterial({color:0xecece6,roughness:.6})
 const refAmber=new T.MeshBasicMaterial({color:0xff9a38})
 // Speed limit signs stand where the car's speed limit information changes.
 const post=new T.CylinderGeometry(.035,.035,2.3,8),poleMat=new T.MeshStandardMaterial({color:0x8d959c,metalness:.7,roughness:.4}),disc=new T.CircleGeometry(.42,40),plates={}
 const plate=limit=>plates[limit]??=new T.MeshStandardMaterial({roughness:.5,map:canvasMap(256,256,c=>{
  c.fillStyle='#d3202a';c.fillRect(0,0,256,256);c.fillStyle='#fff';c.beginPath();c.arc(128,128,96,0,7);c.fill()
  c.fillStyle='#111';c.font='800 '+(limit>99?98:122)+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(limit,128,136)
 })})

 // --- Parking area with marked bays for the Parking Assistant, nose to the wall ---
 const parkingArea=new T.Group()
 {
  const add=(geo,mat,x,y,z,cast=false)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=cast;parkingArea.add(m);return m}
  const apron=new T.PlaneGeometry(14,102),uv=apron.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*7)
  add(apron,roadMat,-14,.008,16).rotation.x=-Math.PI/2
  const line=new T.PlaneGeometry(5.4,.12),paint=new T.MeshStandardMaterial({color:0xe9ebe8,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2})
  for(let i=0;i<=bays.length;i++)add(line,paint,-16.4,.016,bays[0].z+(i-.5)*3.4).rotation.x=-Math.PI/2
  const letter=new T.MeshStandardMaterial({map:canvasMap(128,128,c=>{c.fillStyle='#fff';c.fillRect(0,0,128,128);c.fillStyle='#1e58b8';c.font='800 118px Arial, sans-serif';c.textAlign='center';c.fillText('P',64,106)}),roughness:.6})
  for(const bay of bays)add(new T.PlaneGeometry(.55,.55),letter,-20.36,.62,bay.z).rotation.y=Math.PI/2
  add(new T.BoxGeometry(.8,1.05,59),new T.MeshStandardMaterial({color:0xb8b8b2,roughness:.92}),-20.8,.52,35.5,true)
  // Small rest hut, where the building of the stop has not been loaded
  const own=parkingArea.children.length
 add(new T.BoxGeometry(6.8,3.6,12.5),timberMat,-25.5,1.8,-12,true)
  const roof=add(new T.ConeGeometry(6.4,2.8,4),steelMat,-25.5,5,-12,true);roof.rotation.y=Math.PI/4;roof.scale.z=1.6
  for(const z of [-3.5,0,3.5])add(new T.PlaneGeometry(2.1,1.5),winMat,-22.08,2.2,z-12).rotation.y=Math.PI/2
 parkingArea.userData.hut=parkingArea.children.slice(own).map(o=>(o.name='hut',o))
 }

 // --- Scanned plants and rocks ---
 const wild=nature(bank,windUniforms,renderer);scene.add(wild.scene);let version=0

 // Everything repeated in the landscape: its parts, how far it is drawn, and whether it goes in the saving mode.
 const kind=(parts,shadow,reach,extra=false)=>({parts,shadow,reach,extra})
 const kinds={
  fern:kind(wild.parts.fern,false,110),shrub:kind(wild.parts.shrub,true,150),grass:kind(wild.parts.grass,false,75),tuft:kind(wild.parts.tuft,false,55,true),
  ...Object.fromEntries(['boulder0','boulder1','boulder2','stone0','stone1'].map(k=>[k,kind(wild.parts[k],true,320)])),
  log:kind([[buildFallenLog(),wild.firBark]],true,340),
  post:kind([[new T.BoxGeometry(.16,1.08,.18),postMat]],true,340),rail:kind([[buildWRailSegment(railLength),railMat]],true,340),
  bollard:kind([[new T.BoxGeometry(.1,.82,.06),bolMat]],false,340),reflector:kind([[new T.BoxGeometry(.105,.11,.07),refAmber]],false,340),
  puddle:kind([[puddleGeo,puddleMat]],false,340)
 }

 for(const m of [terrainMat,shoulderMat,vergeMat,lineMat,kerbWhite,kerbRed,timberMat,steelMat,railMat,postMat])snowy(m)
 snowy(roadMat,'road')
 const places=props(kind,{leaf:wild.fern,cliff:loadEmbeddedTexture(bank.stone,{repeat:[7,2],anisotropy:4})}),seaMat=water({deep:0x06303f,shallow:0x3f8f8c,swell:.62,clear:.5,foam:1}),riverMat=water({deep:0x10302a,shallow:0x5b6e52,run:.11,clear:.75,foam:.5}),lakeMat=water({deep:0x0b2a30,shallow:0x4c6650,clear:.6}),fallMat=falling()
 Object.assign(kinds,places.kinds)
const buildings=stands(scene,origin),wash=carWash(scene),boards={}
// What the wind and the weather put there: it gives way to buildings.
const wildThings=new Set(['fern','shrub','grass','tuft','boulder0','boulder1','boulder2','stone0','stone1','log','cactus','palm','palmHigh','wire'])
// Nothing grows in the water, on its banks only what is small, and nothing on the scan of the waterfall.
const soaked=(x,z,name)=>waterAt(x,z,wild.trees.has(name)||name==='shrub'?5:.5,true)!==undefined
kinds.base=kind([[new T.BoxGeometry(1,1,1).translate(0,-.5,0),new T.MeshStandardMaterial({color:0x8b8881,roughness:.95})]],false,300)
// The slim column of a modern speed camera, with two rings of dark glass
{const ring=(r,y,h)=>new T.CylinderGeometry(r,r,h,28).translate(0,y,0)
 kinds.trapBody=kind([[mergeGeos([ring(.24,.75,1.3),ring(.24,1.82,.16),ring(.24,2.58,.12),new T.SphereGeometry(.24,28,8,0,Math.PI*2,0,Math.PI/2).scale(1,.35,1).translate(0,2.64,0)]),snowy(new T.MeshStandardMaterial({color:0x4a5056,roughness:.45,metalness:.55}))]],true,260)
 kinds.trapGlass=kind([[mergeGeos([ring(.232,1.57,.36),ring(.232,2.21,.64)]),new T.MeshStandardMaterial({color:0x08090c,roughness:.06,metalness:.2})]],false,260)
 kinds.trapFoot=kind([[ring(.34,.06,.12),poleMat]],false,120)}
kinds.signPole=kind([[new T.CylinderGeometry(.035,.035,2.6,8).translate(0,1.3,0),poleMat]],false,200)
// Single things out of a collection: palms in place of the drawn one, road signs around their middle.
const collections={
 palms:{palm:[true,420],palmHigh:[true,420]},
 bridge:{bridge:[true,Infinity]},rocks:Object.fromEntries(Array.from({length:6},(_,i)=>['rock'+i,[true,260]])),
 signs:Object.fromEntries(['chevron','slow','winding','work','walkers','parkingSign','stop','lightsAhead'].map(k=>[k,[false,200]]))
}
const loaded=new Set()
 const dirtMat=new T.MeshStandardMaterial({map:gravelTex,vertexColors:true,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2})
 const pavementMat=new T.MeshStandardMaterial({color:0x9a968e,roughness:.95,map:canvasMap(128,128,c=>{c.fillStyle='#ddd';c.fillRect(0,0,128,128);c.strokeStyle='#999';c.lineWidth=3;c.strokeRect(0,0,128,128)})})
 pavementMat.map.wrapS=pavementMat.map.wrapT=T.RepeatWrapping
 snowy(pavementMat);snowy(dirtMat,'road')
 const kerbStone=new T.MeshStandardMaterial({color:0xb9b6ae,roughness:.9})

 // Radius of what the car cannot drive through, at normal size
 const trunks={rock0:.45,rock1:.45,rock2:.45,rock3:.45,rock4:.45,rock5:.45,fir:.5,spruce:.4,pine:.3,birch:.28,alder:.5,palm:.3,cactus:.32,boulder0:.85,boulder1:.85,boulder2:.85,stone0:.85,stone1:.85,log:.6,wire:.2,mesa:1.2}
 let solidsAt
 // One piece of the world. Its contents are placed relative to its own corner.
 function piece(x,z,seed){
  const root=new T.Group(),lists={},taken=[],rng=makeRng(seed),rr=rng.range
  root.userData={x,z,solids:[],sites:[],wants:new Set(),plots:[]}
  return {root,rng,rr,
   put(name,px,py,pz,scale=[1,1,1],turn=[0,0,0],tint){
    dummy.position.set(px-x,py,pz-z);dummy.rotation.set(...turn);dummy.scale.set(...scale);dummy.updateMatrix()
    const list=lists[name]??={matrix:[],color:[]}
    list.matrix.push(...dummy.matrix.elements)
    if(tint)list.color.push(tint.r,tint.g,tint.b)
    const [w,l]=places.buildings[name]||[0,0],r=(trunks[name]||0)*scale[0]
    if(w||r>.18)root.userData.solids.push({x:px,z:pz,r,w:w/2,l:l/2,yaw:turn[1],kind:w?'house':/boulder|stone|mesa|rock/.test(name)?'rock':name==='cactus'?'cactus':name==='wire'?'pole':'tree'})
   },
   // Whether a download has arrived. A piece that had to do without it is built again later.
   has(file){if(loaded.has(file))return true;root.userData.wants.add(file);return false},
   building(name,px,py,pz,turn,boxes){root.userData.sites.push({name,x:px,y:py,z:pz,yaw:turn});root.userData.solids.push(...solids(boxes,px,pz,turn))},
   tree(name,px,py,pz,scale=1){root.userData.sites.push({name,x:px,y:py,z:pz,yaw:px*7%6,scale});root.userData.solids.push({x:px,z:pz,r:.25*scale,w:0,l:0,yaw:0,kind:'tree'})},
   // Trees and boulders keep clear of each other.
   claim(px,pz,r){
    for(const [ox,oz,or] of taken)if((px-ox)**2+(pz-oz)**2<(r+or)**2)return false
    taken.push([px,pz,r]);return true
   },
   add(geo,mat,receive=true){
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=receive;geo.userData.own=true;root.add(mesh);return mesh
   },
   done(){
    // Nothing grows or lies in a building or right in front of it, whichever came first.
    const data=root.userData,wet=waters.some(q=>Math.abs(q.z-z)<300&&Math.abs(q.x-x)<700),taken=(px,pz,name='fir')=>data.plots.some(q=>within(q.front,px,pz,.8))||wet&&soaked(px,pz,name)
    if(data.plots.length||wet){
     for(const [name,list] of Object.entries(lists)){
      if(!wildThings.has(name)&&!wild.trees.has(name))continue
      const keep=[];for(let i=0;i<list.matrix.length/16;i++)if(!taken(list.matrix[16*i+12]+x,list.matrix[16*i+14]+z,name))keep.push(i)
      if(!keep.length)delete lists[name]
      else lists[name]={matrix:keep.flatMap(i=>list.matrix.slice(16*i,16*i+16)),color:list.color.length?keep.flatMap(i=>list.color.slice(3*i,3*i+3)):[]}
     }
     data.solids=data.solids.filter(q=>!q.r||!taken(q.x,q.z));data.sites=data.sites.filter(q=>!q.scale||!taken(q.x,q.z))
    }
    root.userData.trees=lists
    for(const name in lists){
     if(wild.trees.has(name))continue
     const {parts,shadow,reach,extra}=kinds[name],{matrix,color}=lists[name]
     for(const [n,[geo,mat,near]] of parts.entries()){
      const mesh=new T.InstancedMesh(geo,mat,matrix.length/16)
      mesh.instanceMatrix.array.set(matrix)
      if(color.length&&n===parts.length-1)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(color),3)
      mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere()
      mesh.userData={reach:near??reach,extra};root.add(mesh)
     }
    }
    return root
   }}
 }
 // What grows or stands here, by the share each place has at the last surveyed spot
 function pick(rng){
  let r=rng.next()
  for(const name of ['town','desert','coast'])if((r-=spot[name])<0)return name
  return 'forest'
 }
 const plaster=rr=>tmpColor.setHSL(rr(.04,.14),rr(.2,.6),rr(.55,.8))
 function dry(p,x,z){
  const {rng,rr}=p,roll=rng.next(),y=terrainY(x,z)
  if(!p.claim(x,z,1.6))return
  if(roll<.14){const s=rr(.7,1.35);p.put('cactus',x,y-.15,z,[s,s,s],[0,rr(0,6.283),0])}
  else if(roll<.42){const s=rr(.5,2.6);tmpColor.setRGB(1,.95,.9);p.put(roll<.28?'stone0':'stone1',x,y-s*.2,z,[s,s*rr(.6,1),s],[rr(-.12,.12),rr(0,6.283),0],tmpColor)}
  else{const s=rr(.5,1.1);tmpColor.setRGB(1.5,1.15,.75);p.put('shrub',x,y-.08,z,[s,s*.8,s],[0,rr(0,6.283),0],tmpColor)}
 }
 const conifer=p=>tmpColor.setHSL(p.rr(.25,.37),p.rr(.18,.34),p.rr(.66,1.02))
 // One building of a town street, only where its whole plot is nearer to this piece of road than to any other.
 function street(p,a,n,side,face){
  const {rng,rr}=p,name=['terrace','block','shop','citystreet','storefronts','atelier','citystreet','storefronts','cornercafe','house'][rng.next()*10|0],real=town[name],[w,l]=real?real.plot:places.buildings[name],half=w/2
  // Pieces of road are built one by one: stay clear of their ends.
  if(n<half/spacing+1||n>RUN-half/spacing-1)return
  const spotAt=(u,v)=>[a.x+side*u*a.nx+v*a.nz,a.z+side*u*a.nz-v*a.nx],back=13+l
  for(const v of [-half,half]){if(distance(...spotAt(13,v))<12.2||distance(...spotAt(back,v))<back-1.5||inPit(...spotAt(13,v),6))return}
  const c=spotAt(13+l/2,0)
  const plot={x:c[0],z:c[1],w:half+.3,l:l/2,yaw:face},plots=p.root.userData.plots,edges=cornersOf(plot)
  if(plots.some(q=>overlap(q,plot)))return
  // In a bend the backs reach further along the road than the fronts: they stay on this piece's own ground.
  if(p.ends.some(([e,way])=>edges.some(([x,z])=>way*((x-e.x)*-e.nz+(z-e.z)*e.nx)<1.5)))return
  // The front stands level with the pavement. Where the ground rises or falls too much nothing is built.
  const floor=terrainY(...spotAt(14,0)),ground=edges.map(([x,z])=>terrainY(x,z)-floor),low=Math.min(...ground)
  if(Math.max(...ground)>.3||low< -1.2)return
  plot.front={...plot,...(([x,z])=>({x,z}))(spotAt(10.8+l/2,0)),l:l/2+2.2};plots.push(plot)
  if(low< -.05)p.put('base',c[0],floor+.02,c[1],[w-.6,.3-low,l-.6],[0,face,0])
  // Some have a car on the pavement in front.
  // shortcut: a parked car is as hard as a wall and shows no dents; give it damage like traffic if that matters.
  if(rng.next()<.45){const [X,Z]=spotAt(10.9,rr(-1,1)*(half-3)),yaw=face+Math.PI/2*(rng.next()<.5?1:-1);(p.root.userData.parked??=[]).push({x:X,z:Z,y:a.y+.03,yaw,off:true,look:rng.next()*840|0,type:['compact','sedan','suv','van'][rng.next()*4|0]});p.root.userData.solids.push({x:X,z:Z,r:0,w:.92,l:2.25,yaw,kind:'house'});p.root.userData.parked.at(-1).solid=p.root.userData.solids.at(-1)}
  const color=plaster(rr)
 if(real){
  if(p.has(name))return p.building(name,c[0],floor+.04-real.sink,c[1],face,real.boxes)
  return p.put(real.until,c[0],floor-.25,c[1],[1,1,1],[0,face,0],color)
 }
 p.put(name,c[0],floor-.25,c[1],[1,1,1],[0,face,0],color)
 }
 // The player's house with its driveway, a path to the door and a garden
function home(p,l){
 const {at:[x,y,z],turn,boxes}=stops.home,to=(u,v)=>fromLayby(l,u,v),c=to(x,z)
 slabs??=new T.MeshStandardMaterial({color:0xb9b4aa,roughness:.94,map:canvasMap(512,512,c=>{c.fillStyle='#f2efe9';c.fillRect(0,0,512,512);const any=n=>{const v=Math.sin(n*127.1)*43758.5453;return (v-Math.floor(v))*512|0};for(let i=0;i<9000;i++){c.fillStyle=`rgba(${i%3?70:255},${i%3?66:250},${i%3?60:240},.09)`;c.fillRect(any(i),any(i+.37),2,2)}c.strokeStyle='#8d887e';c.lineWidth=6;c.strokeRect(2,2,508,508)})})
 slabs.map.wrapS=slabs.map.wrapT=T.RepeatWrapping
 const paved=(u0,u1,v0,v1)=>{const w=u1-u0,h=v1-v0,g=new T.PlaneGeometry(w,h).rotateX(-Math.PI/2).rotateY(l.yaw),uv=g.getAttribute('uv'),m=to((u0+u1)/2,(v0+v1)/2);for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/1.6,uv.getY(i)*h/1.6)
  const flat=p.add(g,slabs);flat.position.set(m.x-p.root.userData.x,l.y+.012,m.z-p.root.userData.z)}
 paved(-20.6,-7.4,-21.3,-14.9);paved(-19.4,-17.6,-14.9,-6.4)
 if(p.has('house'))p.building('house',c.x,l.y+y,c.z,l.yaw+turn,boxes)
 for(const [u,v] of [[-10,-23.4],[-17,1.5]]){const q=to(u,v);p.put('lamp',q.x,l.y+ground,q.z,[1,1,1],[0,l.yaw,0]);p.put('pool',q.x,l.y+.05,q.z)}
 if(p.has('trees'))for(const [u,v,name] of [[-15,4,'maple'],[-23,11,'oak'],[-14,-32,'elm'],[-27,-33,'oak'],[-12.5,17,'maple'],[-24,27,'elm']]){const q=to(u,v);p.tree(name,q.x,terrainY(q.x,q.z)-.1,q.z)}
}
let slabs
 // What stands at a rest area: the building, its yard, lamps, trees and the sign before it.
function stop(p,l,copy){
 if(l.stop==='home'){p.root.remove(copy);return home(p,l)}
 const {title,at:[x,y,z],turn,boxes,yard}=stops[l.stop],to=(u,v)=>fromLayby(l,u,v),c=to(x,z)
 // The road may come back here behind the next bend: then only the parking lane stays.
 const clear=boxes.every(([u,v,w,h])=>[-1,1].every(i=>[-1,1].every(j=>{const q=solids([[u+i*w,v+j*h,0,0]],x,z,turn)[0],r=to(q.x,q.z);return distance(r.x,r.z)>10})))
 const real=clear&&(l.stop==='parking'||p.has(l.stop))
 for(const o of copy.children)if(o.name==='hut')o.visible=!real&&clear
 if(!clear)return
 if(!real){const hut=to(-25.5,-12);p.root.userData.solids.push({x:hut.x,z:hut.z,r:0,w:3.4,l:6.25,yaw:l.yaw,kind:'house'});return}
 if(l.stop==='parking'){
  const deck=garageDeck();deck.position.set(c.x-p.root.userData.x,l.y,c.z-p.root.userData.z);deck.rotation.y=l.yaw+turn;p.root.add(deck)
  p.root.userData.solids.push(...solids(boxes,c.x,c.z,l.yaw+turn));p.root.userData.sites.push({name:'parking',x:c.x,y:l.y,z:c.z,yaw:l.yaw+turn})
 }else p.building(l.stop,c.x,l.y+y,c.z,l.yaw+turn,boxes)
 if(l.stop==='carwash'){const {x,z,w,l:half}=tunnel,q=to(x,z);p.root.userData.solids.push(...solids([[-w-.12,0,.1,half],[w+.12,0,.1,half]],q.x,q.z,l.yaw))}
 if(yard>22&&l.stop!=='racetrac'){
  const w=yard-19,g=new T.PlaneGeometry(w,43).rotateX(-Math.PI/2).rotateY(l.yaw),uv=g.getAttribute('uv'),m=to(-21-w/2+2,-13.5);for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/14,uv.getY(i)*3)
  const flat=p.add(g,roadMat);flat.position.set(m.x-p.root.userData.x,l.y+.004,m.z-p.root.userData.z)
 }
 for(const v of [-37,8,30,55]){const q=to(-21.6,v);p.put('lamp',q.x,l.y+ground,q.z,[1,1,1],[0,l.yaw+Math.PI/2,0]);const r=to(-18,v);p.put('pool',r.x,l.y+.05,r.z)}
 if(p.has('trees'))for(const [u,v,name] of [[-24,12,'maple'],[-25,27,'oak'],[-24,43,'elm'],[-26,57,'oak'],[-26,-44,'maple']]){if(l.stop==='villa'&&v<34)continue;const q=to(u,v);p.tree(name,q.x,terrainY(q.x,q.z)-.1,q.z)}
 // The café's outside has no name of its own: one towards the road, one towards who arrives.
 if(l.stop==='misti')for(const [u,v,face] of [[7.98,0,Math.PI/2],[3,-6.05,Math.PI]]){
  const q=to(x+u,z+v),name=new T.Mesh(cafeShape,boards.cafe??=new T.MeshStandardMaterial({roughness:.6,emissive:0xffffff,emissiveIntensity:.3,map:canvasMap(1024,192,c=>{c.fillStyle='#3b2a20';c.fillRect(0,0,1024,192);c.fillStyle='#f6e3c0';c.font='italic 700 128px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Caffè Misti',512,100)})}))
  boards.cafe.emissiveMap=boards.cafe.map;name.position.set(q.x-p.root.userData.x,l.y+3.75,q.z-p.root.userData.z);name.rotation.y=l.yaw+face;p.root.add(name)
 }
 // Its name stands beside the road before it.
 const q=to(-9.9,-66),face=new T.Mesh(boardShape,boards[title]??=new T.MeshStandardMaterial({roughness:.5,map:canvasMap(512,200,c=>{c.fillStyle='#fff';c.fillRect(0,0,512,200);c.fillStyle='#1753a0';c.fillRect(8,8,496,184);c.fillStyle='#fff';c.fillRect(24,30,140,140);c.fillStyle='#1753a0';c.textAlign='center';c.textBaseline='middle';c.font='800 124px Arial, sans-serif';c.fillText('P',94,106);c.fillStyle='#fff';c.textAlign='left';c.font='700 '+Math.min(66,560/title.length)+'px Arial, sans-serif';c.fillText(title,184,104)})}))
 face.position.set(q.x-p.root.userData.x,l.y+2.7,q.z-p.root.userData.z);face.rotation.y=l.yaw+Math.PI;p.root.add(face)
 for(const u of [-8.9,-10.9]){const r=to(u,-65.92);p.put('signPole',r.x,l.y-.1,r.z,[1.4,1.2,1.4])}
}
const cafeShape=new T.PlaneGeometry(6.4,1.2)
const boardShape=new T.PlaneGeometry(3.4,1.33)
// The outside of the parking garage: three open decks. The scan is only its inside.
let deckParts
function garageDeck(){
 if(!deckParts){
  const slab=[],dark=[],box=(l,a,b,c,x,y,z)=>l.push(new T.BoxGeometry(a,b,c).translate(x,y,z).toNonIndexed())
  for(const y of [3.2,6.2,9.2])box(slab,28,.35,18,0,y,0)
  for(const y of [3.9,6.9,9.9])for(const s of [-1,1]){box(slab,28,.95,.2,0,y,s*8.9);box(slab,.2,.95,18,s*13.9,y,0)}
  for(let i=0;i<=4;i++)for(const s of [-1,1])box(slab,.5,9.2,.5,-13.6+i*6.8,4.6,s*8.7)
  for(const [x,z,w,d] of [[0,-8.6,28,.2],[-13.8,0,.2,17],[13.8,0,.2,17]])box(slab,w,3.2,d,x,1.6,z)
  box(slab,5,12.4,5,-11,6.2,-6)
  for(const y of [1.6,4.7,7.7])box(dark,26.6,2.9,.1,0,y,-1)
  const sign=new T.MeshStandardMaterial({emissive:0xffffff,emissiveIntensity:.25,map:canvasMap(256,256,c=>{c.fillStyle='#1753a0';c.fillRect(0,0,256,256);c.fillStyle='#fff';c.font='800 220px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('P',128,140)})});sign.emissiveMap=sign.map
  deckParts=[[mergeGeos(slab),snowy(new T.MeshStandardMaterial({color:0xa9a8a2,roughness:.93,map:pavementMat.map}))],[mergeGeos(dark),new T.MeshStandardMaterial({color:0x1b1d1f,roughness:1})],[new T.PlaneGeometry(2.6,2.6).translate(-11,10.4,-3.45),sign]]
 }
 const g=new T.Group();for(const [geo,mat] of deckParts){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;g.add(m)}
 return g
}
// A road sign on a pole beside the lane, facing the driver.
function sign(p,name,a,side,turned=false){
 const x=a.x+side*9.3*a.nx,z=a.z+side*9.3*a.nz
 if(!p.has('signs')||inPit(x,z,2))return
 const yaw=Math.atan2(-a.nz,a.nx)+Math.PI
 p.put('signPole',x,a.y-.1,z);p.put(name,x+Math.sin(yaw)*.05,a.y+2.1,z+Math.cos(yaw)*.05,[1,1,1],[0,yaw,turned?Math.PI:0])
}
// Scanned rocks along the water, and some that stand in it
function stones(p,x0,z0,q){
 if(!p.has('rocks'))return
 const {rng,rr}=p,lake=q.kind==='lake'
 for(let i=0;i<(lake?26:44);i++){
  const x=x0+rr(0,TILE),u=rr(-3,4.5),a=rr(0,6.283),far=lake?q.r-shore(q,q.x+Math.sin(a)*q.r,q.z+Math.cos(a)*q.r)+u:0
  const px=lake?q.x+Math.sin(a)*far:x,pz=lake?q.z+Math.cos(a)*far:line(q,x)+(rng.next()<.5?-1:1)*(HALF+u)
  if(px<x0||px>=x0+TILE||pz<z0||pz>=z0+TILE||distance(px,pz)<9.5)continue
  const s=rr(.35,1)**2*2.4+.25;tmpColor.setRGB(1,.86,.7).multiplyScalar(rr(.7,1));p.put('rock'+(rng.next()*6|0),px,terrainY(px,pz)-s*.12,pz,[s,s*rr(.7,1.1),s],[rr(-.25,.25),rr(0,6.283),rr(-.25,.25)],tmpColor)
 }
}
const veilShape=new T.PlaneGeometry(2.6,13.4,1,8);{const v=veilShape.getAttribute('position');for(let i=0;i<v.count;i++){const t=.5-v.getY(i)/13.4;v.setZ(i,2.6*Math.sqrt(t))}}
const pebble=new T.Color(.62,.63,.6),veilAt=[2.4,-1.4],mist=cloud(scene,70);let spray=0
function veil(p,q,x0,z0){
 const c=Math.cos(q.yaw),n=Math.sin(q.yaw)
 for(const [u,v,w] of [[veilAt[0],veilAt[1],1],[veilAt[0]+.3,veilAt[1]+.35,.6]]){const m=new T.Mesh(veilShape,fallMat);m.position.set(q.x+u*c+v*n-x0,q.level+7.6,q.z-u*n+v*c-z0);m.rotation.y=q.yaw;m.scale.x=w;p.root.add(m)}
}
// Square of ground with its deep forest. Yields often, so building never holds up a frame.
 function* land(X,Z){
  const x0=X*TILE,z0=Z*TILE,p=piece(x0,z0,X*73856093^Z*19349663^2026),{rng,rr}=p,step=TILE/CELLS,n=CELLS+3
  const h=new Float32Array(n*n),near=new Float32Array(n*n),above=new Float32Array(n*n),sand=new Float32Array(n*n),wash=new Float32Array(n*n),shoreSand=new Float32Array(n*n),town=new Float32Array(n*n)
  for(let j=0;j<n;j++){
   for(let i=0;i<n;i++){
    const x=x0+(i-1)*step,z=z0+(j-1)*step,k=i+j*n
    h[k]=terrainY(x,z);near[k]=spot.d;above[k]=h[k]-spot.field;town[k]=spot.town
    // Desert, and the beach where the ground comes down to the water
    wash[k]=gravel(x,z);shoreSand[k]=spot.sea===undefined?0:spot.out*(1-smooth(2,5,h[k]-spot.sea));sand[k]=Math.max(spot.desert,spot.sea===undefined?0:spot.out*(1-smooth(2,5,h[k]-spot.sea)))
   }
   yield
  }
  const m=CELLS+1,pos=new Float32Array(m*m*3),normal=new Float32Array(m*m*3),color=new Float32Array(m*m*3),uv=new Float32Array(m*m*2),mix=new Float32Array(m*m*4),index=[]
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
   const k=i+1+(j+1)*n,q=i+j*m,dx=h[k-1]-h[k+1],dz=h[k-n]-h[k+n],l=Math.hypot(dx,2*step,dz),x=i*step,z=j*step
   pos.set([x,h[k],z],q*3);normal.set([dx/l,2*step/l,dz/l],q*3);uv.set([x/20,-z/20],q*2)
   groundColor(x0+x,above[k],z0+z,2*step/l,near[k],tmpColor,sand[k],town[k]);if(wash[k])tmpColor.lerp(pebble,wash[k]);color.set([tmpColor.r,tmpColor.g,tmpColor.b],q*3)
   const shares=lie(x0+x,above[k],z0+z,2*step/l,near[k],sand[k],town[k]);shares[2]=Math.max(shares[2],wash[k]);if(shoreSand[k])shares[1]*=-1;mix.set(shares,q*4)
   if(i<CELLS&&j<CELLS)index.push(q,q+m,q+1,q+1,q+m,q+m+1)
  }
  const geo=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['normal',normal,3],['color',color,3],['uv',uv,2],['lie',mix,4]])geo.setAttribute(name,new T.BufferAttribute(data,size))
  geo.setIndex(index);p.add(geo,terrainMat)
  yield
  for(const q of waters){
   if(q.kind==='river'){if(Math.abs(q.z-z0-TILE/2)<TILE*1.7&&Math.abs(q.x-x0)<640){const g=riverSheet(q,x0,z0,TILE,CELLS);if(g)p.add(g,riverMat);yield;stones(p,x0,z0,q)}}
   else if(Math.floor(q.x/TILE)===X&&Math.floor(q.z/TILE)===Z){if(q.kind==='lake')p.add(lakeSheet(q,x0,z0),lakeMat);else if(p.has('fall')){p.building('fall',q.x,q.level,q.z,q.yaw,[[0,-9,19,5]]);veil(p,q,x0,z0)}}
   if(q.kind==='lake'&&Math.hypot(q.x-x0-TILE/2,q.z-z0-TILE/2)<q.r*1.3+75)stones(p,x0,z0,q)
  }
  // Mid-forest groves with sunlit clearings
  for(let i=0;i<104;i++){
   if(i%8===7)yield
   const x=x0+rr(0,TILE),z=z0+rr(0,TILE),d=distance(x,z)
   // A hill road keeps its views: thinner woods on the slopes.
   if(d<26||d>170||rng.next()<spot.hill*.6||inPit(x,z,10))continue
   const place=pick(rng)
   if(place==='town'){
    // Houses behind the street, away from the edge of the piece so that neighbours never touch
    if(i%3||d<46||d>125||Math.min(x-x0,z-z0,x0+TILE-x,z0+TILE-z)<9||!p.claim(x,z,11))continue
    if(i%2&&p.has('trees')){p.tree(rng.next()<.5?'maple':'oak',x,terrainY(x,z)-.12,z,rr(.85,1.2));continue}
    p.put(rng.next()<.7?'house':'shop',x,terrainY(x,z)-.5,z,[1,1,1],[0,spot.yaw+(rng.next()*4|0)*Math.PI/2,0],plaster(rr));continue
   }
   if(place==='desert'){dry(p,x,z);continue}
   if(place==='coast'){
    if(spot.out>.12||rng.next()<.5||!p.claim(x,z,4))continue
    const s=rr(.8,1.3);p.put(rng.next()<.45?'palm':'alder',x,terrainY(x,z)-.22,z,[s,s,s],[0,rr(0,6.283),0]);continue
   }
   if(fbm(x*.015+2.1,z*.015-1.3,3)<.36&&rng.next()>.22)continue
   if(!p.claim(x,z,rr(3.4,5.2)))continue
   const y=terrainY(x,z),roll=rng.next(),s=rr(.88,1.4)
   p.put(roll<.44?'fir':roll<.74?'spruce':roll<.86?'pine':roll<.93?'birch':'alder',x,y-.22,z,[s,s*rr(.9,1.16),s],[rr(-.03,.03),rr(0,6.283),rr(-.03,.03)],conifer(p))
   if(d<55&&rng.next()<.04){const s=rr(.75,1.25);p.put('log',x+rr(-3,3),y-.08,z+rr(-3,3),[s,s,s],[0,rr(0,6.283),0])}
   if(d<40&&rng.next()<.24){const s=rr(.85,1.45);p.put('fern',x+rr(-2,2),y-.04,z+rr(-2,2),[s,s,s],[0,rr(0,6.283),0])}
  }
  // Foothill conifers further out
  for(let i=0;i<18;i++){
   if(i%8===7)yield
   const x=x0+rr(0,TILE),z=z0+rr(0,TILE),d=distance(x,z)
   if(d<150||rng.next()<spot.desert+spot.town+spot.coast)continue
   const y=terrainY(x,z),s=rr(1.1,1.7)
   if(y-spot.field<4)continue
   tmpColor.setHSL(rr(.29,.39),rr(.16,.28),rr(.62,.92))
   p.put('fir',x,y-.22,z,[s,s*rr(.9,1.16),s],[0,rr(0,6.283),0],tmpColor)
  }
  // Table mountains stand far out in the desert.
  {
   const x=x0+TILE/2,z=z0+TILE/2,d=distance(x,z)
   if(d>190&&spot.desert>.6&&rng.next()<.13){const r=rr(35,70);p.put('mesa',x,terrainY(x,z)-9,z,[r,rr(38,85),r*rr(.7,1.2)],[0,rr(0,6.283),0])}
  }
  return p.done()
 }
 // Stretch of road with everything along its edges.
 // `side` is a road of a crossing that is not the route, counted as if it were.
 function* road(c,cross,side){
  const from=first+c*RUN,at=side?i=>i<cross.i?route(i):side.points[Math.min(side.points.length-1,i-cross.i)]:route
  const start=at(from),p=piece(start.x,start.z,c*83492791^start.strand*7919^977),{rng,rr}=p,meters=from*spacing
  at(from+RUN+2)
  const length=side?.points.length===STUB?STUB-3:RUN,till=from+length
  p.ends=[[at(from),1],[at(till),-1]]
  // Along the rounded corners of a crossing the straight edges stop: from 14 m (105° corner) or 28 m (75° corner) of its centre.
  const near=crossings.find(q=>q.i>=from-20&&q.i<=till+20),turn=near&&(q=>-q.nz)(at(near.i+1))
  const wide=(i,way)=>{if(!near)return false;const k=i-near.i;return k<0?k>=-7:k<(Math.abs(turn)>.5&&way*turn>0?7:13)}
  const mouth=i=>near&&i>=near.i-6&&i<near.i+6
  const strips=new Map()
  function ribbon(inner,outer,y,mat,scale=1/14,skip=()=>false){
   if(!strips.has(mat))strips.set(mat,{pos:[],uv:[],idx:[],color:[]})
   const {pos,uv,idx,color}=strips.get(mat),shift=Math.floor(meters*scale)
   const u0=(inner+7.2)/14.4*scale*14,u1=(outer+7.2)/14.4*scale*14
   for(let i=from;i<till;i++){
    if(skip(i)||Math.abs(inner+outer)>6&&wide(i,Math.sign(inner+outer)))continue
    const a=at(i),b=at(i+1),v0=i*spacing*scale-shift,v1=v0+spacing*scale,k=pos.length/3
    for(const [q,w] of [[a,inner],[a,outer],[b,outer],[b,inner]]){pos.push(q.x+w*q.nx-start.x,q.y+y,q.z+w*q.nz-start.z);if(mat===vergeMat){const e=Math.abs(w),n=noise2((q.x+w*q.nx)*.7,(q.z+w*q.nz)*.7);color.push(1,1,1,e<8?1:e<9?.55+.45*n:e<10?n*.75:0)}}
    uv.push(u0,v0,u1,v0,u1,v1,u0,v1);idx.push(k,k+2,k+1,k,k+3,k+2)
   }
  }
  ribbon(-7.2,7.2,.01,roadMat)
  const town=i=>at(i).town>.5
  for(const s of [-1,1])for(const [a,b] of [[7.2,8.5],[8.5,9.6],[9.6,11.2]])ribbon(s>0?a:-b,s>0?b:-a,.002,vergeMat,.36,town)
  for(const [a,b] of [[-12.6,-7.45],[7.45,12.6]])ribbon(a,b,.035,pavementMat,.4,i=>!town(i))
  for(const a of [-7.45,7.2])ribbon(a,a+.25,.05,kerbStone,1,i=>!town(i))
  ribbon(-.085,.085,.018,lineMat,1/14,i=>mouth(i)||(i-first)%12>4&&!solid(i,at))
  ribbon(-6.88,-6.72,.018,lineMat);ribbon(6.72,6.88,.018,lineMat)
  // A river below: pavement up to the rails, and the bridge itself in pieces of 20 m
  for(const s of [-1,1])ribbon(s>0?7.2:-8.95,s>0?8.95:-7.2,.03,pavementMat,.4,i=>!at(i).bridge)
  for(const q of side?[]:waters)if(q.kind==='river'&&q.i>=from&&q.i<till&&p.has('bridge')){const yaw=Math.atan2(-at(q.i).nz,at(q.i).nx);for(const k of [-1,0,1]){const a=at(q.i+Math.round(k*20/spacing)),e=k*20-Math.round(k*20/spacing)*spacing;p.put('bridge',a.x+Math.sin(yaw)*e,a.y-16.44*.45,a.z+Math.cos(yaw)*e,[1.12,.45,1.002],[-Math.atan(a.grade),yaw,0])}}
  // Red and white rumble strips on tight bends
  for(const [mat,odd] of [[kerbWhite,0],[kerbRed,1]])for(const side of [-7.55,7.05])
   ribbon(side,side+.5,.014,mat,1/14,i=>town(i)||at(i).k<.013||(i-first)%4>>1!==odd)
  for(const [mat,{pos,uv,idx,color}] of strips){
   if(!idx.length)continue
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   if(color.length)geo.setAttribute('color',new T.Float32BufferAttribute(color,4))
   geo.setIndex(idx);geo.computeVertexNormals();p.add(geo,mat)
  }
  // Dirt or sand lies over the asphalt, thin at both ends and at the edges, with two worn tracks in each direction.
  {
   const across=[-10,-7.6,-4,-3.4,-1.9,-1.3,1.3,1.9,3.4,4,7.6,10],pos=[],uv=[],color=[],idx=[]
   for(let i=from;i<=till;i++){
    const a=at(i),b=at(i+1),bare=i<till&&(a.dirt||b.dirt),row=pos.length/3
    if(!a.dirt&&!(i>from&&at(i-1).dirt)&&!bare)continue
    for(const [k,w] of across.entries()){
     const X=a.x+w*a.nx,Z=a.z+w*a.nz,n=noise2(X*.9,Z*.9),rut=k%4===3||k===2||k===5||k===6||k===9||k===10?1:.7,l=rut*(.85+n*.3)
     pos.push(X-start.x,a.y+.027,Z-start.z);uv.push(X/9%64,Z/9%64)
     const d=a.desert;color.push((.62+d*.5)*l,(.45+d*.45)*l,(.31+d*.36)*l,Math.abs(w)>9?0:Math.min(1,Math.max(0,a.dirt*2.2-(1-a.dirt)*n*1.6)))
    }
    if(bare)for(let k=0;k<across.length-1;k++){const q=row+k,r=q+across.length;idx.push(q,r+1,q+1,q,r,r+1)}
   }
   if(idx.length){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(color,4))
    geo.setIndex(idx);geo.computeVertexNormals();p.add(geo,dirtMat)
   }
  }
  // The sea reaches from the shore to the horizon. The road always advances in z, so these strips never overlap.
  {
   let rows=[];const flush=function*(){if(rows.length>1)p.add(yield* seaSheet(rows,start),seaMat,false);rows=[]}
   for(let i=from;i<=till;i+=2){const a=at(i);if(a.sea===undefined||a.coast<.2)yield* flush();else rows.push(a)}
   yield* flush()
  }
  yield
  for(let i=from;i<till;i++){
   const a=at(i),b=at(i+2),yaw=Math.atan2(b.x-a.x,b.z-a.z),n=i-from,g=a.y+ground,tilt=-Math.atan((b.y-a.y)/spacing/2)
   if(limit(i,at)!==limit(i-1,at)&&!wide(i,-1)){
    const side=inPit(a.x-9.4*a.nx,a.z-9.4*a.nz,3)?1:-1,x=a.x+side*9.4*a.nx-start.x,z=a.z+side*9.4*a.nz-start.z
    const pole=new T.Mesh(post,poleMat),face=new T.Mesh(disc,plate(limit(i,at)))
    pole.position.set(x,a.y+1.15,z);face.position.set(x+a.nz*.05,a.y+2.3,z-a.nx*.05);face.rotation.y=Math.atan2(a.nz,-a.nx);p.root.add(pole,face)
   }
   // A speed camera: a dark column with bands of black glass
   if(!side&&trap(i)&&!inPit(a.x-9.3*a.nx,a.z-9.3*a.nz,3)){const x=a.x-9.3*a.nx,z=a.z-9.3*a.nz;p.put('trapBody',x,a.y,z);p.put('trapGlass',x,a.y,z);p.put('trapFoot',x,a.y,z)}
   const pond=!mouth(i)&&!a.dirt&&puddle(i);if(pond){const [off,w,l]=pond;p.put('puddle',a.x+off*a.nx,a.y+.018,a.z+off*a.nz,[w,1,l],[tilt,yaw,0])}
   if(a.bridge){if(!p.has('bridge')&&n%2===0)for(const s of [-1,1])p.put('post',a.x+s*8.3*a.nx,g+.52,a.z+s*8.3*a.nz,[1,1,1],[0,yaw,0]);continue}
   {
    // Warnings for what comes next, and chevrons around the outside of tight bends
    const turning=at(i+1),left=a.nx*-turning.nz+a.nz*turning.nx>0
    if(a.k>.021&&n%7===3&&!wide(i,left?-1:1))sign(p,'chevron',a,left?-1:1,left)
    else if(n%4===1&&!mouth(i)&&a.k<.008){
     const [d,e]=[at(i+36),at(i+40)],crossed=f=>!f(d)&&f(e)
     if(crossed(q=>q.dirt>.3))sign(p,'work',a,-1);else if(crossed(q=>q.town>.5))sign(p,'walkers',a,-1);else if(crossed(q=>q.hill>.3))sign(p,'winding',a,-1);else if(crossed(q=>q.k>.03))sign(p,'slow',a,-1)
    }
   }
   for(const side of [-1,1]){
    const open=a.hill&&n%2===0&&survey(a.x+side*45*a.nx,a.z+side*45*a.nz).field<a.y-5
    if(n%5===2&&!wide(i,side)){
     const x=a.x+side*7.75*a.nx,z=a.z+side*7.75*a.nz
     if(a.town<=.5&&a.dirt<.5&&!inPit(x,z,-1.2))for(const [name,y] of [['bollard',.4],['reflector',.66]])p.put(name,x,g+y,z,[1,1,1],[0,yaw,0])
    }
    if(n%2)continue
    const x=a.x+side*8.3*a.nx,z=a.z+side*8.3*a.nz,X=b.x+side*8.3*b.nx,Z=b.z+side*8.3*b.nz
    if(wide(i,side)&&wide(i+1,side));
    else if(a.town>.5)p.put('fence',(x+X)/2,(a.y+b.y)/2+ground,(z+Z)/2,[1,1,Math.hypot(X-x,Z-z)/4.4],[tilt,yaw,0])
    else if(railed(a,side)&&!inPit(x,z,-1.2)){
     p.put('post',x,g+.52,z,[1,1,1],[0,yaw,0])
     if(!inPit(X,Z,-1.2))p.put('rail',(x+X)/2,(a.y+b.y)/2+ground+.68,(z+Z)/2,[side>0?-1:1,1,Math.hypot(X-x,Z-z)*1.06/railLength],[tilt,yaw,0])
    }
    // Grass, ferns, shrubs, boulders and trees framing the road
    const beside=(lo,hi,j)=>{const d=side*rr(lo,hi),e=rr(-j,j);return [a.x+d*a.nx+e*a.nz,a.z+d*a.nz-e*a.nx]}
    const clear=([x,z],d,pad)=>distance(x,z)>d&&!inPit(x,z,pad)
    const face=Math.atan2(-side*a.nx,-side*a.nz)
    if(a.town>.5&&n%12===(side>0?2:8)&&!wide(i,side)){
     p.put('lamp',a.x+side*8.7*a.nx,g,a.z+side*8.7*a.nz,[1,1,1],[0,face,0]);p.put('pool',a.x+side*5.6*a.nx,a.y+.05,a.z+side*5.6*a.nz,[1,1,1],[tilt,yaw,0])
    }
    if(a.desert>.5&&side>0&&n%20===10&&distance(a.x+15*a.nx,a.z+15*a.nz)>14&&!inPit(a.x+15*a.nx,a.z+15*a.nz,3)){const x=a.x+15*a.nx,z=a.z+15*a.nz;p.put('wire',x,terrainY(x,z)-.2,z,[1,1,1],[0,yaw,0])}
    survey(a.x,a.z)
    const place=pick(rng)
    if(place==='town'){street(p,a,n,side,face);continue}
    if(place==='desert'){if(rng.next()<.5){const q=beside(8.6,18,2),s=rr(.6,1.1);tmpColor.setRGB(2.2,1.7,.9);if(clear(q,8.3,1))p.put('tuft',q[0],terrainY(...q)-.03,q[1],[s,s,s],[0,rr(0,6.283),0],tmpColor)}if(rng.next()<.4){const q=beside(11.5,30,2);if(clear(q,11,4))dry(p,...q)}continue}
    if(place==='coast'){
     for(let r=0;r<4;r++){const q=beside(8.4,17,2),s=rr(.7,1.4);tmpColor.setHSL(rr(.14,.2),.35,rr(.8,1.1));if(clear(q,8.2,2.5))p.put('grass',q[0],terrainY(...q)-.06,q[1],[s,s,s],[0,rr(0,6.283),0],tmpColor)}
     if(n%6===0&&rng.next()<.75){const q=beside(11.8,14.5,1),s=rr(.85,1.25);if(clear(q,11,4)&&p.claim(...q,1.5))p.put(p.has('palms')&&rng.next()<.45?'palmHigh':'palm',q[0],terrainY(...q)-.15,q[1],[s,s,s],[0,rr(0,6.283),0])}
     if(rng.next()<.2){const q=beside(12,40,2),k=rng.next()*3|0,s=rr(.5,1.8);if(clear(q,11,3)&&p.claim(...q,1.5))p.put('boulder'+k,q[0],terrainY(...q)-s*.18,q[1],[s,s*.8,s],[0,rr(0,6.283),0])}
     if(rng.next()<.3){const q=beside(11,20,2),s=rr(.7,1.3);tmpColor.setHSL(rr(.2,.3),.35,.85);if(clear(q,10,3))p.put('shrub',q[0],terrainY(...q)-.08,q[1],[s,s,s],[0,rr(0,6.283),0],tmpColor)}
     continue
    }
    for(let r=0;r<9;r++){
     // Thick along the edge of the road, thinner and longer towards the trees
     const far=rng.next()**1.6,q=beside(8.1+far*13,8.1+far*13,1.7),s=rr(.7,1.25)*(.75+far*.6);tmpColor.setHSL(rr(.17,.27),rr(.15,.4),rr(.7,1)).multiplyScalar(1.7)
     if(clear(q,8,1))p.put(r%3?'grass':'tuft',q[0],terrainY(...q)-.03,q[1],[s,s*rr(.7,1.3),s],[0,rr(0,6.283),0],tmpColor)
    }
    if(rng.next()<.72){const q=beside(10,16.5,2),s=rr(.75,1.35);if(clear(q,9.5,2.5))p.put('fern',q[0],terrainY(...q)-.04,q[1],[s,s*rr(.85,1.15),s],[0,rr(0,6.283),0])}
    if(rng.next()<.42){
     const q=beside(10.5,19,2),s=rr(.8,1.6);tmpColor.setHSL(rr(.22,.31),rr(.25,.42),rr(.72,1.02))
     if(clear(q,9.8,3))p.put('shrub',q[0],terrainY(...q)-.08,q[1],[s,s*rr(.75,1.1),s],[0,rr(0,6.283),0],tmpColor)
    }
    if(n%24===0&&rng.next()<.6&&p.has('trees')){const q=beside(15,24,2),s=rr(.85,1.2);if(clear(q,14,6)&&p.claim(...q,4))p.tree(['oak','maple','elm'][rng.next()*3|0],q[0],terrainY(...q)-.12,q[1],s)}
    if(rng.next()<.14){
     const q=beside(10.6,21,1.8),k=rng.next()*3|0,s=k===2?rr(1.3,2.5):k===1?rr(.85,1.55):rr(.5,1.05)
     if(clear(q,10.2,3)&&p.claim(...q,1.5))p.put('boulder'+k,q[0],terrainY(...q)-s*.18,q[1],[s*rr(.85,1.25),s*rr(.65,1.05),s*rr(.85,1.25)],[rr(-.12,.12),rr(0,6.283),rr(-.12,.12)])
    }
    for(let r=0;r<(n%4===0?2:1);r++){
     const d=rr(11.4,16.5)+r*rr(5.5,11.5),q=beside(d,d,2.2)
     // Keep the signpost before a crossing in sight.
     if(open&&rng.next()<.88||near&&side<0&&i>near.i-60&&i<near.i-22||!clear(q,10.8,5.5)||!p.claim(...q,rr(2.1,3.3)))continue
     const roll=rng.next(),[name,lo,hi]=roll<.2?['spruce',.82,1.25]:roll<.38?['fir',.78,1.18]:roll<.54?['birch',.82,1.18]:roll<.66?['birch',.55,.8]:roll<.78?['alder',.82,1.15]:['pine',.82,1.25]
     if(name==='alder'&&d<14)continue
     const s=rr(lo,hi);tmpColor.setHSL(name.startsWith('birch')?rr(.16,.26):rr(.26,.37),rr(.2,.38),rr(.76,1.08))
     p.put(name,q[0],terrainY(...q)-.22,q[1],[s,s*rr(.9,1.16),s],[rr(-.04,.04),rr(0,6.283),rr(-.04,.04)],tmpColor)
    }
   }
   if(n%6===5)yield
  }
  // The road is closed behind the start.
  if(!c){const a=at(from+2);for(const x of [-6.6,-2.2,2.2,6.6]){p.put('rail',a.x+x,ground+.68,a.z,[1,1,1],[0,-Math.PI/2,0]);p.put('post',a.x+x,ground+.52,a.z)}}
  // So is a road that was not taken.
  if(length<RUN){const a=at(till),yaw=Math.atan2(-a.nz,a.nx);for(const w of [-6.6,-2.2,2.2,6.6]){const x=a.x+w*a.nx,z=a.z+w*a.nz;p.put('rail',x,a.y+ground+.68,z,[1,1,1],[0,yaw-Math.PI/2,0]);p.put('post',x,a.y+ground+.52,z)}}
  if(!side)for(const l of laybys)if(l.i>=from&&l.i<till){
   const copy=parkingArea.clone();copy.position.set(l.x-start.x,l.y,l.z-start.z);copy.rotation.y=l.yaw;p.root.add(copy);stop(p,l,copy)
  }
  return p.done()
 }

 // The middle of a crossing: asphalt, edges and rails round its corners, and the signpost before it.
 function* middle(c){
  const p=piece(c.x,c.z,c.i),{root}=p,town=spotTown(c),sheet=(pos,mat)=>{
   const geo=new T.BufferGeometry(),uv=[]
   for(let i=0;i<pos.length;i+=3){uv.push(pos[i]/14.4+.5,pos[i+2]/14.4);pos[i+1]+=c.y}
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();p.add(geo,mat)
  }
  const asphalt=[],lines=[],verge=[],kerb=[]
  for(const q of corners){
   // Points along the corner at w metres from the road's axis, starting and ending where the straight edges stop
   const a=Math.atan2(q.u[0]*q.reach-q.x,q.u[1]*q.reach-q.z),b=Math.atan2(q.v[0]*q.reach-q.x,q.v[1]*q.reach-q.z),sweep=Math.atan2(Math.sin(b-a),Math.cos(b-a))
   const stop=(q.reach>20?13:7)*spacing,out=(d,w)=>{const s=Math.sign(q.x*d[1]-q.z*d[0]);return [d[0]*stop+s*w*d[1],d[1]*stop-s*w*d[0]]}
   const edge=w=>[out(q.u,w),...Array.from({length:13},(_,i)=>{const t=a+sweep*i/12,r=ROUND-w;return [q.x+Math.sin(t)*r,q.z+Math.cos(t)*r]}),out(q.v,w)]
   const strip=(w0,w1,y,into)=>{const m=edge(w0),n=edge(w1);for(let i=0;i<m.length-1;i++)for(const [x,z] of [m[i],m[i+1],n[i+1],m[i],n[i+1],n[i]])into.push(x,y,z)}
   const rim=edge(7.2)
   for(let i=0;i<rim.length-1;i++)asphalt.push(0,.013,0,rim[i][0],.013,rim[i][1],rim[i+1][0],.013,rim[i+1][1])
   strip(6.72,6.88,.022,lines)
   if(town){strip(7.45,12.6,.035,verge);strip(7.2,7.45,.05,kerb)}else strip(7.2,9,.004,verge)
   // Only a town has fences round its corners.
   const rail=edge(8.3)
   if(town)for(let i=0;i<rail.length-1;i++){
    const [x,z]=rail[i],[X,Z]=rail[i+1],l=Math.hypot(X-x,Z-z),yaw=Math.atan2(X-x,Z-z),mx=c.x+(x+X)/2,mz=c.z+(z+Z)/2
    if(l<.3)continue
    p.put('fence',mx,c.y+ground,mz,[1,1,l/4.4],[0,yaw,0])
   }
  }
  yield
  // Those from the side give way: a broken line across their lane.
  for(const turn of [-1,1]){
   const u=[turn*Math.sin(SIDE),Math.cos(SIDE)],n=[u[1],-u[0]]
   for(let w=.5;w<6.4;w+=1.1){
    const at=(d,e)=>[u[0]*d+n[0]*e,.022,u[1]*d+n[1]*e]
    lines.push(...at(12,w),...at(12,w+.6),...at(12.4,w+.6),...at(12,w),...at(12.4,w+.6),...at(12.4,w))
   }
  }
  // Stop lines, and a stop sign for those from the side where no traffic light tells them when to go
  for(const yaw of lights(c)?[SIDE,-SIDE,0,Math.PI]:[SIDE,-SIDE]){
   const u=[Math.sin(yaw),Math.cos(yaw)],n=[u[1],-u[0]],at=(d,e)=>[u[0]*d+n[0]*e,.022,u[1]*d+n[1]*e]
   lines.push(...at(LINE-.5,.3),...at(LINE-.5,6.6),...at(LINE,6.6),...at(LINE-.5,.3),...at(LINE,6.6),...at(LINE,.3))
   if(!lights(c)&&p.has('signs')){const [x,,z]=at(LINE+1,9.4);p.put('signPole',c.x+x,c.y-.1,c.z+z);p.put('stop',c.x+x+u[0]*.05,c.y+2.1,c.z+z+u[1]*.05,[1,1,1],[0,yaw,0])}
  }
  // Every sheet faces up, whichever way round its corner runs.
  for(const pos of [asphalt,lines,verge,kerb])for(let i=0;i<pos.length;i+=9){
   if((pos[i+3]-pos[i])*(pos[i+8]-pos[i+2])-(pos[i+5]-pos[i+2])*(pos[i+6]-pos[i])>0)for(let k=0;k<3;k++){const v=pos[i+3+k];pos[i+3+k]=pos[i+6+k];pos[i+6+k]=v}
  }
  sheet(asphalt,roadMat);sheet(lines,lineMat);sheet(verge,town?pavementMat:shoulderMat);if(town)sheet(kerb,kerbStone)
  const board=new T.Mesh(new T.PlaneGeometry(4.6,2.9),new T.MeshStandardMaterial({roughness:.5,map:signpost(c)}))
  board.material.emissive.set(0xffffff);board.material.emissiveMap=board.material.map;board.material.emissiveIntensity=.12
  board.position.set(-10.9,c.y+4.6,-74);board.rotation.y=Math.PI;board.geometry.userData.own=true;root.add(board)
  for(const x of [-12.4,-9.4]){const pole=new T.Mesh(post,poleMat);pole.position.set(x,c.y+2,-73.9);pole.scale.set(1.5,2.4,1.5);root.add(pole)}
  return p.done()
 }
 const spotTown=c=>route(c.i).town>.5
 const signpost=c=>{
  // Left, ahead and right from top to bottom, as the driver sees them
  const to=[-SIDE,0,SIDE].map(()=>''),names={forest:'Forest',hill:'Mountains',town:'Town',desert:'Desert',coast:'Coast'}
  for(const [yaw,place] of [[0,c.to],...c.arms.map(a=>[a.yaw,a.to])])to[yaw>.5?0:yaw< -.5?2:1]=names[place]
  return canvasMap(512,322,g=>{
   g.fillStyle='#fff';g.fillRect(0,0,512,322);g.fillStyle='#14539a';g.fillRect(8,8,496,306);g.fillStyle='#fff';g.font='700 62px Arial, sans-serif';g.textBaseline='middle'
   for(const [i,[arrow,text]] of [['↑',to[1]],['←',to[0]],['→',to[2]]].entries()){
    const y=60+i*101;g.textAlign=i===2?'right':'left';g.fillText(i===2?text+'  '+arrow:arrow+'  '+text,i===2?478:34,y);if(i)g.fillRect(8,y-53,496,4)
   }
  })
 }

 // --- Keep the pieces around the car, build the nearest missing ones first and drop those left behind ---
 const stale=new Set(),pieces=new Map(),VIEW=620
 let queue=[],job,place=''
 const seat=root=>root.position.set(root.userData.x-origin.x,0,root.userData.z-origin.z)
 function drop(key){
  const root=pieces.get(key);pieces.delete(key);stale.delete(key);scene.remove(root);version++
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry?.userData.own)o.geometry.dispose()})
 }
 // Roads keep their pieces when they become the route, because the name tells the road and not the route.
 const named=(c,strand,end='')=>'road'+c+'_'+strand+end
 function stream(s){
  const X=Math.floor(s.x/TILE),Z=Math.floor(s.z/TILE),C=Math.floor((s.index-first)/RUN)
  const mine=named(C,route(first+C*RUN).strand)
  // Ground that a choice at a crossing has changed is drawn again, the old one stays until then.
  for(const q of changes.splice(0)){place='';for(const [key,root] of pieces)if(!key.startsWith('road')&&Math.hypot(root.userData.x+TILE/2-q.x,root.userData.z+TILE/2-q.z)<q.r)stale.add(key)}
  if(place!==(place=[X,Z,C,mine].join())){
   const want=new Map(),reach=Math.ceil(VIEW/TILE)
   for(let c=Math.max(0,C-4);c<=C+6;c++)want.set(named(c,route(first+c*RUN).strand),[Math.abs(c-C)*60-200,()=>road(c)])
   for(const q of crossings){
    const c0=(q.i-first)/RUN
    if(c0<C-4||c0>C+6)continue
    want.set('road'+c0+'middle',[Math.abs(c0-C)*60-200,()=>middle(q)])
    for(const arm of q.arms)for(let k=0;k*RUN<Math.min(REACH-30,arm.points.length);k++)
     want.set(named(c0+k,arm.points[0].strand,q.closed?'stub':''),[(Math.abs(c0-C)+k)*60-200,()=>road(c0+k,q,arm)])
   }
   for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
    const d=Math.hypot(i,j)*TILE
    if(d<=VIEW)want.set(X+i+'_'+(Z+j),[d,()=>land(X+i,Z+j)])
   }
   for(const [key,root] of pieces)if(!want.has(key)&&(key.startsWith('road')||Math.hypot(root.userData.x+TILE/2-s.x,root.userData.z+TILE/2-s.z)>VIEW+140))drop(key)
   queue=[...want].filter(([key])=>(!pieces.has(key)||stale.has(key))&&key!==job?.key).sort((a,b)=>a[1][0]-b[1][0])
  }
  // A frame gets a few milliseconds of building. After a jump the surroundings are finished at once.
  const end=pieces.has(mine)&&pieces.has(X+'_'+Z)?performance.now()+2:Infinity
  while((job||queue.length)&&performance.now()<end){
   if(!job){const [key,[,build]]=queue.shift();job={key,steps:build()}}
   const {done,value}=job.steps.next()
   if(done){if(pieces.has(job.key))drop(job.key);pieces.set(job.key,value);stale.delete(job.key);seat(value);scene.add(value);version++;job=null;if(end<Infinity)break}
  }
 }
 // Move the drawing origin along on long drives.
 function recenter(s){
  if(Math.hypot(s.x-origin.x,s.z-origin.z)<1500)return
  origin.x=Math.round(s.x);origin.z=Math.round(s.z)
  for(const root of pieces.values())seat(root)
  version++
 }

 // --- Light of the hour and the weather ---
 const lamp=new T.Color()
 function light(s,dt){
  const l=look(s),day=s.daylight,wet=s.wet*(1-s.snow)
  paintSky(s,l,dt)
  world.fog.color.setRGB(...l.horizon);world.fog.density=l.fog
  world.environmentIntensity=1.5-.55*day
  // The same lamp is the sun by day and the moon by night. It changes over while both are dark.
  const moon=l.moon>0;sun.intensity=moon?l.moon:l.sunLevel;sun.color.setRGB(...(moon?[.41,.57,1]:l.sun))
  const {x,y,z}=s.sunAt,way=moon?-1:1,low=Math.max(.16,way*y),k=197/Math.hypot(x,low,z);sunOffset.set(way*x*k,low*k,way*z*k)
  fill.intensity=(.3+.12*day)*(1-.4*l.over)
  hemi.color.setRGB(...l.hemi);hemi.groundColor.setHex(0x1f2822).lerp(lamp.setHex(0x354728),day).lerp(lamp.setHex(0xaebccb),s.snow*.7);hemi.intensity=l.hemiLevel
  amb.intensity=l.amb
  const evening=Math.max(1-smooth(.5,1,day),l.over*.35);places.evening(evening);buildings.evening(evening);winMat.emissiveIntensity=.25+1.1*evening
  // Wet asphalt is dark and mirrors the sky. Snow hides both.
  roadMat.normalScale.setScalar(.75-.45*wet);roadMat.roughness=.78-.56*wet;roadMat.metalness=.03+.13*wet;roadMat.envMapIntensity=.85+.7*wet
  roadMat.color.setHex(0xcfd3d6).lerp(lamp.setHex(0x7d8489),wet);terrainMat.color.setScalar(1-.3*wet);shoulderMat.color.setHex(0xd8d4c8).multiplyScalar(1-.35*wet);vergeMat.color.copy(shoulderMat.color)
  puddleMat.visible=s.pool*(1-s.snow)>.04;puddleMat.userData.pool.value=s.pool*(1-s.snow)
  snowCover.value=s.snow
  // Trees swing further and faster in the wind, and lean away from it.
  windUniforms.uWindTime.value+=dt*(1+2.4*s.sky.wind);windUniforms.uGust.value.set(.6+3.2*s.sky.wind,1.6*Math.max(0,s.sky.wind-.25)*(1+.5*s.gust))
  return l
 }

 const traffic=roadUsers(scene,canvasMap(64,64,c=>{const g=c.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'#fff');g.addColorStop(.18,'#777');g.addColorStop(.5,'#1a1a1a');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,64,64)}),canvasMap(128,256,c=>{c.filter='blur(13px)';c.fillRect(27,34,74,188)}));let parked=[]
 // Texel-snapped directional shadow camera prevents shimmering tree shadows
 function update(s,eco,max,dt=0,camera){
  const l=light(s,dt)
  stream(s);traffic(s,eco,parked)
  sites.length=0;for(const root of pieces.values())sites.push(...root.userData.sites)
  buildings.update(sites,s,eco,camera)
  const near=layby(s.index);s.washing=wash.update(near?.stop==='carwash'&&loaded.has('carwash')?near:null,s,dt)
  // Tell the physics what stands around the car.
  if(!solidsAt||Math.hypot(s.x-solidsAt[0],s.z-solidsAt[1])>4||s.time>solidsAt[2]){
   solidsAt=[s.x,s.z,s.time+.5];s.solids=[];parked=[]
   for(const root of pieces.values())for(const q of root.userData.solids){const near=(s.seated?25:60)+q.r+Math.hypot(q.w,q.l);if(Math.abs(q.x-s.x)<near&&Math.abs(q.z-s.z)<near)s.solids.push(q)}
   for(const root of pieces.values())for(const q of root.userData.parked||[]){const d=Math.hypot(q.x-s.x,q.z-s.z);if(d<140)parked.push([d,q]);if(!q.model&&(q.model=parkedAs(q)))Object.assign(q.solid,{w:size(q).w,l:size(q).l})}
   parked=parked.sort((a,b)=>a[0]-b[0]).slice(0,8).map(q=>q[1])
  }
  const range=max?110:85
  if(sun.shadow.camera.right!==range){
   sun.shadow.camera.left=-range;sun.shadow.camera.right=range
   sun.shadow.camera.top=range;sun.shadow.camera.bottom=-range
   sun.shadow.camera.updateProjectionMatrix()
  }
  const res=sun.shadow.mapSize.x||2048
  const texel=(range*2)/res
  const x=s.x-origin.x,z=s.z-origin.z,sx=Math.round(x/texel)*texel,sz=Math.round(z/texel)*texel
  mountains.position.set(x,s.y,z)
  // By the sea the mountains on that side give way to the open horizon.
  const ahead=route(s.index+60),open=ahead.coast*ahead.shore||0
  if(Math.abs(open-opened)>.004||open===0&&opened){
   opened=open;const p=far.getAttribute('position')
   for(let i=0;i<p.count;i++){const X=p.getX(i),k=Math.abs(open)*smooth(-.15,.3,X/Math.hypot(X,p.getZ(i))*Math.sign(open));p.setY(i,heights[i]+(-260-heights[i])*k)}
   p.needsUpdate=true
  }
  flow(s,dt)
  // Mist at the foot of a waterfall
  const foot=waters.find(q=>q.kind==='fall'&&Math.hypot(q.x-s.x,q.z-s.z)<170)
  spray=foot&&loaded.has('fall')?spray+dt*(eco?9:20):0
  for(;spray>1;spray--){const c=Math.cos(foot.yaw),n=Math.sin(foot.yaw),u=veilAt[0]+(Math.random()-.5)*4,v=veilAt[1]+4+Math.random()*2;mist.add({x:foot.x+u*c+v*n,y:foot.level+1.3+Math.random(),z:foot.z-u*n+v*c,vx:n*(1+Math.random())+s.sky.wind,vy:.6+Math.random()*.9,vz:c*(1+Math.random()),life:2.5+Math.random()*2.5,tone:[.75,.8,.84],strength:.16,size:.9+Math.random()})}
  if(camera)mist.draw(camera,dt)
  const sy=Math.round(s.y/texel)*texel
  sun.target.position.set(sx,sy,sz)
  sun.position.set(sx+sunOffset.x,sy+sunOffset.y,sz+sunOffset.z)
  sun.target.updateMatrixWorld()
  wild.update(x,z,pieces.values(),version,eco)
  // Trim minor ground clutter in eco mode for smooth laptop/mobile frame rates
  for(const root of pieces.values())for(const o of root.children){
   if(!o.isInstancedMesh)continue
   const c=o.boundingSphere.center,near=(c.x+root.position.x-x)**2+(c.z+root.position.z-z)**2
   o.visible=!(eco&&o.userData.extra)&&near<(o.boundingSphere.radius+(eco?90:o.userData.reach))**2
  }
  return l
 }

 const sites=[]
 // A download has arrived: pieces that did without it are built again, the old ones stay until then.
 function furnish(name,root){
  // Scans bring the light of their own day along: Iceland's grass is greener than this country's, the bridge's concrete bluer.
  const calm={fall:[1,.8,.86],bridge:[1,.88,.74]}[name];if(calm)root.traverse(o=>o.material?.color.setRGB(...calm))
  if(collections[name])for(const [k,[shadow,reach]] of Object.entries(collections[name])){
   const parts=[],high=name==='signs'?new T.Box3().setFromObject(root.getObjectByName(k)).getSize(new T.Vector3()).y/2:0
   root.getObjectByName(k).traverse(o=>{if(!o.isMesh)return;if(high)o.geometry.translate(0,-high,0);o.material.side=T.DoubleSide;o.material.envMapIntensity=.7;parts.push([o.geometry,snowy(o.material)])})
   kinds[k]=kind(parts,shadow,reach)
  }else if(name==='trees')for(const k of ['oak','maple','elm']){
   const g=new T.Group(),full=root.getObjectByName(k),light=root.getObjectByName(k+'Far');full.name='near';light.name='mid';g.add(full,light);const last=light.clone();last.name='far';g.add(last);buildings.enlist(k,g,true)
  }else buildings.enlist(name,root)
  loaded.add(name)
  for(const [key,{userData:q}] of pieces)if(q.wants.has(name)||name==='palms'&&q.trees.palm)stale.add(key)
  job=null;place=''
 }
 // The nearest building one can look into from here
 const room=s=>sites.filter(q=>rooms[q.name]).map(q=>[Math.hypot(q.x-s.x,q.z-s.z),q.name]).filter(q=>q[0]<38).sort((a,b)=>a[0]-b[0])[0]?.[1]
 // The nearest running water, for the sound
 const running=s=>audible(s.x,s.z)
 // Is everything around drawn, with what has loaded so far?
 const settled=()=>!job&&!queue.length&&!!place
 // The next model that something around the car waits for, except those that could not be read
 const missing=tried=>{for(const root of pieces.values())for(const name of root.userData.wants)if(!loaded.has(name)&&!tried.has(name))return name;const name=buildings.lost(sites);return tried.has(name)?undefined:name}
 return {update,recenter,settled,missing,waters:running,dress:traffic.dress,enlist:traffic.enlist,furnish,room,scenery:()=>[scene]}
}
