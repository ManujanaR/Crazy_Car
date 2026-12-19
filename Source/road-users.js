import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {city,course,signals,phase} from './course.mjs'

// Batch moving bodies, wheels, pedestrians and lamps independently of traffic density.
export function roadUsers(scene){
 function batch(geo,n,bright=false){
  const mesh=new T.InstancedMesh(geo,bright?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.52}),n)
  mesh.castShadow=!bright;mesh.frustumCulled=false;mesh.count=0;scene.add(mesh)
  return mesh
 }
 const count=city?60:6
 const body=batch(new T.BoxGeometry(),count*65)
 const shell=batch(new RoundedBoxGeometry(1,1,1,2,.13),count*4)
 shell.material.metalness=.28;shell.material.roughness=.26
 const wheel=batch(new T.CylinderGeometry(.5,.5,1,14).rotateZ(Math.PI/2),count*12)
 const lamps=batch(new T.BoxGeometry(),count*8,true)
 const roofGeo=new T.BoxGeometry(),pos=roofGeo.attributes.position
 for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){pos.setX(i,pos.getX(i)*.86);pos.setZ(i,pos.getZ(i)*.6-.025)}
 roofGeo.computeVertexNormals()
 const cabin=batch(roofGeo,count*2)
 const people=batch(new T.SphereGeometry(.5,7,5),city?6200:1)
 const obj=new T.Object3D(),color=new T.Color()
 let root,co,si,next=0
 function place(o){root=o;co=Math.cos(o.yaw);si=Math.sin(o.yaw)}
 function part(mesh,c,x,y,z,w,h,l,tilt=0){
  obj.rotation.set(tilt,root.yaw,0,'YXZ')
  obj.position.set(root.x+co*x+si*z,y,root.z-si*x+co*z)
  obj.scale.set(w,h,l);obj.updateMatrix()
  mesh.setMatrixAt(mesh.count,obj.matrix);mesh.setColorAt(mesh.count++,color.setHex(c))
 }
 function vehicle(car,i,far,night){
  place(car)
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
   part(lamps,car.braking?0xff3116:0xaa1818,side*w*.35,h*.76,-l*.505,w*.23,.14,.06)
   part(lamps,night?0xfff5c8:0xc4d2cc,side*w*.35,h*.78,l*.505,w*.235,.136,.07)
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
 function walk(s,i,eco){
  const light=signals[i%signals.length],cross=i<signals.length
  const n=course.length
  const a=cross?light.i:(i*69+Math.floor(s.time*.74))%n
  const p=course[a]
  if((p.x-s.x)**2+(p.z-s.z)**2>(eco?78:160)**2)return
  const u=cross?Math.min(1,Math.max(0,(phase(light,s.time)-23)/9)):(s.time*.74)%1
  const side=cross?5.2-10.4*u:5.14+.43*Math.sin(i)
  const along=cross?5:u*1.7
  place({x:p.x+side*p.nx-along*p.nz,z:p.z+side*p.nz+along*p.nx,yaw:Math.atan2(-p.nz,p.nx)-(cross?Math.PI/2:0)})
  const skin=[0xa2694c,0x79452e,0xc38d6a][i%3],shirt=[0xf1debb,0x37a29b,0xc04029,0x253658,0xd99e22,0xe8e5dc][i%6]
  const y=cross&&u>0&&u<1?.01:.15,swing=cross&&(u===0||u===1)?0:Math.sin(s.time*6+i)
  // Swing from the hips and shoulders. The trailing leg flexes at the knee.
  const pants=[0x24282c,0x4c5260,0x383837,0x785e45][i%4]
  const bob=.034*swing*swing,hip=y+.91+bob,top=hip+.47
  part(people,pants,0,hip,.01,.351,.25,.26)
  part(people,shirt,0,hip+.22,.014,.39,.615,.283,.06)
  part(people,shirt,0,top-.047,.023,.481,.249,.265)
  part(people,skin,0,top+.085,.02,.13,.22,.139)
  part(people,skin,0,top+.229,.051,.209,.27,.224)
  part(people,0x211b1a,0,top+.287,.015,.223,.215,.232)
  if(i%3===0)part(people,0x312d37,0,hip+.262,-.155,.332,.502,.19)
  if(i%4===1)part(people,0x18131a,0,top+.151,-.063,.237,.339,.152)
  function limb(c,x,Y,Z,l,r,a){
   const dz=l*Math.sin(a),dy=l*Math.cos(a)
   part(people,c,x,Y-dy/2,Z+dz/2,r,l+r*.68,r,-a)
   return [Y-dy,Z+dz]
  }
  for(const sign of [-1,1]){
   const stride=sign*swing,x=.092*sign
   const knee=limb(pants,x,hip,0,.435,.166,.4*stride+.09)
   const foot=limb(pants,x,...knee,.415,.124,.36*stride-.13-Math.max(0,-stride)*.22)
   part(people,0x201c19,x,foot[0],foot[1]+.055,.132,.119,.265)
   const arm=limb(shirt,.219*sign,top-.039,.025,.168,.136,-.44*stride-.11)
   const elbow=limb(skin,.22*sign,...arm,.145,.091,-.44*stride-.11)
   const wrist=limb(skin,.224*sign,...elbow,.26,.081,-.44*stride+.23)
   part(people,skin,.224*sign,wrist[0]-.045,wrist[1],.083,.155,.084)
  }
 }
 const batches=[body,shell,wheel,cabin,lamps,people]
 return (s,eco)=>{
  if(eco&&s.time<next&&next-s.time<.1)return
  next=s.time+1/20
  for(const mesh of batches)mesh.count=0
  for(const [i,car] of s.traffic.entries()){
   const d=(car.x-s.x)**2+(car.z-s.z)**2
   if(d<(eco?195:350)**2)vehicle(car,i,d>85**2,s.night)
  }
  if(city)for(let i=0;i<233;i++)walk(s,i,eco)
  for(const mesh of batches)if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
}
