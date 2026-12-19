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
export function circuit(world){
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
 const asphalt=grain('#56585a'), grass=grain('#687649')
 const asphaltMat=new T.MeshStandardMaterial({map:asphalt,roughness:.83,side:T.DoubleSide})
 asphaltMat.bumpMap=asphalt;asphaltMat.bumpScale=.002
 const turf=new T.Mesh(new T.PlaneGeometry(2600,2600),new T.MeshLambertMaterial({map:grass}))
 grass.repeat.set(310,310);turf.rotation.x=-Math.PI/2;turf.position.y=-.045;scene.add(turf)
 function ribbon(a,b,y,h,color,skip=()=>false){
  const pos=[],uv=[]
  for(const [i,p] of course.entries()){
   if(skip(i,p))continue
   for(const [k,o,v] of [[0,a,y],[1,a,y],[1,b,h],[0,a,y],[1,b,h],[0,b,h]]){
    const q=k?next(i):p
    pos.push(q.x+o*q.nx,v,q.z+o*q.nz);uv.push(o/5,(i+k)/2)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const m=new T.Mesh(geo,color?new T.MeshLambertMaterial({color,side:T.DoubleSide}):asphaltMat)
  m.receiveShadow=true;scene.add(m)
 }
 ribbon(-12,12,0,0)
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
 const apron=new T.Mesh(new T.PlaneGeometry(17,86),asphaltMat.clone())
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
   branch(256,772,0,225,19,5)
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
 for(let i=0;i<course.length;i+=14){
  const p=course[i],side=i%28?1:-1
  if(side<0&&p.x<6&&p.z>=-27&&p.z<64)continue
  lamp(p.x+side*p.nx*12.6,p.z+side*p.nz*12.6,-side*p.nx,-side*p.nz,8.9)
 }
 for(let z=-12;z<=52;z+=16)lamp(-20.6,z,1,0,6.2)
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
  const geo=shape==='box'||shape==='bulb'?new T.BoxGeometry():shape==='hill'?new T.IcosahedronGeometry(1,3):new T.PlaneGeometry()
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
  if(shape.startsWith('tree')){
   m.computeBoundingSphere()
   treeBatches.push([m,list])
  }
  if(shape==='pool'||shape==='bulb')nightFixtures.add(m);else scene.add(m)
 }
 const sun=new T.DirectionalLight(0xffefda),fill=new T.HemisphereLight(0xdbeaff,0x929089)
 world.add(sun,sun.target,fill)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.0035;sun.shadow.bias=-.0002
 Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:45});sun.shadow.camera.updateProjectionMatrix()
 const fog=new T.FogExp2(0xe4efff,.0017)
 // Near trees use two crossed planes. In the distance retain the plane facing the eye.
 let lastX=Infinity,lastZ=Infinity
 function foliage(x,z){
  if((x-lastX)**2+(z-lastZ)**2<18**2)return
  lastX=x;lastZ=z
  for(const [mesh,list] of treeBatches){
   let count=0
   function keep(i){
    mesh.setMatrixAt(count,list[i][0]);mesh.setColorAt(count++,list[i][1])
   }
   for(let i=0;i<list.length;i+=2){
    const m=list[i][0].elements,dx=x-m[12],dz=z-m[14],d=dx*dx+dz*dz
    if(d>520**2)continue
    if(d<160**2){keep(i);keep(i+1)}
    else keep(i+Number((dx*m[8]+dz*m[10])**2<d/2))
   }
   mesh.count=count;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
 }
 let previous=''
 return (s,showroom=false)=>{
  const n=!showroom&&s.night,r=!showroom&&s.rain
  const mode=showroom?'studio':n?'night':r?'rain':'day'
  if(previous!==mode){
   const old=world.environment
   world.background=world.environment=environment(mode)
   old?.dispose()
   previous=mode
  }
  room.visible=showroom;scene.visible=!showroom
  if(showroom)room.position.set(s.x,0,s.z)
  else {streetLights(s);foliage(s.x,s.z)}
  world.fog=showroom?null:fog
  fog.color.set(n?0x10192a:r?0xa7b1bd:0xe3efff);fog.density=r?.005:.0017
  sun.position.set(s.x+9,14,s.z+12);sun.target.position.set(s.x,0,s.z)
  sun.intensity=n?.08:r?.6:showroom?1.6:2.45
  fill.intensity=n?.19:r?1.1:showroom?.55:1.22
  world.environmentIntensity=n?.38:r?.68:showroom?1.1:.72
  asphaltMat.roughness=apron.material.roughness=r?.24:.86
  asphaltMat.envMapIntensity=apron.material.envMapIntensity=r?1.25:.3
 }
}
