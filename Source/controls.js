import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {doors} from './physics.mjs'
import {canvasMap} from './track.js'
const V=(...v)=>new T.Vector3(...v)
export function controls(car,s,targets){
 const wheel=car.getObjectByName('Steering'),keys=[]
 const trim=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const satin=trim(0x969eaa,.89,.24),black=trim(0x080a0e,.19,.33)
 const glass=new T.MeshPhysicalMaterial({color:0x06080d,metalness:.12,roughness:.155,clearcoat:1,clearcoatRoughness:.065})
 const brush=canvasMap(512,256,c=>{
  for(let i=0;i<256;i++){c.fillStyle='hsl(213,7%,'+(60+Math.sin(i*37.51)*14)+'%)';c.fillRect(0,i,512,1)}
 })
 brush.colorSpace=T.NoColorSpace;satin.roughnessMap=brush
 function part(parent,geometry,material,x,y,z){
  const o=new T.Mesh(geometry,material);parent.add(o);o.position.set(x,y,z);return o
 }
 const plate=(o,x,y,z,w,h,d,r,m)=>part(o,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
 function mark(o,label,x,y,z,w,h,color='#eef7ff'){
  const map=canvasMap(512,256,c=>{
   c.scale(2,2)
   c.fillStyle=color;c.textAlign='center';c.font='bold 83px Arial,sans-serif'
   c.fillText(label,128,94,232)
  })
  map.anisotropy=8
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
  return part(o,new T.PlaneGeometry(w,h),m,x,y,z)
 }
 function bind(o,k){
  o.userData.action=k;targets.push(o);keys.push([o,k,o.position.clone()]);return o
 }
 function key(parent,k,label,x,y,w,h,mat=black,z=.005){
  const o=bind(plate(parent,x,y,z,w,h,.006,.0025,mat),k)
  if(label)mark(o,label,0,0,.00315,w*.89,Math.min(.013,h*.82))
  return o
 }
 function mount(parent,x,y,z,tilt=0,turn=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.set(-tilt,Math.PI+turn,0,'YXZ');return g
 }
 const consoleTop=mount(car,0,.754,.216,Math.PI/2)
 plate(consoleTop,0,0,-.012,.195,.228,.021,.01,satin)
 plate(consoleTop,0,0,-.004,.19,.223,.012,.006,glass)
 plate(consoleTop,-.017,0,.002,.004,.199,.004,.002,satin)
 key(consoleTop,'Start','START  STOP',-.055,.078,.05,.034,trim(0xc01021,.35,.22))
 const lever=key(consoleTop,'P','',-.055,.039,.05,.02,black,.014)
 plate(lever,0,0,0,.052,.021,.011,.004,satin)
 plate(lever,0,0,.004,.048,.018,.005,.002,glass)
 plate(lever,0,0,.007,.024,.015,.002,.001,black)
 mark(lever,'P',0,0,.0083,.017,.013)
 for(const [i,k] of ['R','N','D','M'].entries())key(consoleTop,k,k,-.067+(i%2)*.024,.012-Math.floor(i/2)*.02,.023,.019,glass)
 key(consoleTop,'Park','(P)',-.055,-.047,.05,.026)
 key(consoleTop,'Hold','AUTO H',-.055,-.08,.05,.024)
 for(const [i,k] of ['Home','Prev','Next'].entries())key(consoleTop,k,['⌂','◀','▶'][i],.003+i*.031,.09,.03,.019,glass)
 const dial=bind(part(consoleTop,new T.CylinderGeometry(.032,.032,.017,84),satin,.036,.038,.012),'Select')
 dial.rotation.x=Math.PI/2
 part(dial,new T.CylinderGeometry(.030,.03,.002,80),glass,0,.009,0)
 const knurl=new T.InstancedMesh(new T.BoxGeometry(.00066,.009,.0007),black,108)
 for(let i=0;i<knurl.count;i++){
  const a=i*2*Math.PI/knurl.count
  knurl.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition(.032*Math.sin(a),0,.032*Math.cos(a)))
 }
 dial.add(knurl)
 const rim=part(dial,new T.TorusGeometry(.0288,.00065,8,72),satin,0,.0102,0)
 rim.rotation.x=Math.PI/2
 const logo=mark(dial,'///M',0,.0102,0,.04,.024);logo.rotation.x=-Math.PI/2
 for(const [i,k] of ['Play','Quieter','Louder','Hybrid','Mode','Setup'].entries()){
  const x=.009+i%3*.032,y=-.026-Math.floor(i/3)*.041
  key(consoleTop,k,['▷ II','−','+','M HYBRID','M MODE','SETUP'][i],x,y,.031,.035,glass)
  if(i>2)plate(consoleTop,x,y-.011,.0082,.018,.0008,.0004,.0001,trim(0xa50814,.1,.34))
 }
 const belt=mount(car,.173,.652,-.157,1.28)
 key(belt,'Belt','PRESS',0,0,.041,.025,trim(0xcc1632,.12,.56))
 // Invisible switches follow the five markings across the curved interaction bar.
 for(const [i,k] of ['FanDown','Max','Hazard','RearHeat','FanUp'].entries()){
  const x=(2-i)*.066
  const pad=mount(car,x,.867,.504+x*.16,.22)
  bind(part(pad,new T.PlaneGeometry(.064,.031),new T.MeshBasicMaterial({visible:false}),0,0,0),k)
 }
 const left=mount(car,.65,.902,.52,.16)
 key(left,'Lights','AUTO',0,0,.041,.019,glass)
 key(left,'High','≡D',-.038,0,.027,.019,glass)
 const door=car.getObjectByName('FrontLeft')
 const windows=mount(door,...door.worldToLocal(V(.724,.784,.119)).toArray(),1.5)
 for(let i=0;i<4;i++)key(windows,'Window'+doors[i], '▱',(i%2-.5)*.027,.02-Math.floor(i/2)*.04,.025,.036)
 for(const side of [-1,1]){
  const leftSide=side===1,k=leftSide?'M1':'M2'
  const m=wheel.children.find(o=>o.material.name===k)
  bind(m,k)
  const face=mount(m,side*.088,.023,.024,.58,-side*.37)
  mark(face,k,0,0,0,.018,.012)
  const paddle=mount(wheel,side*.123,.03,.041,.28)
  key(paddle,leftSide?'Down':'Up',leftSide?'−':'+',0,0,.024,.057,black)
  const buttons=mount(wheel,side*.109,-.023,-.026,.39,-side*.31)
  plate(buttons,0,0,-.004,.064,.044,.011,.005,satin)
  plate(buttons,0,0,0,.06,.039,.008,.004,black)
  for(const [i,action] of (leftSide?['Mode','Hybrid','Lights','High']:['Quieter','Louder','Play','Next']).entries()){
   key(buttons,action,(leftSide?['MODE','M','AUTO','≡D']:['−','+','♫','›'])[i],(i%2-.5)*.027,.009-Math.floor(i/2)*.017,.026,.016,black,.006)
  }
  const stalk=mount(car,.395+side*.232,.957,.458,.21)
  plate(stalk,side*.073,0,-.012,.185,.017,.02,.007,black)
  if(leftSide){
   key(stalk,'Right','▶',0,.007,.046,.014)
   key(stalk,'Left','◀',0,-.007,.046,.014)
  }else key(stalk,'Wiper','AUTO',0,0,.05,.025)
 }
 let dialAngle=0,previous=''
 return last=>{
  if(previous!==last&&(last==='Next'||last==='Prev'))dialAngle+=last==='Next'?.4:-.4
  previous=last
  dial.rotation.y=T.MathUtils.lerp(dial.rotation.y,dialAngle,.31)
  lever.rotation.x=T.MathUtils.lerp(lever.rotation.x,s.gear==='R'?-.24:'DM'.includes(s.gear)?.24:0,.24)
  for(const [o,k,home] of keys){
   o.position.copy(home)
   if(last===k){
    if(k==='Select')o.position.z-=.002
    else if(k==='M1'||k==='M2')o.position.z+=.003
    else o.translateZ(-.0018)
   }
   const active=k==='Start'&&s.ready||k===s.gear||k==='Park'&&s.park||k==='Hazard'&&s.signal===3||k==='High'&&s.high
   const label=o.children[0]?.material
   if(label?.map&&k!=='Hazard')label.color.set(active&&k!=='Start'?0xff464a:s.ready||s.seated?0xf5faff:0x6e747e)
  }
 }
}
