import {Reflector} from 'three/addons/objects/Reflector.js'
import {city} from './course.mjs'
import {colombo} from './colombo.js'
import {roadUsers} from './road-users.js'
import * as T from 'three'
import {environment,studio} from './lighting.js'
import {course,next,obstacles} from './physics.mjs'
const V=(...v)=>new T.Vector3(...v)
export function canvasMap(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'))
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return t
}
export function circuit(world,webgl=true){
 const scene=new T.Group(),room=studio()
 world.add(scene,room)
 let seed=49
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function grain(base){
  const map=canvasMap(512,512,c=>{
   c.fillStyle=base;c.fillRect(0,0,512,512)
   const img=c.getImageData(0,0,512,512)
   for(let i=0;i<img.data.length;i+=4){
    const v=(random()+random()-1)*42
    for(let j=0;j<3;j++)img.data[i+j]+=v
   }
   c.putImageData(img,0,0)
   for(let i=0;i<3400;i++){c.fillStyle=random()>.5?'#0000000a':'#ffffff09';c.fillRect(random()*512,random()*512,random()*5,random()*18)}
  })
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  return map
 }
 const asset=name=>{
  const texture=new T.TextureLoader().load('data:image/jpeg;base64,'+images[name])
  texture.colorSpace=T.SRGBColorSpace;return texture
 }
 const images=JSON.parse(document.getElementById('scenery').textContent)
 function surface(name,data=false){
  const t=asset(name)
  if(data)t.colorSpace=T.NoColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
  return t
 }
 const asphalt=asset('road'),grass=city?surface('turf'):grain('#778954')
 const paving=city?surface('paving'):null
 paving?.repeat.set(2,2)
 const paint=city?grain('#c2bdaf'):null
 let wet
 asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.anisotropy=8
 const skies=[asset('day'),asset('dusk')]
 for(const sky of skies)sky.mapping=T.EquirectangularReflectionMapping
 const asphaltMat=new T.MeshStandardMaterial({map:asphalt,color:0xbfc0c4,roughness:.83,side:T.DoubleSide})
 if(city){
  asphaltMat.normalMap=surface('normal',true)
  asphaltMat.roughnessMap=surface('rough',true)
  asphaltMat.normalScale.set(.48,.48)
 }else{asphaltMat.bumpMap=asphalt;asphaltMat.bumpScale=.002}
 const turf=new T.Mesh(new T.PlaneGeometry(3600,4200),new T.MeshLambertMaterial({map:grass}))
 if(city){turf.material.color.setHex(0x97d28e);turf.receiveShadow=true}
 grass.repeat.set(310,310);turf.rotation.x=-Math.PI/2;turf.position.set(0,-.075,city?390:0);scene.add(turf)
 function ribbon(a,b,y,h,color,skip=()=>false){
  const pos=[],uv=[],tints=[]
  for(const [i,p] of course.entries()){
   if(skip(i,p))continue
   for(const [k,o,v] of [[0,a,y],[1,a,y],[1,b,h],[0,a,y],[1,b,h],[0,b,h]]){
    const q=k?next(i):p
    pos.push(q.x+o*q.nx,v,q.z+o*q.nz);uv.push(o/5,(i+k)/(city?3:2))
    if(city){
     const wear=.83+.06*Math.sin((i+k)*.13)+.04*Math.cos((i+k)*.043)
     const value=color===0xb9b5a9?(o===a?.52:1):wear
     tints.push(value,value,value)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  if(city)geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const mat=color?new T.MeshLambertMaterial({color,side:T.DoubleSide}):asphaltMat
  if(city){
   mat.vertexColors=true
   if(color)mat.map=color===0xb9b5a9?paving:paint
   if(color===0xb9b5a9)mat.color.setHex(0xfffcf3)
   if(!color&&webgl)wet=wetRoad(scene,geo,asphaltMat.normalMap)
  }
  const m=new T.Mesh(geo,mat)
  m.receiveShadow=true;scene.add(m)
 }
 if(city)ribbon(-4.1,4.1,0,0);else ribbon(-12,12,0,0)
 const batches=new Map()
 function instance(shape,color,x,y,z,w,h,l,yaw=0){
  if(!batches.has(shape))batches.set(shape,[])
  const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,l);o.rotation.y=yaw;o.updateMatrix()
  batches.get(shape).push([o.matrix,new T.Color(color)])
 }
 const box=(...args)=>instance('box',...args)
 function sign(label,x,y,z,w,h,yaw=0,bg='#121d2a'){
  const map=canvasMap(1024,256,c=>{
   c.fillStyle=bg;c.fillRect(0,0,1024,256)
   ;['#42c5ff','#204bca','#ec243c'].forEach((v,i)=>{c.fillStyle=v;c.fillRect(i*27,0,26,256)})
   c.fillStyle='white';c.font='italic 900 142px sans-serif';c.textAlign='center';c.fillText(label,552,181,850)
  })
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  m.position.set(x,y,z);m.rotation.y=yaw+Math.PI;scene.add(m)
 }
 let apron
 if(!city){
 for(const side of [-1,1]){
  const gap=(i,p)=>side<0&&p.x<5&&p.z> -24&&p.z<62
  ribbon(7.35*side,7.5*side,.012,.012,0xf5f5ea,(i,p)=>gap(i,p)&&i%3)
  for(let k=0;k<2;k++)ribbon(7.51*side,8.42*side,.026,.008,k?0xb62023:0xeeeeeb,(i,p)=>gap(i,p)||i%2===k||p.x<1&&p.z<450&&p.z> -60)
  ribbon(12*side,12*side,0,.74,0xaab0b2,gap)
  for(const y of [.18,.48,.7])ribbon(11.92*side,11.92*side,y,y+.052,0x555c64,gap)
  for(const y of [1.17,1.82,2.47])ribbon(12*side,12*side,y,y+.029,0x454e53,gap)
  for(const [i,p] of course.entries()){
   if(gap(i,p))continue
   if(i%2===0)box(0x505862,p.x+side*12*p.nx,1.3,p.z+side*12*p.nz,.105,2.6,.105)
   if(i%3===0||p.x<10&&p.z<100&&side<0)continue
   const dist=side*(16+random()*28),x=p.x+dist*p.nx,z=p.z+dist*p.nz,h=4+random()*11
   if(x<6&&x> -44&&z<90&&z> -80)continue
   if(side>0&&x<38&&z> -6&&z<165)continue
   if(course.some(q=>(x-q.x)**2+(z-q.z)**2<200))continue
   const angle=random()*Math.PI,kind='tree'+i%4,tint=[0xbec794,0xa8b994,0xc6c698,0x96b299][i%4]
   const w=h*(.62+.29*random())
   for(const a of [angle,angle+Math.PI/2])instance(kind,tint,x,h*.5-.08,z,w,h,1,a)
   instance('shade',0x111814,x-h*.18,-.035,z-h*.21,w*1.7,1,w*2,angle)
  }
 }
 for(let i=0;i<75;i++){
  const a=i*.43
  instance('hill',i%2?0x3e5759:0x405448,200+780*Math.cos(a),-20,230+780*Math.sin(a),160+110*random(),55+random()*116,220,a)
 }
 apron=new T.Mesh(new T.PlaneGeometry(17,86),asphaltMat.clone())
 apron.material.map=asphalt.clone();apron.material.map.repeat.set(3,14)
 apron.rotation.x=-Math.PI/2;apron.position.set(-13,.004,19);apron.receiveShadow=true;scene.add(apron)
 for(const [x,z,X,Z] of obstacles){
  const small=X-x<=1&&Z-z<=1,h=small?.88:3.9
  box(small?0xef5519:0x313943,(x+X)/2,h/2,(z+Z)/2,X-x,h,Z-z)
  if(small)box(0xffffff,(x+X)/2,.56,(z+Z)/2,1.02,.18,1.02)
 }
 for(let z=-13;z<54;z+=6){
  box(0x78848c,-20.91,1.65,z,.15,3.3,5.45)
  for(let i=1;i<12;i++)box(0x43505a,-20.815,i*.27,z,.03,.023,5.4)
  sign('BAY '+String(1+(z+13)/6).padStart(2,'0'),-20.75,2.36,z,2,.57,-Math.PI/2)
  box(0xe7eaed,-17.8,.013,z+3,6,.014,.09)
 }
 box(0x171d26,-20,4,19,4.2,.28,72)
 box(0x3068ab,-17.89,4,19,.05,.14,72)
 box(0xffdf81,-8.9,.012,18,.14,.01,72)
 sign('‹   PIT EXIT',-16,2.3,53.95,6,1.1)
 for(let z=0;z<60;z+=10)for(const x of [-4,4]){
  box(0xffffff,x,.01,z,2.6,.01,.1)
  for(const dx of [-1.25,1.25])box(0xffffff,x+dx,.01,z-.5,.09,.01,1)
 }
 for(let i=0;i<30;i++)for(let j=0;j<2;j++)box((i+j)%2?0xffffff:0x212224,-7.25+i*.5,.015,60+j*.5,.5,.01,.5)
 for(const x of [-11,11])box(0x414957,x,3.7,63,.38,7.4,.38)

 sign('M   /   TEST CIRCUIT',0,6.7,63,23,1.76)
 for(let i=1;i<=3;i++)sign(String(i*50),9.5,1.64,532-50*i,2,1.15)
 // Glazed pit hospitality floor, covered stands, marshal posts and rubbered-in racing lines.
 for(let z=-12;z<=50;z+=3){
  box(0x283f51,-21.3,5.83,z,6,3.4,2.97)
  box(0xb6babb,-18.22,5.8,z,.17,3.5,.12)
  box(0x080f16,-18.24,6.7,z,.1,.12,3)
  box(0xb6babb,-18.23,4.44,z,.1,.28,3)
 }
 box(0xcad3d5,-21.1,7.66,19,9,.36,70)
 box(0x202731,-17,7.46,19,.6,.18,70)
 for(let section=0;section<5;section++){
  const z=12+section*29
  box(0xb8bfc5,24,12.85,z,20,.37,28)
  box(0x192331,14,12.63,z,.22,.8,28)
  for(const dz of [-12,0,12])box(0x63676c,31,6.5,z+dz,.45,13,.45)
  for(let j=0;j<13;j++){
   box(0x777d83,16+j*1.15,(j*.62+1)*.5,z,1.16,j*.62+1,28)
   for(let k=0;k<33;k++){
    const x=16+j*1.15,Z=z-12.7+k*.79
    box(j%4===0?0xc9c9be:section%2?0x35517c:0x802337,x,1.23+j*.62,Z,.56,.49,.65)
    if(random()<.47)box([0x192735,0xa18b79,0xc6b9a4,0xcc493b][k%4],x-.25,1.76+j*.62,Z,.36,.77,.36)
   }
  }
 }
 for(let i=0;i<course.length;i+=35){
  const p=course[i],side=i%2?1:-1
  if(p.z<158&&p.z> -30&&p.x<10)continue
  const x=p.x+side*p.nx*14,z=p.z+side*p.nz*14,a=Math.atan2(-p.nz,p.nx)
  box(0xda6c2d,x,1,z,2,2,2.8,a)
  box(0x203346,x,2.35,z,2,.78,2.8,a)
  box(0xecece5,x,2.84,z,2.35,.2,3.2,a)
  for(let k=0;k<9;k++)box(k%3?0xa42126:0xebebdd,x+(5+k*1.2)*p.nz,.66,z-(5+k*1.2)*p.nx,1.5,1.32,1.2,a)
 }
 for(const side of [-1,1]){
  ribbon(side*8.5,side*10,.007,.007,0x337963,(i,p)=>p.x<10&&p.z<505)
  for(let j=0;j<7;j++)ribbon(side*(1+.058*j),side*(1.04+.058*j),.008,.008,0x343437,(i,p)=>i%103<j*4||p.x<6&&p.z<340)
 }
 for(let i=-2;i<3;i++){
  box(0x15171d,i*.82,5.26,63,.78,1.11,.68)
  for(let j=0;j<2;j++)box(0x88221c,i*.82,5.05+.45*j,62.64,.3,.3,.08)
 }
 }
 // Crossed cutouts keep fine foliage silhouettes without per-leaf geometry.
 function canopy(){
  return canvasMap(512,768,c=>{
   c.lineCap='round'
   function branch(x,y,a,len,width,depth){
    const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len
    c.strokeStyle=depth>2?'#463e32':'#3b422d';c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    if(depth){
     for(let j=-1;j<=1;j++)branch(u,v,a*.72+j*(.36+random()*.6)+random()*.3-.15,len*(.52+random()*.2),width*.59,depth-1)
    }else{
     const l=22+random()*27+(330-v)*.03
     for(let i=0;i<115;i++){
      const r=random()**.66*41,b=random()*6.283,dx=r*Math.sin(b),dy=r*Math.cos(b)
      const px=u+dx,py=v+dy
      if(px<4||px>508||py<4)continue
      c.fillStyle='hsl('+(78+random()*36)+', 30%, '+(l-dy*.31+random()*9)+'%)'
      c.beginPath();c.ellipse(px,py,1.4+random()*4,1.5+random()*2,b,0,7);c.fill()
     }
    }
   }
   branch(256,772,0,191,18,5)
  })
 }
 const shade=canvasMap(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ffffff99');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 // Fixture meshes share one batch. Only the nearest lamps need dynamic lights.
 const lamps=[],nightFixtures=new T.Group()
 scene.add(nightFixtures)
 const halo=canvasMap(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [x,col] of [[0,'#fffdf8'],[.045,'#fff9f0ee'],[.14,'#ffe5bd47'],[.5,'#eed5af10'],[1,'#fff7eb00']])g.addColorStop(x,col)
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const glow=new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false})
 function lamp(x,z,nx,nz,h){
  const a=Math.atan2(-nz,nx)
  box(0x39434b,x,h/2,z,.12,h,.12)
  box(0x343d45,x,.55,z,.32,1.1,.32)
  box(0x546574,x+nx*1.5,h,z+nz*1.5,3,.105,.12,a)
  const head=V(x+3*nx,h-.13,z+3*nz)
  box(0x253039,head.x,h,head.z,1.36,.22,.57,a)
  instance('bulb',0xfff4de,head.x,head.y,head.z,1.24,.07,.49,a)
  instance('pool',0xffedc9,head.x+nx*4,.018,head.z+nz*4,25,1,30,a)
  const shine=new T.Sprite(glow);shine.position.copy(head);shine.scale.setScalar(5.7)
  nightFixtures.add(shine);lamps.push(head)
 }
 const waterfront=city?colombo(scene,{box,instance,lamp,ribbon,canvasMap,random,paving}):null
 if(!city){
 for(let i=0;i<course.length;i+=14){
  const p=course[i],side=i%28?1:-1
  if(side<0&&p.x<6&&p.z>=-27&&p.z<64)continue
  lamp(p.x+side*p.nx*12.6,p.z+side*p.nz*12.6,-side*p.nx,-side*p.nz,8.9)
 }
 for(let z=-12;z<=52;z+=16)lamp(-20.6,z,1,0,6.2)
 }
 const nearby=[0,1].map(()=>{
  const light=new T.PointLight(0xffe7c0,0,24,2)
  scene.add(light);return light
 })
 function streetLights(s){
  nightFixtures.visible=s.night
  if(!s.night){for(const bulb of nearby)bulb.intensity=0;return}
  let first=Infinity,second=Infinity,a,b
  for(const p of lamps){
   const r=(p.x-s.x)**2+(p.z-s.z)**2
   if(r<first){b=a;second=first;a=p;first=r}
   else if(r<second){b=p;second=r}
  }
  nearby.forEach((light,i)=>{
   const p=i?b:a
   light.position.copy(p);light.intensity=p.y*p.y*2.7*(1-T.MathUtils.smoothstep(i?second:first,155,496))
  })
 }
 const treeBatches=[]
 for(const [shape,list] of batches){
  const geo=shape==='box'||shape==='bulb'?new T.BoxGeometry():shape==='hill'?new T.IcosahedronGeometry(1,city?1:2):new T.PlaneGeometry()
  let mat=new T.MeshLambertMaterial()
  if(shape==='bulb')mat=new T.MeshBasicMaterial({color:0xfffafa,toneMapped:false})
  if(shape==='pool'){
   geo.rotateX(-Math.PI/2)
   mat=new T.MeshBasicMaterial({map:shade,opacity:.16,blending:T.AdditiveBlending,depthWrite:false,transparent:true})
  }
  if(shape==='shade'){
   geo.rotateX(-Math.PI/2)
   mat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
  }
  if(shape.startsWith('tree'))mat=new T.MeshLambertMaterial({map:canopy(),alphaTest:.41,side:T.DoubleSide})
  const m=new T.InstancedMesh(geo,mat,list.length)
  list.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
  if(shape.startsWith('tree')||city&&shape==='hill'){
   m.castShadow=shape!=='hill'
   m.computeBoundingSphere()
   treeBatches.push([m,list,shape==='hill'])
  }
  if(shape==='box'&&!city)m.receiveShadow=true
  if(shape==='pool'||shape==='bulb')nightFixtures.add(m);else scene.add(m)
 }
 const sun=new T.DirectionalLight(0xffefda),fill=new T.HemisphereLight(0xdbeaff,0x929089)
 world.add(sun,sun.target,fill)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.0035;sun.shadow.bias=-.0002
 Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:110});sun.shadow.camera.updateProjectionMatrix()
 const fog=new T.FogExp2(0xe4efff,.0017)
 // Near trees use two crossed planes. In the distance retain the plane facing the eye.
 let lastX=Infinity,lastZ=Infinity
 function foliage(x,z){
  if((x-lastX)**2+(z-lastZ)**2<18**2)return
  lastX=x;lastZ=z
  for(const [mesh,list,single] of treeBatches){
   let count=0
   function keep(i){
    mesh.setMatrixAt(count,list[i][0]);mesh.setColorAt(count++,list[i][1])
   }
   for(let i=0;i<list.length;i+=single?1:2){
    const m=list[i][0].elements,dx=x-m[12],dz=z-m[14],d=dx*dx+dz*dz
    if(d>(city?265:520)**2)continue
    if(single){keep(i);continue}
    if(d<160**2){keep(i);keep(i+1)}
    else keep(i+Number((dx*m[8]+dz*m[10])**2<d/2))
   }
   mesh.count=count;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
 }
 const traffic=roadUsers(scene)
 let previous=''
 return (s,showroom=false,eco=false)=>{
  if(wet)wet.visible=!showroom&&s.rain&&!eco
  if(!showroom){traffic(s,eco);waterfront?.(s,eco)}
  sun.shadow.camera.left=sun.shadow.camera.bottom=showroom?-5:-24
  sun.shadow.camera.right=sun.shadow.camera.top=showroom?5:24
  sun.shadow.camera.updateProjectionMatrix()
  const n=!showroom&&s.night,r=!showroom&&s.rain
  const dusk=s.dusk&&!showroom&&!n&&!r
  const mode=dusk?'dusk':showroom?'studio':n?'night':r?'rain':'day'
  if(previous!==mode){
   const old=world.environment
   world.environment=environment(mode)
   world.background=mode==='day'?skies[0]:dusk?skies[1]:world.environment
   world.backgroundRotation.y=dusk?.44:0
   world.backgroundIntensity=dusk?1.28:mode==='day'?1.75:1
   old?.dispose()
   previous=mode
  }
  room.visible=showroom;scene.visible=!showroom
  if(showroom)room.position.set(s.x,0,s.z)
  else {streetLights(s);foliage(s.x,s.z)}
  world.fog=showroom?null:fog
  fog.color.set(n?(city?0x27334a:0x10192a):r?0xa7b1bd:dusk?0xf3c4a9:0xe3efff);fog.density=r?.005:.0017
  sun.color.setHex(n&&city?0x9bbafe:dusk?0xffbc83:0xffefda)
  sun.position.set(s.x+(dusk?57:27),dusk?18:42,s.z+(dusk?6:36));sun.target.position.set(s.x,0,s.z)
  sun.intensity=n?(city?.34:.08):r?.6:showroom?1.6:2.45
  fill.intensity=n?(city?.68:.35):r?1.1:showroom?.55:dusk?.84:1.06
  world.environmentIntensity=n?(city?.68:.38):r?.68:showroom?1.1:.72
  if(city){
   asphaltMat.color.setHex(r?0x91959a:0xd1d5d9)
   asphaltMat.normalScale.setScalar(r?.25:.48)
  }
  asphaltMat.roughness=r?.24:city?1:.86
  asphaltMat.envMapIntensity=r?1.25:.3
  if(apron){apron.material.roughness=asphaltMat.roughness;apron.material.envMapIntensity=asphaltMat.envMapIntensity}
 }
}

// Only the main WebGL camera sees this pass. Use the actual road boundary for the puddles.
function wetRoad(scene,road,normal){
 const shader=Reflector.ReflectorShader
 const film=new Reflector(road.clone().rotateX(Math.PI/2),{
  textureWidth:640,textureHeight:320,multisample:0,clipBias:.001,
  shader:{...shader,uniforms:{...shader.uniforms,ripples:{value:null}},
   vertexShader:shader.vertexShader.replace('void main() {','varying vec2 roadUV; void main() { roadUV = uv;'),
   fragmentShader:shader.fragmentShader.replace('void main() {','uniform sampler2D ripples; varying vec2 roadUV; void main() {')
    .replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
      vec2 distortion = texture2D(ripples,roadUV).rg - .5;
      float water = smoothstep(.39,.62,texture2D(ripples,roadUV*.16).g);
      vec2 lookup = vUv.xy/vUv.w + distortion*vec2(.017,.085);
      vec4 base = texture2D(tDiffuse,lookup);`)
    .replace('vec4( blendOverlay( base.rgb, color ), 1.0 )','vec4(base.rgb*1.5, .15+.43*water)')}
 })
 film.rotation.x=-Math.PI/2
 film.position.y=.005;film.layers.set(1)
 film.material.uniforms.ripples.value=normal
 film.material.side=T.DoubleSide;film.material.transparent=true;film.material.depthWrite=false
 film.renderOrder=-2;scene.add(film)
 return film
}
