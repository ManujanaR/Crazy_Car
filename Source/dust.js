import * as T from 'three'
import {canvasMap} from './track.js'
import {surfaces} from './physics.mjs'
import {crossing,origin} from './course.mjs'
import {puddle} from './waters.mjs'
import {size} from './vehicles.mjs'

// Soft squares that face the camera, grow (or shrink) and fade: dust, spray, smoke and flames.
// `film`: [columns, rows, pictures a second] of a filmed effect that plays on every square.
export function cloud(scene,count,material,film){
 const pos=new Float32Array(count*12),color=new Float32Array(count*16),uv=[],index=[],puffs=Array.from({length:count},()=>({age:1,life:1})),geo=new T.BufferGeometry()
 for(let i=0;i<count;i++){uv.push(0,0,1,0,1,1,0,1);index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)}
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(color,4).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);const uvs=geo.attributes.uv
 const map=canvasMap(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#ffff');g.addColorStop(.45,'#fff8');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)})
 const mesh=new T.Mesh(geo,material||new T.MeshLambertMaterial({map,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}))
 // Lit like flat ground, whichever way the squares face
 geo.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:count*12},(_,i)=>i%3===1?1:0),3))
 mesh.frustumCulled=false;scene.add(mesh)
 const right=new T.Vector3(),up=new T.Vector3()
 let next=0,warm=3
 return {add(p){Object.assign(puffs[next=(next+1)%count],{age:0,grow:undefined,tall:1,g:0,tip:null,from:film?Math.random()*film[0]*film[1]:0},p)},
 draw(camera,dt){
  mesh.visible=puffs.some(p=>p.age<p.life)
  if(warm){warm--;mesh.visible=true}
  if(!mesh.visible)return
  right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1)
  for(const [i,p] of puffs.entries()){
   p.age+=dt
   const t=p.age/p.life,r=t<1?p.size*(1+t*(p.grow??3.4)):0,h=r*(p.tall||1),slow=Math.exp(-dt*1.6)
   if(t<1){p.vy-=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=slow;p.vy*=slow;p.vz*=slow}
   for(const [k,[a,b]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){
    const n=i*4+k
    pos[n*3]=(p.x??0)-origin.x+r*a*right.x+h*b*up.x;pos[n*3+1]=(p.y??0)+r*a*right.y+h*b*up.y;pos[n*3+2]=(p.z??0)-origin.z+r*a*right.z+h*b*up.z
    if(film&&t<1){const [w,l,rate]=film,f=Math.floor(p.from+p.age*rate)%(w*l),flip=p.from%1<.5?-a:a;uvs.setXY(n,(f%w+(flip+1)*.5)/w,1-(Math.floor(f/w)+(1-b)*.5)/l)}
    if(p.tone)color.set([...(k>1&&p.tip||p.tone),t<1?p.strength*(1-t)*Math.min(1,t*8):0],n*4)
   }
  }
  if(film)uvs.needsUpdate=true
  geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
 }
}
}
// Dust behind the wheels on loose ground, spray on a wet road and powder on snow
export function dust(scene){
 const puffs=cloud(scene,300)
 const tones={dirt:[.36,.25,.15],grass:[.27,.23,.13],sandy:[.72,.56,.36],sand:[.72,.56,.36]}
 let side=.8,due=0,smoke=0,burn=0,others=0,last=-1,wade=0
 return (s,camera,dt)=>{
  const {rough}=surfaces[s.surface],speed=Math.hypot(s.v,s.lateral)
  // Rain binds the dust.
  const wet=s.wet*(1-s.snow),tone=s.snow>.25?[.86,.9,.95]:rough?tones[s.surface]:[.5,.55,.6],mist=!rough||s.snow>.25,strength=!mist?.42:s.snow>.25?.34*s.snow:.2*wet
  if(mist){if(strength>.06&&speed>7)due+=dt*Math.min(70,speed*2.2);else due=0}
  else if(s.damage.flip&&!s.damage.flip.rest)due+=dt*90*Math.min(1,speed/6)
  else if(wet<.3)due+=dt*Math.min(70,(speed>3?speed*1.7:0)+Math.min(6,s.slip)*9+Math.abs(s.lateral)*8);else due=0
  for(;due>1;due--){
   side=-side;const back=-1.5,co=Math.cos(s.yaw),si=Math.sin(s.yaw)
   puffs.add({x:s.x+back*si+side*co,y:s.y+.2,z:s.z+back*co-side*si,vx:si*s.v*.25+Math.random()-.5,vy:.5+Math.random()*.9,vz:co*s.v*.25+Math.random()-.5,life:.9+Math.random()*1.3,tone,strength,size:.35+Math.random()*.35})
  }
  // The same behind the traffic: spray in the wet, powder on snow. Lorries and buses throw up more.
  others=strength>.06&&mist?others+dt*46:0
  for(;others>1;others--){
   const near=s.traffic.filter(c=>c.v>7&&Math.hypot(c.x-s.x,c.z-s.z)<90),c=near[Math.floor(Math.random()*near.length)];if(!c){others=0;break}
   const {w,l}=size(c),b=(Math.random()<.5?-1:1)*w*.85,co=Math.cos(c.yaw),si=Math.sin(c.yaw),big=Math.min(1.8,l/2.3)
   puffs.add({x:c.x-l*.9*si+b*co,y:(c.y||0)+.25,z:c.z-l*.9*co-b*si,vx:si*c.v*.45+Math.random()-.5,vy:.5+Math.random()*.9,vz:co*c.v*.45+Math.random()-.5,life:.8+Math.random()*1.2,tone,strength:strength*1.1,size:(.35+Math.random()*.4)*big})
  }
  // Rubber smoke of sliding or spinning tyres on a dry road
  const slide=Math.abs(s.lateral)+Math.abs(s.yawRate)*1.2
  burn=!rough&&!s.snow&&wet<.3&&!s.damage.flip&&(slide>3.4&&speed>4||s.slip>3)?burn+dt*Math.min(60,14+slide*6):0
  for(;burn>1;burn--){
   side=-side;const back=Math.random()<.35&&slide>3.4?1.6:-1.4,co=Math.cos(s.yaw),si=Math.sin(s.yaw)
   puffs.add({x:s.x+back*si+side*co,y:s.y+.12,z:s.z+back*co-side*si,vx:(si*s.v+co*s.lateral)*.3+Math.random()-.5,vy:.35+Math.random()*.7,vz:(co*s.v-si*s.lateral)*.3+Math.random()-.5,life:1.2+Math.random()*1.6,tone:[.8,.8,.82],strength:.2,size:.28+Math.random()*.3})
  }
  // Steam from a leaking radiator, mostly while the engine runs
  const {leak,report}=s.damage
  smoke=leak&&(s.ice||s.time-(report?.last??-99)<25)?smoke+dt*(5+9*leak):0
  for(;smoke>1;smoke--){
   const a=2.05-s.damage.front,b=(Math.random()-.5)*1.1,co=Math.cos(s.yaw),si=Math.sin(s.yaw)
   puffs.add({x:s.x+a*si+b*co,y:s.y+.85,z:s.z+a*co-b*si,vx:si*s.v*.5+Math.random()*.6-.3,vy:1+Math.random(),vz:co*s.v*.5+Math.random()*.6-.3,life:1.3+Math.random()*1.4,tone:[.78,.8,.82],strength:.1,size:.1+Math.random()*.12})
  }
  // Through a puddle, or into a river: a sheet of water to both sides
  let splash=0
  const here=crossing(s.index)||s.offRoute?undefined:puddle(s.index)
  if(here&&s.index!==last&&s.pool*(1-s.snow)>.2&&speed>4&&Math.min(Math.abs(s.cross-here[0]-.8),Math.abs(s.cross-here[0]+.8))<here[1]*s.pool+.15){last=s.index;splash=Math.min(1,speed/22)*s.pool}
  if(s.water>.12&&speed>1.5&&(wade+=dt)>.16){wade=0;splash=Math.min(1,s.water*speed/6)}
  for(let i=0;i<splash*34;i++){
   side=-side;const co=Math.cos(s.yaw),si=Math.sin(s.yaw),a=1.6-Math.random()*.7,out=side*(2.2+Math.random()*4.5)*(.5+splash)
   puffs.add({x:s.x+a*si+side*.95*co,y:s.y+.12+Math.max(0,s.water*.8),z:s.z+a*co-side*.95*si,vx:si*s.v*.55+co*out,vy:(1.2+Math.random()*3.6)*(.4+splash),vz:co*s.v*.55-si*out,g:8,life:.5+Math.random()*.6,tone:[.66,.72,.76],strength:.42,size:.07+Math.random()*.16,grow:2.4})
  }
  puffs.draw(camera,dt);return splash
 }
}
