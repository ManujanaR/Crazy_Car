import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {origin} from './course.mjs'
import {crushed,fleet} from './fleet.js'
import {flashing,size} from './vehicles.mjs'
import {coat} from './weather.mjs'

// Batch moving bodies, wheels and lamps independently of traffic density.
export function roadUsers(scene,halo=null,under=null){
 function batch(geo,n,bright=false){
  const mesh=new T.InstancedMesh(geo,bright?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.52}),n)
  mesh.castShadow=!bright;mesh.frustumCulled=false;mesh.count=0;scene.add(mesh)
  return mesh
 }
 const count=14
 const body=batch(new T.BoxGeometry(),count*65)
 const shell=batch(new RoundedBoxGeometry(1,1,1,2,.13),count*4)
 shell.material.metalness=.48;shell.material.roughness=.21
 const wheel=batch(new T.CylinderGeometry(.5,.5,1,14).rotateZ(Math.PI/2),count*12)
 const lamps=batch(new T.BoxGeometry(),count*8,true)
 const roofGeo=new T.BoxGeometry(),pos=roofGeo.attributes.position
 for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){pos.setX(i,pos.getX(i)*.86);pos.setZ(i,pos.getZ(i)*.6-.025)}
 roofGeo.computeVertexNormals()
 const cabin=batch(roofGeo,count*2)
 cabin.material.metalness=.63;cabin.material.roughness=.14
 const people=batch(new T.SphereGeometry(.5,7,5),count*2)
 let blink=false
 const obj=new T.Object3D(),color=new T.Color()
 let root,co,si,next=0,dent
 function place(o){root={yaw:o.yaw,y:o.y,grade:o.grade||0,x:o.x-origin.x,z:o.z-origin.z};co=Math.cos(o.yaw);si=Math.sin(o.yaw)}
 function part(mesh,c,x,y,z,w,h,l,tilt=0){
  if(dent){const a=crushed(z-l/2,dent),b=crushed(z+l/2,dent);z=(a+b)/2;l=Math.max(.02,b-a);if(z*dent.end>1.2){y+=Math.sin(x*5+z*3)*dent.depth*.12;tilt+=Math.sin(x*3+2)*dent.depth*.25}}
  obj.rotation.set(tilt-Math.atan(root.grade),root.yaw,0,'YXZ')
  obj.position.set(root.x+co*x+si*z,y+(root.y||0)+z*root.grade,root.z-si*x+co*z)
  obj.scale.set(w,h,l);obj.updateMatrix()
  mesh.setMatrixAt(mesh.count,obj.matrix);mesh.setColorAt(mesh.count++,color.setHex(c))
 }
 const shine=(c,x,y,z,size)=>{const was=dent;dent=null;part(glare,c,x,y,z,size,size,1);dent=was}
 function vehicle(car,i,far,night){
  place(car);dent=car.dent
  const {type}=car,bus=type==='bus',tuk=type==='tuk',van=type==='van',bike=type==='bike',suv=type==='suv'
  const paint=bus?0xb52920:tuk?[0x167351,0xc52d20,0x235792][i%3]:[0xe7e7e2,0x41738b,0x535968,0xd9d8ce,0xc79152,0x78222c,0x152631][i%7]
  const w=bus?2.42:tuk?1.39:bike?.54:1.83,l=bus?10:tuk?2.75:van?5.05:bike?1.96:type==='compact'?3.65:4.54
  const h=bus?1.54:tuk?1.03:bike?.75:suv||van?1.16:.97,r=bus?.93:tuk?.42:bike?.59:.67
  const black=0x161a20,glass=0x233a46
  part(body,0x25262b,0,.03,0,w*.99,.027,l*.95)
  const skin=far?body:shell
  part(skin,paint,0,h*.61,0,w,h*.78,l)
  if(!far&&!bike){
   part(body,black,0,.27,-l*.48,w*.94,.13,.17)
   part(body,0x959b9e,0,.35,-l*.495,w*.85,.041,.07)
   part(body,0xcad2d2,0,h*.83,-l*.492,.12,.067,.1)
  }
  if(bike){
   part(people,0x435486,0,1.09,0,.56,.72,.34,.26)
   part(people,black,0,1.62,.12,.37,.38,.36)
   part(body,black,0,.84,-.34,.52,.12,.95)
  }else if(bus||van||tuk){
   const ht=bus?1.3:tuk?.79:.97
   part(skin,glass,0,h+ht/2,0,w*.97,ht,l*.98)
   part(skin,tuk?black:0xece7d6,0,h+ht,0,w,.17,l)
   for(const side of [-1,1]){
    for(let j=0;j<=(bus?9:3);j++)part(body,tuk?black:paint,w*.49*side,h+ht/2,(j/(bus?9:3)-.5)*l*.97,.07,ht,.085)
    if(bus)part(body,0xf3cf83,side*w*.502,h-.21,0,.025,.13,l)
   }
   if(tuk){
    part(skin,black,0,1.35,-1.29,w,.8,.18)
    if(!far){
     part(skin,0x777f78,0,1.39,-1.395,.86,.36,.02)
     part(skin,0x243740,0,1.39,-1.407,.78,.29,.021)
     for(let k=0;k<4;k++)part(body,black,0,.73+.042*k,-1.38,.65,.018,.04)
     for(const sign of [-1,1]){
      part(body,paint,.68*sign,1.24,.68,.074,.74,.1)
      part(body,0xd2c486,.69*sign,1.01,0,.02,.044,2.48)
      part(body,black,.77*sign,1.26,.91,.13,.16,.1)
     }
    }
   }
   if(bus){
    for(const end of [-1,1])part(body,black,0,2.64,end*l*.495,2.22,.3,.12)
    if(!far)for(let k=0;k<8;k++)part(body,0xc1b194,0,2.59- k*.13,-l*.495,.049,.13,.08)
    for(const side of [-1,1])part(body,0xe4be64,side*1.083,1.23,-l*.49,.11,2.11,.19)
   }
  }else{
   const ht=suv?.65:.49
   part(cabin,glass,0,h+ht*.48,-.17,w*.97,ht,l*.71)
   part(skin,paint,0,h+ht,-.25,w*.84,.09,l*.425)
   for(const side of [-1,1]){
    part(body,black,w*.45*side,h+.22,-.23,.087,ht,.11)
    part(body,paint,w*.54*side,h+.09,.84,.19,.115,.24)
    if(!far)for(const j of [-1,1])part(body,0x999b98,side*w*.5,h-.12,j*.57,.036,.045,.23)
   }
  }
  part(body,black,0,h*.53,l*.502,w*.6,.24,.04)
  if(!bike){
   part(body,0xe7b749,0,h*.54,-l*.504,.5,.15,.04)
   part(body,0xe6e9de,0,h*.4,l*.507,.52,.14,.03)
   part(body,black,0,h*.55,-l*.51,.36,.048,.012)
  }
  for(const side of [-1,1]){
   if(night&&!car.off){if(dent?.end!==-1)part(glare,0xd01c14,side*w*.35,h*.76,-l*.505-.08,1,1,1);if(dent?.end!==1)part(glare,0xfff0c4,side*w*.35,h*.78,l*.505+.08,1.7,1.7,1)}
   const hazard=car.free&&blink?0xffa020:0
   if(dent?.end!==-1)part(lamps,hazard||(car.off?0x4a0c0e:car.braking?0xff3116:0xaa1818),side*w*.35,h*.76,-l*.505,w*.23,.14,.06)
   if(dent?.end!==1)part(lamps,hazard||(car.off?0x9aa4a4:night?0xfff5c8:0xc4d2cc),side*w*.35,h*.78,l*.505,w*.235,.136,.07)
   for(const j of [-1,1]){
    if((bike||tuk&&j>0)&&side>0)continue
    const x=bike||tuk&&j>0?0:w*.45*side
    part(wheel,black,x,r*.5,j*l*.328,.245,r,r)
    if(!far){
     part(wheel,0xaab1b5,x,r*.5,j*l*.328,.257,r*.66,r*.66)
     part(wheel,0x394246,x,r*.5,j*l*.328,.27,r*.39,r*.39)
    }
   }
  }
 }
 // Light of lamps in the dark, seen from ahead and behind
 const glare=batch(new T.PlaneGeometry(),count*12,true);glare.castShadow=false
 Object.assign(glare.material,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,opacity:.55,map:halo})
 // The dark patch under a car, without which it seems to float
 const ground=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),count,true);ground.castShadow=false;ground.renderOrder=1
 Object.assign(ground.material,{transparent:true,depthWrite:false,opacity:.75,map:under,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const batches=[ground,glare,body,shell,wheel,cabin,lamps,people]
 let real,drawn=0
 function draw(s,eco,parked=[]){
  if(eco&&s.time<next&&next-s.time<.1)return
  const d=Math.min(1,Math.max(0,s.time-drawn));drawn=s.time;next=s.time+1/20;blink=Math.floor(s.time*3)%2===0
  for(const mesh of batches)mesh.count=0
  real?.begin()
  // Nearest first: only the closest cars get the full model.
  const cars=[...s.traffic.map((car,i)=>[car,car.look??i]),...parked.map(car=>[car,car.look])].map(([car,look])=>({car,look,far:Math.hypot(car.x-s.x,car.z-s.z)})).sort((a,b)=>a.far-b.far)
  for(const {car,look,far} of cars){
   if(!car.off&&far>=(eco?300:450))continue
   const night=s.night&&!car.off
   if(real&&(!car.type||car.model||car.type==='sedan')){
    place(car);coat(car,s,car.v||0,d);real.add(root,car,look,far,{night,blink,eco,time:s.time})
    if(far<130){const q=size(car);dent=null;part(ground,0xffffff,0,.03,0,q.w*3,1,q.l*2.35)}
    const {Front:f,Tail:t,Blue:b}=real.spots(car),flash=b&&flashing(car,s.time)
    if(flash?.color)shine(flash.color,(flash.side?-1:1)*Math.max(.35,b[0]),b[1],b[2],night?3.4:1.5)
    const warn=car.alarm>s.time&&s.time*4%1<.55
    if(warn&&car.dent?.end!==1)for(const side of [-1,1])shine(0xfff6dc,side*f[0],f[1],f[2]+.12,night?3.2:2.2)
    if(night)for(const side of [-1,1]){
     if(car.dent?.end!==-1)shine(0xd01c14,side*t[0],t[1],crushed(t[2],car.dent)-.1,1)
     // A bright lamp inside a wide soft glow, as the eyes see headlights at night
     if(car.dent?.end!==1){const z=crushed(f[2],car.dent);shine(0xffffff,side*f[0],f[1],z+.16,.5);shine(0xffffff,side*f[0],f[1],z+.17,.5);shine(0xfff0c4,side*f[0],f[1],z+.2,2.9)}
    }
    // Their light on the road ahead of them
    if(night&&car.dent?.end!==1&&far<260){dent=null;part(glare,0x6b5f48,0,.06,f[2]+8,5,17,1,-Math.PI/2)}
   }else vehicle(car,look,far>85,night)
  }
  // A speed camera has just flashed.
  const L=s.law;if(L&&s.time-L.flash<.16&&s.time>=L.flash){dent=null;place({...L.eye,yaw:s.yaw+Math.PI});for(const size of [2,16])shine(0xffd9d0,0,0,0,size)}
  real?.end()
  for(const mesh of batches)if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
 // Once the driver's own car is loaded, the others are drawn from the same model.
 draw.dress=car=>{real=fleet(car,scene,count)}
 draw.enlist=(name,root)=>real.enlist(name,root)
 return draw
}
