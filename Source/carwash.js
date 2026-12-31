import * as T from 'three'
import {canvasMap,mergeGeos} from './track.js'
import {tunnel} from './stops.mjs'
import {local,world,origin} from './course.mjs'

// The drive-through of the car wash. Its brushes, water and foam start when the car stands inside.
export function carWash(scene){
 const root=new T.Group(),{w,l}=tunnel,H=3.1,mat=(color,rough=.5,metal=0,more)=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...more})
 const box=(a,b,c,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(a,b,c),m);o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o}
 const blue=mat(0x1c63b7,.35),white=mat(0xeceae4,.5),steel=mat(0x9aa3aa,.35,.8),glass=mat(0xbfd8e4,.05,.1,{transparent:true,opacity:.22,depthWrite:false}),wet=mat(0x43484c,.18,.1),lamp=mat(0xffffff,.4,0,{emissive:0xeaf4ff,emissiveIntensity:1.3})
 for(const s of [-1,1]){
  box(.16,.75,l*2,s*(w+.12),.37,0,blue);box(.05,1.75,l*2,s*(w+.12),1.6,0,glass);box(.2,.5,l*2,s*(w+.12),2.72,0,white)
  for(let i=0;i<=5;i++)box(.2,H,.16,s*(w+.12),H/2,-l+i*l*.4,steel)
  box(.07,.1,l*2,s*(w-.28),.05,0,steel);box(.1,.05,l*1.8,s*1.1,H-.06,0,lamp)
 }
 box(w*2+.6,.2,l*2+.4,0,H+.1,0,white);box(w*2-.1,.02,l*2,0,.012,0,wet)
 const name=canvasMap(1024,160,c=>{c.fillStyle='#c92a26';c.fillRect(0,0,1024,160);c.fillStyle='#fff';c.font='800 118px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('CAR WASH',512,88)})
 const sign=mat(0xffffff,.5,0,{map:name,emissive:0xffffff,emissiveMap:name,emissiveIntensity:.35})
 for(const s of [-1,1]){box(w*2+.7,.75,.12,0,H+.5,s*(l+.16),blue);const o=new T.Mesh(new T.PlaneGeometry(w*2+.3,.6),sign);o.position.set(0,H+.5,s*(l+.23));o.rotation.y=s<0?Math.PI:0;root.add(o)}
 // A brush: strips of bristle around a core
 const brush=(r,h)=>{
  const strips=Array.from({length:26},(_,i)=>new T.PlaneGeometry(r,h).translate(r/2,0,0).rotateY(i/26*Math.PI*2)),g=mergeGeos(strips),c=new Float32Array(g.attributes.position.count*3),red=new T.Color(0xc02b28),dark=new T.Color(0x1c4fa0)
  for(let i=0;i<c.length/3;i++)(Math.floor(i/(c.length/3)*26)%2?red:dark).toArray(c,i*3)
  g.setAttribute('color',new T.BufferAttribute(c,3));const o=new T.Mesh(g,mat(0xffffff,.95,0,{vertexColors:true,side:T.DoubleSide}));o.castShadow=true;root.add(o);return o
 }
 const upright=[-1,1].map(s=>brush(.52,2.3)),top=brush(.5,2.9)
 // Drops and foam, moved here and drawn as points
 const n=900,pos=new Float32Array(n*3).fill(-9),speed=new Float32Array(n),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3))
 const soft=canvasMap(32,32,c=>{const q=c.createRadialGradient(16,16,0,16,16,16);q.addColorStop(0,'#fff');q.addColorStop(.5,'#ffffffaa');q.addColorStop(1,'#fff0');c.fillStyle=q;c.fillRect(0,0,32,32)})
 const spray=new T.Points(g,new T.PointsMaterial({map:soft,color:0xf2f8ff,size:.075,transparent:true,opacity:.75,depthWrite:false}));spray.frustumCulled=false;root.add(spray)
 let on=0,clean=0,at=null;scene.add(root)
 return {
  // `area`: the rest area with the car wash, if one is near. Returns true while the car is being washed.
  update(area,s,dt){
   root.visible=!!area;if(!area)return false
   const p=world(area,tunnel.x,tunnel.z);root.position.set(p.x-origin.x,area.y,p.z-origin.z);root.rotation.y=area.yaw
   const q=local(area,s.x,s.z),z=q.z-tunnel.z,here=Math.abs(q.x-tunnel.x)<1.4&&Math.abs(z)<l-1.5&&Math.abs(s.v)<.4
   // One wash takes 22 seconds. It starts again when the car has left.
   if(!here)clean=0;else clean+=dt
   const busy=here&&clean<22;on=T.MathUtils.damp(on,+busy,3,dt)
   const go=z+Math.sin(clean*.55-1.57)*2.5,turn=s.time*9*on
   for(const [i,o] of upright.entries()){const side=i?1:-1;o.position.set(side*(w-.42+(1-on)*.12),1.25,on>.02?go*on+(1-on)*(l-1):l-1);o.rotation.y=side*turn;o.scale.setScalar(1-.45*(1-on))}
   // The upper brush follows the outline of the car: bonnet, roof, boot.
   const off=Math.abs(go-z+.2),high=1.52+.42*(1-Math.min(1,Math.max(0,(off-1)/1)));top.position.set(0,T.MathUtils.lerp(H-.45,high,on),on>.02?go*on+(1-on)*(l-1.6):l-1.6);top.rotation.set(turn,0,Math.PI/2,'XYZ');top.scale.set(1-.4*(1-on),1,1-.4*(1-on))
   spray.visible=on>.05
   if(spray.visible){
    for(let i=0;i<n;i++){
     speed[i]+=dt*(i%3?6:.5);pos[3*i+1]-=speed[i]*dt
     // Two of three are water from the side bars, the others foam that slides down the car.
     if(pos[3*i+1]<.03){
      if(!busy){pos[3*i+1]=-9;continue}
      const side=i%2?1:-1,foam=i%3===0;speed[i]=0
      pos.set(foam?[side*(.9+Math.random()*.12),.5+Math.random()*.75,z+(Math.random()-.5)*4.6]:[side*(w-.2-Math.random()*.9),1+Math.random()*1.7,go+(Math.random()-.5)*1.6],3*i)
     }
    }
    g.attributes.position.needsUpdate=true
   }
   return busy
  }
 }
}
