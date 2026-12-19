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
  const map=canvasMap(256,128,c=>{
   c.fillStyle=color;c.textAlign='center'
   c.textBaseline='middle'
   const lines=label.split('\n')
   c.font='600 '+Math.min(111,Math.round(125/lines.length))+'px Arial,sans-serif'
   for(const [i,line] of lines.entries())c.fillText(line,128,(i+.5)*128/lines.length,233)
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
 // Tapered switch caps and their recessed surrounds share a rounded polygon profile.
 function bezel(parent,points,z,depth,mat,r=.002){
  const shape=new T.Shape()
  for(let i=0;i<points.length;i++){
   const [x,y]=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length]
   const toward=p=>{
    const f=Math.min(.45,r/Math.hypot(p[0]-x,p[1]-y))
    return [x+(p[0]-x)*f,y+(p[1]-y)*f]
   }
   if(i)shape.lineTo(...toward(prev));else shape.moveTo(...toward(prev))
   shape.quadraticCurveTo(x,y,...toward(next))
  }
  shape.closePath()
  return part(parent,new T.ExtrudeGeometry(shape,{depth,bevelThickness:.00055,bevelSize:.00048,bevelSegments:2,curveSegments:4}),mat,0,0,z)
 }
 function cap(parent,action,label,x,y,w,h,z,mat=black){
  const frame=mount(parent,x,y,z,0,-Math.PI)
  const a=w/2,b=h/2
  const o=bind(bezel(frame,[[-a,b],[a,b],[a*.93,-b],[-a*.93,-b]],0,.0024,mat,h*.22),action)
  if(label)mark(o,label,0,0,.0031,w*.84,Math.min(.013,h*.84))
  return o
 }
 function roller(parent,x,y,z,r,w){
  const o=part(parent,new T.CylinderGeometry(r,r,w,48),satin,x,y,z)
  o.rotation.z=Math.PI/2
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.00034,w,.00036),black,40)
  for(let i=0;i<40;i++){
   const a=i*Math.PI/20
   ribs.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition(r*Math.sin(a),0,r*Math.cos(a)))
  }
  o.add(ribs)
  for(const sign of [-1,1]){
   const mesh=part(o,new T.TorusGeometry(r,.00045,6,36),satin,0,sign*w*.49,0)
   mesh.rotation.x=Math.PI/2
  }
  return o
 }
 const metal=trim(0x393c43,.85,.25),scarlet=trim(0xc81920,.21,.22)
 const consoleTop=mount(car,0,.751,.216,Math.PI/2)
 const outline=[[-.098,.093],[-.082,.115],[.072,.116],[.103,.093],[.11,-.066],[.091,-.111],[.06,-.124],[-.082,-.12],[-.103,-.095]]
 bezel(consoleTop,outline,-.022,.019,satin,.017)
 bezel(consoleTop,outline.map(([x,y])=>[x*.987,y*.985]),-.003,.004,glass,.016)
 const bay=[[-.086,.093],[-.027,.093],[-.02,.074],[-.02,-.078],[-.033,-.092],[-.074,-.092],[-.086,-.077]]
 bezel(consoleTop,bay,.001,.002,metal,.009)
 bezel(consoleTop,bay.map(([x,y])=>[(x+.053)*.946-.053,y*.984]),.003,.002,black,.008)
 cap(consoleTop,'Start','START\nSTOP',-.054,.074,.045,.027,.0058,scarlet)
 const lever=key(consoleTop,'P','',-.054,.036,.048,.019,black,.014)
 bezel(lever,[[-.025,.007],[-.018,.013],[.018,.013],[.025,.007],[.022,-.009],[-.022,-.009]],.003,.002,satin,.004)
 plate(lever,0,0,.006,.044,.017,.004,.002,glass)
 mark(lever,'P',0,0,.0083,.015,.012)
 for(const [i,k] of ['R','N','D','M'].entries()){
  const x=i===3?-.068:-.044,y=i===3?-.009:.012-i*.011
  cap(consoleTop,k,k,x,y,.018,.009,.005,glass)
 }
 mark(consoleTop,'+   −',-.068,.008,.006,.016,.006)
 cap(consoleTop,'Park','(P)',-.054,-.037,.048,.024,.006)
 cap(consoleTop,'Hold','AUTO H',-.054,-.069,.046,.025,.006)
 const parkLED=plate(consoleTop,-.054,-.029,.0094,.012,.001,.0005,.0002,trim(0x320409,.1,.25))
 bezel(consoleTop,[[-.014,.102],[.071,.102],[.088,.079],[.087,-.062],[.068,-.084],[-.012,-.083]],.001,.002,metal,.009)
 for(const [i,k] of ['Home','Prev','Next'].entries())cap(consoleTop,k,['⌂','BACK','›'][i],.004+i*.031,.092,.028,.017,.0035)
 const dial=bind(part(consoleTop,new T.CylinderGeometry(.032,.032,.017,96),satin,.036,.034,.016),'Select')
 dial.rotation.x=Math.PI/2
 part(dial,new T.CylinderGeometry(.030,.03,.002,80),glass,0,.009,0)
 const knurl=new T.InstancedMesh(new T.BoxGeometry(.0005,.011,.00054),metal,144)
 for(let i=0;i<knurl.count;i++){
  const a=i*2*Math.PI/knurl.count
  knurl.setMatrixAt(i,new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(.39)).setPosition(.032*Math.sin(a),0,.032*Math.cos(a)))
 }
 dial.add(knurl)
 for(const r of [.025,.0308]){
  const lip=part(dial,new T.TorusGeometry(r,.0006,8,84),satin,0,.0102,0)
  lip.rotation.x=Math.PI/2
 }
 const emblem=canvasMap(512,192,c=>{
  c.transform(1,0,-.43,1,94,0)
  for(let i=0;i<3;i++){
   c.fillStyle=['#5cbbff','#2449bd','#fa2445'][i];c.fillRect(i*55,22,50,148)
  }
  c.fillStyle='#f5f7fa';c.font='900 203px Arial';c.fillText('M',159,170,243)
 })
 const logo=part(dial,new T.PlaneGeometry(.037,.014),new T.MeshBasicMaterial({map:emblem,transparent:true,depthWrite:false}),0,.0104,0)
 logo.rotation.x=-Math.PI/2
 const volume=roller(consoleTop,.036,-.013,.007,.006,.023)
 mark(consoleTop,'VOL',.036,-.024,.004,.014,.005)
 for(const [i,k] of ['Quieter','Louder'].entries())cap(consoleTop,k,i?'›':'‹',.006+i*.06,-.013,.025,.023,.0035)
 bind(volume,'Play')
 for(const [i,k] of ['Setup','Mode','Hybrid'].entries()){
  const x=.005+i*.031
  cap(consoleTop,k,['SETUP','M MODE','M HYBRID'][i],x,-.056,.029,.037,.0036)
  plate(consoleTop,x,-.066,.0069,.016,.00085,.00045,.0001,scarlet)
 }
 plate(consoleTop,.007,-.103,.002,.089,.011,.002,.001,metal)
 plate(consoleTop,.007,-.103,.003,.084,.008,.002,.001,black)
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
 const hide=car.getObjectByName('Driver').children.find(o=>o.material.name==='Leather').material
 for(const side of [-1,1]){
  const panel=side===1?door:car.getObjectByName('FrontRight')
  const mountPoint=panel.worldToLocal(V(.744*side,.834,0))
  const insert=mount(panel,...mountPoint.toArray(),0,-Math.PI-side*(Math.PI/2+.073))
  const pad=bezel(insert,[[-.096,.057],[-.058,.057],[.116,-.031],[.11,-.039],[-.096,-.046]].map(([x,y])=>[x*side,y]),-.028,.032,hide,.012)
  const p=pad.geometry.attributes.position,uv=[]
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)*5,p.getY(i)*5)
  pad.geometry.setAttribute('uv1',new T.Float32BufferAttribute(uv,2))
  pad.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(3*p.count).fill(1),3))
  const thread=new T.InstancedMesh(new T.BoxGeometry(.0033,.0006,.0006),metal,34)
  for(let i=0;i<thread.count;i++){
   thread.setMatrixAt(i,new T.Matrix4().makeRotationZ(-side*.468).setPosition(side*(-.06+i*.00465),.05-i*.00235,.0327))
  }
  pad.add(thread)
 }
 const windows=mount(door,...door.worldToLocal(V(.726,.786,.119)).toArray(),1.5)
 plate(windows,0,.032,-.005,.065,.162,.011,.005,glass)
 const mirror=part(windows,new T.TorusGeometry(.022,.001,8,64),satin,0,.071,.002)
 for(const [i,action] of ['Up','Right','Down','Left'].entries()){
  const a=i*Math.PI/2
  key(mirror,'Mirror'+action,['▲','▶','▼','◀'][i],.015*Math.sin(a),.015*Math.cos(a),.012,.012,black,.002)
 }
 key(mirror,'MirrorSide','L R',0,0,.016,.015,metal,.002)
 const rear=mount(car,0,.67,-.344,.28)
 plate(rear,0,0,-.009,.206,.089,.022,.01,satin)
 plate(rear,0,0,.001,.202,.085,.008,.004,glass)
 const temps=canvasMap(768,128,()=>{})
 part(rear,new T.PlaneGeometry(.178,.03),new T.MeshBasicMaterial({map:temps,toneMapped:false}),0,.011,.0053)
 for(const side of [-1,1]){
  for(const sign of [-1,1]){
   const action='Back'+(side<0?'Left':'Right')+(sign<0?'Cool':'Warm')
   key(rear,action,sign<0?'−':'+',side*.048+sign*.022,-.021,.04,.018,black,.007)
  }
 }
 let climate=''

 for(let i=0;i<4;i++)key(windows,'Window'+doors[i], '▱',(i%2-.5)*.027,.02-Math.floor(i/2)*.04,.025,.036)
 for(const side of [-1,1]){
  const leftSide=side===1,k=leftSide?'M1':'M2'
  const m=wheel.children.find(o=>o.material?.name===k)
  bind(m,k)
  const face=mount(m,side*.088,.023,.024,.58,-side*.37)
  plate(face,0,0,0,.024,.012,.002,.001,scarlet)
  mark(face,k,0,0,.0012,.018,.012)
  const paddle=mount(wheel,side*.123,.022,.04,.31,-side*.11)
  const blade=bind(bezel(paddle,[[-.012,-.034],[.014,-.029],[.017,.029],[.006,.045],[-.014,.043]],0,.003,metal,.006),leftSide?'Down':'Up')
  plate(blade,.001,.024,.003,.022,.035,.002,.001,black)
  mark(blade,leftSide?'−':'+',0,.028,.0042,.018,.015,'#ff4c47')
  const buttons=mount(wheel,side*.11,-.016,-.032,.49,-side*.36)
  buttons.scale.set(1.11,1.23,1)
  const faceOutline=[[-.032,.016],[.023,.02],[.033,.014],[.031,-.011],[.021,-.019],[-.031,-.015]].map(([x,y])=>[x*side,y])
  bezel(buttons,faceOutline,-.005,.004,satin,.004)
  bezel(buttons,faceOutline.map(([x,y])=>[x*.94,y*.87]),-.001,.002,glass,.003)
  const cx=side*.006
  part(buttons,new T.TorusGeometry(.009,.00065,8,48),satin,cx,0,.002)
  if(leftSide){
   cap(buttons,'Faster','+',cx,.004,.015,.007,.002)
   cap(buttons,'Slower','−',cx,-.004,.015,.007,.002)
   cap(buttons,'Cruise','ACC',-.018,.007,.016,.009,.002)
   cap(buttons,'Pilot','AP',-.018,-.006,.016,.009,.002)
   cap(buttons,'Gap','GAP',cx,-.012,.019,.006,.002)
  }else{
   const scroll=roller(buttons,cx,0,.003,.005,.013)
   bind(scroll,'Play')
   cap(buttons,'Louder','+',.018,.007,.016,.01,.002)
   cap(buttons,'Quieter','−',.018,-.006,.016,.009,.002)
   cap(buttons,'Next','›',-.021,0,.01,.014,.002)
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
  const state=[s.seated,...s.rearTemp].join()
  if(state!==climate){
   const c=temps.image.getContext('2d')
   c.fillStyle='#030608';c.fillRect(0,0,768,128)
   c.textAlign='center';c.font='bold 82px Arial'
   if(s.seated)for(const [i,t] of s.rearTemp.entries()){
    c.fillStyle='#ecf4ff';c.fillText(t+'°',176+i*416,89)
    c.fillStyle='#437fff';c.fillRect(62+i*416,111,111,5)
    c.fillStyle='#d52839';c.fillRect(174+i*416,111,111,5)
   }
   temps.needsUpdate=true;climate=state
  }
  if(previous!==last&&(last==='Next'||last==='Prev'))dialAngle+=last==='Next'?.4:-.4
  parkLED.material.emissive.setHex(s.park&&s.seated?0xff132c:0)
  previous=last
  dial.rotation.y=T.MathUtils.lerp(dial.rotation.y,dialAngle,.31)
  lever.rotation.x=T.MathUtils.lerp(lever.rotation.x,s.gear==='R'?-.24:'DM'.includes(s.gear)?.24:0,.24)
  for(const [o,k,home] of keys){
   o.position.copy(home)
   if(k==='Play'&&(last==='Louder'||last==='Quieter'))o.rotateY(last==='Louder'?.048:-.048)
   if(last===k){
    if(k==='Select'||k==='Play')o.position.z-=.002
    else if(k==='M1'||k==='M2')o.position.z+=.003
    else o.translateZ(-.0018)
   }
   const active=k==='Pilot'&&s.pilot||k==='Cruise'&&s.cruise||k==='MirrorSide'&&s.mirrorSide||k==='Start'&&s.ready||k===s.gear||k==='Park'&&s.park||k==='Hazard'&&s.signal===3||k==='High'&&s.high
   const label=o.children[0]?.material
   if(label?.map&&k!=='Hazard')label.color.set(active&&k!=='Start'?0xff464a:s.ready||s.seated?0xf5faff:0x6e747e)
  }
 }
}
