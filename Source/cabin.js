import * as T from 'three'
import {canvasMap} from './track.js'
const V=(...p)=>new T.Vector3(...p)
export const colors=['#236dff','#9561ff','#ff3849','#ffab4e','#34f2b1']

export function cabin(car,s){
 const base=new T.MeshStandardMaterial({color:0x08090d,metalness:.32,roughness:.23})
 const alloy=new T.MeshStandardMaterial({color:0x9eaab6,metalness:.87,roughness:.22})
 const light=new T.MeshBasicMaterial({color:0x236dff,toneMapped:false})
 const prism=canvasMap(1024,96,c=>{
  const g=c.createLinearGradient(0,0,0,96)
  for(const [v,t] of [[0,'#232738'],[.14,'#8a8ba0'],[.63,'#e8f3ff'],[.91,'#a7badd'],[1,'#384164']])g.addColorStop(v,t)
  c.fillStyle=g;c.fillRect(0,0,1024,96)
  for(let x=-130;x<1150;x+=32){
   c.fillStyle=x%64?'#0e101c19':'#ffffff26'
   c.beginPath();c.moveTo(x,96);c.lineTo(x+86,0);c.lineTo(x+169,0);c.fill()
  }
 })
 function climateBar(c){
  const g=c.createLinearGradient(0,0,1024,0)
  for(const [v,t] of [[0,'#54baff'],[.39,'#1455ea'],[.62,'#17164e'],[.85,'#f71a41'],[1,'#910116']])g.addColorStop(v,t)
  c.fillStyle=g;c.fillRect(0,0,1024,128)
  c.fillStyle='#03050d';c.beginPath();c.roundRect(62,23,900,82,19);c.fill()
  c.font='bold 39px Arial';c.textAlign='center'
  for(const [i,k] of ['−','MAX','△','REAR','+'].entries()){
   c.fillStyle=i===2?(s.signal===3?'#fff':'#ff383b'):i===1&&s.defrost||i===3&&s.rearHeat?'#ff9d40':'#e7eef8';c.fillText(k,166+i*173,78)
  }
 }
 const center=canvasMap(1024,128,climateBar)
 let previous=''
 const crystal=new T.MeshBasicMaterial({map:prism,side:T.DoubleSide,toneMapped:false})
 const bar=new T.MeshBasicMaterial({map:center,side:T.DoubleSide,toneMapped:false})
 function mesh(parent,geo,mat,pos){
  const o=new T.Mesh(geo,mat);o.position.copy(pos);parent.add(o);return o
 }
 function ribbon(parent,pts,h,material){
  const path=new T.CatmullRomCurve3(pts.map(p=>parent.worldToLocal(V(...p))))
  const g=new T.PlaneGeometry(1,h,48,1),a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const p=path.getPointAt((i%49)/48)
   a.setXYZ(i,p.x,p.y+a.getY(i),p.z)
  }
  g.computeVertexNormals()
  mesh(parent,g,material,V())
 }
 const twill=canvasMap(256,64,c=>{
  c.fillStyle='#20232a';c.fillRect(0,0,256,64)
  for(let j=0;j<8;j++)for(let i=0;i<32;i++){
   const x=i*8,y=j*8,warp=(i+j)%4<2
   const g=c.createLinearGradient(x,y,x+(warp?8:0),y+(warp?0:8))
   g.addColorStop(0,'#14181f');g.addColorStop(.45,warp?'#565e69':'#353942');g.addColorStop(1,'#17191f')
   c.fillStyle=g;c.fillRect(x,y,7.7,7.7)
  }
 })
 twill.wrapS=twill.wrapT=T.RepeatWrapping;twill.repeat.set(7,2);twill.anisotropy=8
 const carbon=new T.MeshPhysicalMaterial({map:twill,roughness:.37,metalness:.28,clearcoat:.85,clearcoatRoughness:.16,side:T.DoubleSide})
 ribbon(car,[[-.203,.85,.49],[-.33,.85,.497],[-.55,.85,.513],[-.705,.85,.525]],.035,carbon)
 // The long passenger strip and the red-blue climate bar sit on different dash levels.
 ribbon(car,[[-.207,.901,.541],[-.32,.901,.554],[-.54,.902,.569],[-.717,.902,.578]],.021,crystal)
 ribbon(car,[[.718,.9,.582],[.661,.901,.589],[.54,.901,.597]],.016,crystal)
 ribbon(car,[[.2,.867,.535],[.09,.867,.523],[0,.867,.508],[-.1,.867,.49],[-.196,.867,.473]],.028,bar)
 for(const side of [1,-1]){
  for(const front of [true,false]){
   const door=car.getObjectByName((front?'Front':'Rear')+(side===1?'Left':'Right'))
   const pts=front?[[.74,-.09],[.75,.01],[.755,.2],[.748,.34],[.74,.55]]:[[.719,-1],[.734,-.8],[.727,-.55],[.703,-.4]]
   ribbon(door,pts.map(([x,z])=>[x*side,.905,z]),.012,crystal)
  }
  const ring=mesh(car,new T.TorusGeometry(.041,.00145,8,64,Math.PI*1.65),light,V(side*.045,.675,.42))
  ring.rotation.set(Math.PI/2,0,side===1?Math.PI*1.175:Math.PI*.175)
  const usb=mesh(car,new T.BoxGeometry(.01,.001,.004),alloy,V(side*.008,.732,.342))
  mesh(car,new T.BoxGeometry(.008,.001,.0024),base,usb.position.clone().add(V(0,.0005,0)))
  const bevel=mesh(car,new T.TorusGeometry(.043,.0018,8,64),alloy,V(side*.045,.672,.42))
  bevel.rotation.x=Math.PI/2
  for(let i=0;i<4;i++){
   const slat=mesh(car,new T.BoxGeometry(.149,.0025,.009),i===0?alloy:base,V(side*.102,.837-i*.005,.507+side*.017))
   slat.rotation.y=-.16
  }
 }
 mesh(car,new T.BoxGeometry(.021,.0025,.0025),light,V(0,.675,.441))
 const pad=new T.MeshStandardMaterial({roughness:.78,color:0x14171a})
 const mat=mesh(car,new T.BoxGeometry(.167,.008,.127),pad,V(0,.679,.535))
 mat.rotation.x=-.11
 const ribs=new T.InstancedMesh(new T.BoxGeometry(.0018,.0025,.063),base,48)
 for(let i=0;i<48;i++){
  const sign=i<24?-1:1
  ribs.setMatrixAt(i,new T.Matrix4().makeRotationY(sign*.27).setPosition(sign*(.014+(i%24)*.00258),.005,-.025))
 }
 mat.add(ribs)
 // A single draw for the recessed dashboard grille, following the crown at the windshield.
 const vents=new T.InstancedMesh(new T.BoxGeometry(.0024,.002,.071),base,77)
 for(let i=0;i<vents.count;i++){
  const x=(i-38)*.005
  vents.setMatrixAt(i,new T.Matrix4().makeRotationX(-.065).setPosition(x,1.056+.031*x-.047*x*x,.796))
 }
 car.add(vents)
 const seam=new T.MeshStandardMaterial({color:0x696569,roughness:.84})
 const stitches=new T.InstancedMesh(new T.BoxGeometry(.00076,.00064,.0033),seam,4*42)
 for(let i=0;i<stitches.count;i++){
  const x=(i<84?-1:1)*(i%84<42?.009:.013),z=.082-(i%42)*.0051
  stitches.setMatrixAt(i,new T.Matrix4().makeRotationX(-.1).setPosition(x,.7447+z*.1,z))
 }
 car.add(stitches)
 const wash=canvasMap(256,256,c=>{
  const g=c.createRadialGradient(128,128,5,128,128,128)
  g.addColorStop(0,'#ffffff96');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,256,256)
 })
 const spill=new T.MeshBasicMaterial({map:wash,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 for(const side of [-1,1]){
  const floor=mesh(car,new T.PlaneGeometry(.49,.45),spill,V(side*.412,.375,.571))
  floor.rotation.x=-Math.PI/2
 }
 const tray=mesh(car,new T.PlaneGeometry(.18,.116),spill,V(0,.691,.525))
 tray.rotation.x=-Math.PI/2-.11
 const bounce=new T.PointLight(0x356dff,0,1.24,1.6)
 bounce.position.set(0,.777,.423);car.add(bounce)
 const windshield=canvasMap(1024,128,c=>{
  const g=c.createLinearGradient(0,0,0,128)
  g.addColorStop(0,'#ffffff00');g.addColorStop(.45,'#ffffff55');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(10,0,317,128);c.fillRect(782,0,228,128)
 })
 const reflection=new T.MeshBasicMaterial({map:windshield,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
 ribbon(car,[[.591,1.117,.727],[.29,1.121,.79],[0,1.122,.805],[-.29,1.121,.79],[-.59,1.117,.727]],.025,reflection)
 return ()=>{
  const state=[s.signal,s.defrost,s.rearHeat].join()
  if(state!==previous){climateBar(center.image.getContext('2d'));center.needsUpdate=true;previous=state}
  const age=s.time-s.welcome
  const awake=s.seated||s.panels.FrontLeft?1:Math.max(0,1-age/4)
  const level=awake*s.brightness/5
  const flash=s.boot?Math.sin(Math.PI*s.boot/1.7):0
  light.color.set(colors[s.ambient]).lerp(new T.Color(0x22dbff),flash*.8).multiplyScalar(level*(s.night?1.6:1.05)+.008)
  crystal.color.copy(light.color)
  bar.color.setScalar(.012+level*1.45)
  bounce.color.copy(light.color);bounce.intensity=s.night?.095:.04
  spill.color.copy(light.color);spill.opacity=s.night?.6:.14
  reflection.color.copy(light.color);reflection.opacity=s.night?.18:.025
 }
}
