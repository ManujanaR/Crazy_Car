import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {doors} from './physics.mjs'
import {canvasMap} from './track.js'
import {icon} from './icons.js'
import {colors} from './cabin.js'
const V=(...v)=>new T.Vector3(...v)
export function controls(car,s,targets){
 const wheel=car.getObjectByName('Steering'),keys=[]
 const trim=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const satin=trim(0x8d9196,.89,.27),black=trim(0x080a0e,.19,.33)
 const glass=new T.MeshPhysicalMaterial({color:0x06080d,metalness:.12,roughness:.155,clearcoat:1,clearcoatRoughness:.065})
 // Even daylight would turn polished black glass grey.
 const keyBlack=glass.clone();keyBlack.clearcoat=0;keyBlack.specularIntensity=.22;keyBlack.roughness=.34
 const soft=trim(0x16171a,.05,.56),hollow=trim(0x010102,0,.95),silver=trim(0x84888c,.9,.36)
 glass.userData.gloss=.42;keyBlack.userData.gloss=.4;black.userData.gloss=.8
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
   if(typeof label==='function')return label(c)
   if(label[0]==='@')return icon(c,label.slice(1),128,64,112,color)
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
 // Labels printed on one flat glass surface, with an invisible switch beneath each.
 const clear=new T.MeshBasicMaterial({visible:false})
 function print(parent,k,label,x,y,w,h,z=.0052,size=1,color){
  const o=bind(part(parent,new T.PlaneGeometry(w,h),clear,x,y,z),k)
  if(label)mark(o,label,0,0,.0002,h*2*size,h*size,color)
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
 const metal=trim(0x393c43,.85,.25),scarlet=trim(0x8c0b12,.21,.3)
 const consoleTop=mount(car,0,.757,.216,Math.PI/2)
 // Gloss black housing. The finger pad sits behind the panel, as in photos of the production car.
 bezel(consoleTop,[[-.106,.128],[.106,.128],[.118,.1],[.121,-.11],[.098,-.148],[-.098,-.148],[-.121,-.11],[-.118,.1]],-.036,.034,glass,.012)
 const panel=[[-.094,.113],[.094,.113],[.101,.1],[.101,-.036],[.068,-.083],[-.072,-.083],[-.096,-.062],[-.101,.1]]
 const grown=(points,d)=>points.map(([x,y])=>[x+Math.sign(x)*d,y+Math.sign(y)*d])
 bezel(consoleTop,grown(panel,.0013),-.003,.0036,silver,.007)
 bezel(consoleTop,panel,-.003,.004,glass,.007)
 // Shift bay on the driver's side: start button, lever in a hollow, gear window, then separate brake and hold keys.
 const bay=[[-.095,.108],[-.025,.108],[-.025,-.077],[-.071,-.077],[-.095,-.057]]
 bezel(consoleTop,grown(bay,.0007),.001,.0012,silver,.004)
 bezel(consoleTop,bay,.0014,.0012,hollow,.004)
 const start=bezel(consoleTop,[[-.091,.104],[-.029,.104],[-.029,.077],[-.091,.077]],.0026,.0042,scarlet,.004)
 bind(start,'Start');mark(start,'START\nSTOP',-.06,.0905,.0076,.036,.019)
 const lever=bind(part(consoleTop,new T.BoxGeometry(.06,.034,.004),clear,-.06,.049,.022),'P')
 // A wide leaning lever with a bright edge along its crown.
 const side=new T.Shape();for(const [y,z] of [[.012,-.02],[.0135,-.006],[.0095,-.001],[.004,-.001],[-.014,-.013],[-.0155,-.02]])side.lineTo(y,z)
 const stick=part(lever,new T.ExtrudeGeometry(side,{depth:.05,bevelThickness:.003,bevelSize:.0022,bevelSegments:4}),glass,0,0,0);stick.matrixAutoUpdate=false
 stick.matrix.makeBasis(V(0,1,0),V(0,0,1),V(1,0,0)).setPosition(-.025,0,0)
 plate(lever,0,.0112,.0002,.046,.0034,.0016,.0008,trim(0xdfe4e8,1,.14)).rotation.x=-.55
 bezel(consoleTop,[[-.0925,.0265],[-.0275,.0265],[-.0275,-.0155],[-.0925,-.0155]],.0026,.0008,glass,.002)
 const letters={}
 for(const [i,[k,label]] of [['R','R'],['N','N'],['D','D/S']].entries()){
  // Printed letters light up. The lever above them does the shifting.
  const pad=print(consoleTop,k,label,-.058+(i===2?.004:0),.0165-i*.0125,.022,.0115,.0045,i===2?.82:.72)
  letters[k]=pad.children[0]
  if(i<2)plate(consoleTop,-.058,.0103-i*.0125,.0042,.0011,.0011,.0003,.0001,silver)
  plate(consoleTop,-.08,.0165-i*.0125,.0042,.007,.0007,.0003,.0001,metal)
 }
 print(consoleTop,'M','',-.036,-.0085,.014,.012,.0045)
 const brake=bind(bezel(consoleTop,[[-.0925,-.0175],[-.0275,-.0175],[-.0275,-.0425],[-.0925,-.0425]],.0026,.0016,glass,.002),'Park')
 mark(brake,'(P)',-.06,-.0315,.0049,.036,.016)
 const hold=bind(bezel(consoleTop,[[-.0925,-.0445],[-.0275,-.0445],[-.0275,-.0745],[-.0705,-.0745],[-.0925,-.0565]],.0026,.0016,glass,.003),'Hold')
 mark(hold,'AUTO H',-.055,-.0585,.0049,.034,.0165)
 const parkLED=plate(consoleTop,-.06,-.0212,.0049,.011,.0016,.0005,.0002,trim(0x320409,.1,.25))
 // Everything else is printed on the single glass panel around the dial.
 for(const [i,[k,label]] of [['OpenMusic','MEDIA'],['OpenPhone','TEL'],['OpenMap','NAV']].entries()){
  print(consoleTop,k,label,-.008+i*.0275,.105,.025,.012,.0018,[.88,.58,.6][i])
  if(i)plate(consoleTop,-.021+i*.0275,.1035,.0014,.0005,.006,.0003,.0001,metal)
 }
 print(consoleTop,'Home','@home',-.008,.0865,.022,.0125,.0018,.8)
 const dial=bind(part(consoleTop,new T.CylinderGeometry(.032,.032,.015,96),satin,.049,.052,.012),'Select')
 dial.rotation.x=Math.PI/2
 part(dial,new T.CylinderGeometry(.0296,.03,.002,80),glass,0,.0078,0)
 const knurl=new T.InstancedMesh(new T.BoxGeometry(.0005,.01,.00054),metal,144)
 for(let i=0;i<knurl.count;i++){
  const a=i*2*Math.PI/knurl.count
  knurl.setMatrixAt(i,new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(.39)).setPosition(.032*Math.sin(a),0,.032*Math.cos(a)))
 }
 dial.add(knurl)
 part(dial,new T.TorusGeometry(.0306,.0013,10,96),trim(0xdfe4e8,1,.12),0,.0082,0).rotation.x=Math.PI/2
 // Plain silver outline, as on the production controller.
 const emblem=canvasMap(512,512,c=>{
  c.strokeStyle='#dfe3e7';c.lineWidth=7;c.lineJoin='round'
  c.save();c.transform(1,0,-.36,1,92,0)
  for(let i=0;i<3;i++)c.strokeRect(74+i*46,192,34,128)
  c.beginPath();for(const [x,y] of [[218,320],[218,192],[262,192],[302,258],[342,192],[386,192],[386,320],[346,320],[346,254],[302,316],[258,254],[258,320]])c.lineTo(x,y)
  c.closePath();c.stroke();c.restore()
  for(let i=0;i<4;i++){c.save();c.translate(256,256);c.rotate(i*Math.PI/2);c.beginPath();c.moveTo(-15,-196);c.lineTo(0,-212);c.lineTo(15,-196);c.stroke();c.restore()}
 })
 emblem.anisotropy=8
 const logo=part(dial,new T.PlaneGeometry(.056,.056),new T.MeshBasicMaterial({map:emblem,transparent:true,depthWrite:false}),0,.009,0)
 logo.rotation.x=-Math.PI/2
 plate(consoleTop,.074,-.009,.0012,.025,.026,.0008,.0004,hollow)
 for(const side of [-1,1])bezel(consoleTop,[[.074+side*.0125,.0075],[.074+side*.0145,-.009],[.074+side*.0125,-.0255]],.0012,.0006,silver,.0006)
 const volume=roller(consoleTop,.074,-.008,.0025,.0078,.021)
 bind(volume,'Play')
 mark(consoleTop,c=>{
  c.fillStyle='#eef7ff';c.textAlign='center';c.textBaseline='middle';c.font='600 72px Arial,sans-serif';c.fillText('VOL |',84,66)
  c.strokeStyle='#eef7ff';c.lineWidth=6;c.lineJoin='round';c.beginPath();for(const [x,y] of [[176,52],[192,52],[214,34],[214,94],[192,76],[176,76]])c.lineTo(x,y);c.closePath();c.moveTo(168,100);c.lineTo(232,28);c.stroke()
 },.072,.0125,.0018,.024,.011)
 print(consoleTop,'Louder','',.074,.0015,.024,.009,.0125);print(consoleTop,'Quieter','',.074,-.0175,.024,.009,.0125)
 print(consoleTop,'Prev','@prev',.063,-.033,.018,.01,.0018,.72);print(consoleTop,'Next','@next',.085,-.033,.018,.01,.0018,.72)
 plate(consoleTop,.074,-.033,.0014,.0007,.006,.0004,.0002,silver)
 for(const [k,label,x,y] of [['OpenParking','@park',.004,-.006],['OpenVehicle',c=>{
  icon(c,'car',128,48,84,'#eef7ff',7);c.strokeStyle='#eef7ff';c.lineWidth=6
  for(const x of [104,140]){c.beginPath();c.moveTo(x+10,94);c.quadraticCurveTo(x-10,102,x+4,110);c.quadraticCurveTo(x+16,118,x-6,124);c.stroke()}
 },.004,-.031],['Hybrid','M HYBRID',.041,-.031],['Setup','SETUP',.004,-.0555],['Mode','M MODE',.041,-.0555]]){
  print(consoleTop,k,label,x,y,.033,.0155,.0018,label==='SETUP'?.66:label[0]==='M'?.9:.9)
  // Curved red marks under the M keys.
  if(k!=='OpenParking')mark(consoleTop,c=>{
   c.strokeStyle='#f0182d';c.lineWidth=17;c.lineCap='round';c.beginPath();c.moveTo(14,38);c.quadraticCurveTo(22,68,48,68);c.lineTo(208,68);c.quadraticCurveTo(234,68,242,38);c.stroke()
  },x,y-.0088,.0018,.0225,.0065)
 }
 for(const y of [-.018,-.043])for(const x of [.004,.041])if(x<.04||y<-.03)plate(consoleTop,x,y-.0015,.0014,.0065,.0009,.0004,.0002,silver)
 // Finger pad on the housing behind the panel.
 const pad=[[-.036,-.0945],[.058,-.0945],[.05,-.117],[.036,-.127],[-.012,-.127],[-.027,-.117]]
 bezel(consoleTop,pad.map(([x,y])=>[.011+(x-.011)*1.018,-.111+(y+.111)*1.05]),-.0014,.0004,silver,.005)
 bezel(consoleTop,pad,-.0012,.0006,glass,.005)
 // Gloss black tray surround with openings for both cups and the phone mat.
 const around=new T.Shape(),ring=new T.Group();car.add(ring);ring.position.y=.6716;ring.rotation.x=-Math.PI/2
 around.moveTo(-.104,-.372);around.lineTo(.104,-.372);around.lineTo(.104,-.598);around.lineTo(-.104,-.598);around.closePath()
 for(const x of [-.045,.045]){const h=new T.Path();h.absarc(x,-.42,.0432,0,Math.PI*2);around.holes.push(h)}
 const mat=new T.Path();[[-.0905,.0465],[-.0675,.069],[.0675,.069],[.0905,.0465],[.0905,-.0465],[.0675,-.069],[-.0675,-.069],[-.0905,-.0465]].forEach(([x,y],i)=>mat[i?'lineTo':'moveTo'](x,y*.94-.531));mat.closePath();around.holes.push(mat)
 part(ring,new T.ShapeGeometry(around,40),glass,0,0,0)
 const line=new T.CatmullRomCurve3([[-.034,-.4605],[.034,-.4605],[.014,-.445],[-.014,-.445]].map(([x,y])=>V(x,y,.0004)),true,'catmullrom',.05)
 part(ring,new T.TubeGeometry(line,60,.0005,5,true),silver,0,0,0)
 // Roof console: two map lamps, ambient lights, airbag sign, emergency call and reading light switches.
 const lens=canvasMap(256,512,c=>{
  // Three nested ribbed bands turn a corner next to the ambient light, in a clear cover with a hot spot over the bulb.
  c.fillStyle='rgba(120,100,84,.22)';c.beginPath();for(const [x,y] of [[256,0],[52,82],[8,130],[8,512],[256,512]])c.lineTo(x,y);c.fill()
  for(let i=0;i<3;i++){
   const x=22+i*74,y=104+i*66;c.save();c.beginPath();for(const [X,Y] of [[256,y-92+i*8],[x+20,y],[x,y+34],[x,512],[x+56,512],[x+56,y+60],[x+68,y+42],[256,y-44+i*8]])c.lineTo(X,Y);c.closePath();c.clip()
   const g=c.createRadialGradient(150,380,10,150,380,330);g.addColorStop(0,'#ffffff');g.addColorStop(.3,'#f1dcc0');g.addColorStop(1,'#a98663')
   c.fillStyle=g;c.fillRect(0,0,256,512);c.lineWidth=2.5;for(let k=-256;k<620;k+=8){c.strokeStyle='#7a563a90';c.beginPath();c.moveTo(0,k);c.lineTo(256,k+70);c.stroke();c.strokeStyle='#ffffff70';c.beginPath();c.moveTo(0,k+3);c.lineTo(256,k+73);c.stroke()}
   c.strokeStyle='#fffaf0';c.lineWidth=9;c.lineCap='round';c.setLineDash([1,11]);c.beginPath();c.moveTo(256,y-86+i*8);c.lineTo(x+22,y+6);c.lineTo(x+6,y+36);c.lineTo(x+6,512);c.stroke();c.restore()
  }
  const h=c.createRadialGradient(150,390,0,150,390,120);h.addColorStop(0,'rgba(255,250,238,.95)');h.addColorStop(.35,'rgba(255,232,196,.45)');h.addColorStop(1,'rgba(255,220,170,0)');c.fillStyle=h;c.fillRect(0,0,256,512)
 })
 const flare=canvasMap(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,214,160,.75)');g.addColorStop(.25,'rgba(255,190,120,.25)');g.addColorStop(1,'rgba(255,170,90,0)');c.fillStyle=g;c.fillRect(0,0,128,128)}),flares=[]
 const lamp=new T.MeshBasicMaterial({map:lens,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}),lamps=[lamp,lamp.clone()],dots=new T.MeshBasicMaterial({toneMapped:false}),signs=[]
 for(const side of [-1,1]){
  // The lens follows the measured slope of the console glass.
  const g=new T.PlaneGeometry(1,1,6,8),a=g.attributes.position
  for(let i=0;i<a.count;i++){const x=.034+(a.getX(i)+.5)*.05,z=.298-(a.getY(i)+.5)*.112;a.setXYZ(i,side*x,1.3032+(.3-z)*(.045+(x-.03)*1.9),z)}
  g.computeVertexNormals();bind(part(car,g,lamps[+(side<0)],0,0,0),side>0?'ReadingLeft':'ReadingRight')
  const halo=part(car,new T.PlaneGeometry(.2,.2),new T.MeshBasicMaterial({map:flare,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}),side*.06,1.294,.235);halo.rotation.x=Math.PI/2;halo.visible=false;flares[+(side<0)]=halo
  const dot=part(car,new T.SphereGeometry(.0026,14,8),dots,side*.0335,1.3115,.192);dot.scale.set(1.5,.5,1)
 }
 function ceiling(y,z,rise){
  const g=new T.Group(),X=V(-1,0,0),Y=V(0,rise,-1).normalize();g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,X.clone().cross(Y)));g.position.set(0,y,z);car.add(g);return g
 }
 const bar=ceiling(1.3052,.298,.07);bezel(bar,[[-.028,.013],[.028,.013],[.032,-.009],[-.032,-.009]],-.001,.0012,keyBlack,.003)
 signs.push([mark(bar,'PASSENGER\nAIR BAG',-.006,0,.0012,.022,.0095),'#ff7a1c'],[mark(bar,c=>{
  c.strokeStyle=c.fillStyle='#eef7ff';c.lineWidth=9;c.beginPath();c.arc(70,34,14,0,7);c.fill();c.beginPath();c.moveTo(66,54);c.lineTo(76,92);c.lineTo(112,92);c.stroke();c.beginPath();c.arc(104,52,20,0,7);c.stroke();c.beginPath();c.moveTo(40,112);c.lineTo(140,16);c.stroke()
  c.font='700 50px Arial,sans-serif';c.textAlign='left';c.fillText('OFF',150,82)
 },.0165,0,.0012,.019,.0095),'#ff7a1c'])
 const over=ceiling(1.3255,.119,.42);bezel(over,[[-.062,-.028],[-.07,.012],[-.052,.03],[.052,.03],[.07,.012],[.062,-.028]],-.001,.0014,keyBlack,.005)
 const bulb=rays=>c=>{
  c.strokeStyle='#eef7ff';c.lineWidth=8;c.lineJoin='round';c.beginPath();c.moveTo(104,26);c.lineTo(152,26);c.lineTo(172,66);c.lineTo(84,66);c.closePath();c.stroke()
  for(let i=0;i<rays;i++){const x=128+(i-(rays-1)/2)*26;c.beginPath();c.moveTo(x,82);c.lineTo(x+(x-128)*.3,108);c.stroke()}
 }
 for(const [k,x] of [['ReadingLeft',-.042],['ReadingRight',.042]])signs.push([print(over,k,bulb(3),x,-.012,.04,.03,.0012,.433).children[0],'#eef2f6'])
 signs.push([mark(over,c=>{c.fillStyle='#fff';c.font='700 74px Arial,sans-serif';c.textBaseline='middle';c.textAlign='center';c.fillText('SOS',92,66);icon(c,'phone',208,64,70,'#fff',7)},.027,.01,.0012,.024,.012),'#ff3b45'])
 part(over,new T.TorusGeometry(.0042,.0004,8,32),metal,0,.012,.0008)
 for(const x of [-.0085,.0085])plate(over,x,.011,.0006,.0004,.024,.0002,.0001,metal)
 const belt=mount(car,.173,.652,-.157,1.28)
 key(belt,'Belt','PRESS',0,0,.041,.025,trim(0xcc1632,.12,.56))
 // Invisible switches follow the five markings across the curved interaction bar.
 for(const [i,k] of ['FanDown','FanUp','Max','Hazard','RearHeat','FanDown','FanUp'].entries()){
  const x=[.107,.077,.038,.002,-.034,-.074,-.104][i]
  const pad=mount(car,x,.867,.504+x*.16,.22)
  bind(part(pad,new T.PlaneGeometry(i%5<2?.03:.034,.031),clear,0,0,0),k)
 }
 // Light switches are printed inside the blue strip, which the cabin draws.
 for(const [k,x] of [['Dim',.695],['High',.66],['Lights',.622],['Fog',.584]]){
  const pad=mount(car,x,.901,.578+(.718-x)*.08,.1)
  bind(part(pad,new T.PlaneGeometry(.035,.026),clear,0,0,0),k)
 }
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
// Switch panels sit on measured points of the door grip: z leaves the surface, y points forward.
 function surface(panel,at,normal){
  const g=new T.Group(),z=V(...normal).normalize(),x=V(-1,0,0).addScaledVector(z,z.x).normalize()
  g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z))
  g.position.copy(panel.worldToLocal(V(...at)));panel.add(g);return g
 }
 // Pull the front edge up to close a window, push it down to open.
 const rockers=[]
 function rocker(grip,id,x,y,rear=false){
  plate(grip,x,y+.0145,.0012,.0178,.013,.0012,.0005,hollow)
  const body=plate(grip,x,y,.0022,.0178,.0175,.0042,.0014,soft)
  mark(body,c=>{
   c.fillStyle='#eef2f5';c.beginPath();for(const [x,y] of [[70,84],[82,52],[118,36],[186,36],[186,84]])c.lineTo(x,y)
   c.fill()
  },0,-.001,.0022,.017,.0085)
  rockers.push([body,'Window'+id])
  bind(part(grip,new T.PlaneGeometry(.0185,.0165),clear,x,y+.012,.0062),'Window'+id+'Up').userData.rear=rear
  bind(part(grip,new T.PlaneGeometry(.0185,.0125),clear,x,y-.0035,.0062),'Window'+id+'Down').userData.rear=rear
 }
 const grip=surface(door,[.7465,.7975,.39],[-.11,.955,-.28])
 bezel(grip,[[-.0215,-.08],[-.0215,.046],[-.0135,.071],[.012,.071],[.0215,.055],[.0215,-.08]],-.002,.0026,soft,.004)
 bezel(grip,[[-.0185,.0225],[-.0185,.045],[-.0115,.0665],[.0105,.0665],[.0185,.052],[.0185,.0225]],.0006,.0014,keyBlack,.003)
 const knob=part(grip,new T.CylinderGeometry(.0088,.0094,.0034,48),soft,0,.0445,.0032);knob.rotation.x=Math.PI/2
 part(grip,new T.TorusGeometry(.0094,.0004,8,48),metal,0,.0445,.0026)
 for(const [i,k] of ['Up','Right','Down','Left'].entries()){
  const a=i*Math.PI/2,o=print(grip,'Mirror'+k,'',.0055*Math.sin(a),.0445+.0055*Math.cos(a),.0062,.0062,.0052)
  mark(o,'▲',0,0,.0002,.0052,.0026).rotation.z=-a
 }
 print(grip,'MirrorL','@mirror',-.0123,.0272,.011,.008,.0028,.85);print(grip,'MirrorR','@mirror',.0123,.0272,.011,.008,.0028,.85)
 print(grip,'MirrorReset','@centre',0,.061,.014,.0075,.0028,.85)
 for(const [i,id] of doors.slice(0,4).entries())rocker(grip,id,(i%2-.5)*.0192,-.003-Math.floor(i/2)*.034)
 const child=bind(plate(grip,0,-.0615,.0022,.037,.0145,.003,.0012,soft),'ChildLock');mark(child,'@child',0,0,.0017,.02,.01)
 const own=surface(car.getObjectByName('FrontRight'),[-.745,.7955,.383],[.12,.955,-.27])
 bezel(own,[[-.0135,-.016],[-.0135,.027],[.0135,.027],[.0135,-.016]],-.002,.0026,soft,.003);rocker(own,'FrontRight',0,-.002)
 // Rear passengers have one switch each. The driver's child lock blocks it.
 for(const side of [1,-1]){
  const id=side===1?'RearLeft':'RearRight',key=surface(car.getObjectByName(id),[side*.739,.807,-.563],[-side*.14,.69,-.71])
  bezel(key,[[-.0125,-.0135],[-.0125,.0245],[.0125,.0245],[.0125,-.0135]],-.004,.0046,soft,.003);rocker(key,id,0,-.0015,true)
 }
 // Trunk release, a framed key low on the driver's door.
 const release=surface(door,[.742,.612,.45],[-.45,.66,-.6])
 bezel(release,[[-.0125,-.019],[-.0125,.019],[.0125,.019],[.0125,-.019]],-.003,.0065,soft,.003)
 bezel(release,[[-.0098,-.016],[-.0098,.016],[.0098,.016],[.0098,-.016]],.0036,.0006,hollow,.002)
 mark(bind(plate(release,0,-.0045,.0048,.0176,.02,.003,.0012,soft),'Trunk'),'@trunk',0,0,.0017,.017,.0085)
 const rear=mount(car,0,.67,-.344,.28)
 plate(rear,0,0,-.009,.206,.089,.022,.01,metal)
 plate(rear,0,0,.001,.202,.085,.008,.004,glass)
 const temps=canvasMap(1024,408,()=>{});temps.anisotropy=4
 part(rear,new T.PlaneGeometry(.196,.078),new T.MeshBasicMaterial({map:temps,toneMapped:false}),0,0,.0053)
 for(const side of [-1,1]){
  for(const sign of [-1,1]){
   const action='Back'+(side<0?'Left':'Right')+(sign<0?'Cool':'Warm')
   print(rear,action,'',side*.049+sign*.023,-.006,.044,.03,.006)
  }
 }
 let climate=''

 
 const stalks=[]
 for(const side of [-1,1]){
  const leftSide=side===1,k=leftSide?'M1':'M2'
  const m=wheel.children.find(o=>o.material?.name===k)
  bind(m,k)
  const face=mount(m,side*.088,.023,.024,.58,-side*.37)
  mark(face,c=>{
   c.strokeStyle=c.fillStyle='#fff';c.lineWidth=7;c.beginPath();c.arc(118,66,45,-.35,5.1);c.stroke()
   c.textAlign='center';c.textBaseline='middle';c.font='800 52px Arial, sans-serif';c.fillText('M',118,69);c.font='800 40px Arial, sans-serif';c.fillText(k[1],172,30)
  },0,0,.0052,.036,.018)
  const paddle=mount(wheel,side*.123,.022,.04,.31,-side*.11)
  const blade=bind(bezel(paddle,[[-.012,-.034],[.014,-.029],[.017,.029],[.006,.045],[-.014,.043]],0,.003,black,.006),leftSide?'Down':'Up')
  plate(blade,.001,.024,.003,.022,.035,.002,.001,black)
  mark(blade,c=>{
   c.strokeStyle='#ff3b3f';c.lineWidth=9;c.lineJoin='round';c.beginPath()
   if(leftSide)c.rect(88,48,80,32)
   else for(const [x,y] of [[112,20],[144,20],[144,48],[172,48],[172,80],[144,80],[144,108],[112,108],[112,80],[84,80],[84,48],[112,48]])c.lineTo(x,y)
   c.closePath();c.stroke()
  },0,.031,.0042,.024,.012)
  if(leftSide)mark(blade,'BOOST',.006,.003,.0042,.026,.011,'#e6e9ec').rotation.z=Math.PI/2
  const buttons=mount(wheel,side*.11,-.0145,-.0365,.49,-side*.36)
  buttons.scale.set(1.11,1.23,1)
  const faceOutline=[[-.032,.016],[.023,.02],[.033,.014],[.031,-.011],[.021,-.019],[-.031,-.015]].map(([x,y])=>[x*side,y])
  bezel(buttons,faceOutline.map(([x,y])=>[x*1.09,y*1.16]),-.006,.0045,silver,.005)
  bezel(buttons,faceOutline,-.0015,.0025,keyBlack,.003)
  // Fine gaps between the upper key, the middle and the lower key.
  mark(buttons,c=>{
   c.strokeStyle='#5d6267';c.lineWidth=2;c.lineJoin='round'
   for(const v of [1,-1]){c.beginPath();for(const [x,y] of [[-.68,.93],[-.56,.36],[.62,.36],[.8,.8]])c.lineTo(128+x*side*112,64-y*v*56);c.stroke()}
  },0,0,.0018,.066,.034)
  const cx=side*.004
  const keysOf=leftSide?[['Set','SET',cx,.0142],['Cruise','@cruise',-.0195,0],['Pilot','MODE',cx,-.0142]]:
   [['Quieter','−',-.017,.0115],['Louder','+',.019,.0115],['Voice','@assist',-.0215,0],['OpenMusic','@note',.0195,0],['OpenPhone','@phone',-.015,-.0115],['Voice','@mic',.019,-.0115]]
  for(const [action,label,x,y] of keysOf)print(buttons,action,label,x,y,.015,.0085,.0022,label[0]==='@'?1:.82)
  if(leftSide){
   part(buttons,new T.TorusGeometry(.0092,.0005,8,48),metal,cx,0,.002)
   for(const sign of [1,-1]){
    const half=new T.Shape();half.absarc(0,0,.0088,sign>0?.06:Math.PI+.06,sign>0?Math.PI-.06:2*Math.PI-.06)
    const o=bind(part(buttons,new T.ExtrudeGeometry(half,{depth:.0018,bevelSize:.0002,bevelThickness:.0003,bevelSegments:1}),black,cx,0,.001),sign>0?'Faster':'Slower')
    mark(o,sign>0?'+':'−',0,sign*.0044,.0024,.012,.006)
   }
  }else{
   bind(roller(buttons,cx,0,.0015,.0062,.0105),'Play')
   mark(buttons,'‹',cx-.0095,0,.0023,.01,.005);mark(buttons,'›',cx+.0095,0,.0023,.01,.005)
  }
  // Column stalks. Push the left one up to signal right and down to signal left.
  const stalk=mount(car,.395+side*.045,.885,.43),arm=new T.Group();stalk.add(arm);stalks.push(arm)
  const root=V(0,0,0),tip=V(-side*.068,-.022,.062),shaft=part(arm,new T.CylinderGeometry(.0085,.0062,1,20),soft,0,0,0)
  shaft.scale.set(1,tip.length(),.72);shaft.position.copy(root).lerp(tip,.5);shaft.quaternion.setFromUnitVectors(V(0,-1,0),tip.clone().normalize())
  const head=part(arm,new RoundedBoxGeometry(.03,.019,.013,3,.005),soft,...tip.toArray())
  part(arm,new RoundedBoxGeometry(.0022,.0194,.0134,2,.001),silver,tip.x+side*.0165,tip.y,tip.z)
  if(leftSide){
   mark(head,'◁ ▷',0,0,.0068,.02,.01)
   bind(part(arm,new T.PlaneGeometry(.045,.016),clear,tip.x,tip.y+.008,tip.z+.008),'Right')
   bind(part(arm,new T.PlaneGeometry(.045,.016),clear,tip.x,tip.y-.008,tip.z+.008),'Left')
  }else{
   mark(head,'@wiper',0,0,.0068,.022,.011)
   bind(part(arm,new T.PlaneGeometry(.045,.03),clear,tip.x,tip.y,tip.z+.008),'Wiper')
  }
 }
 let dialAngle=0,previous=''
 return last=>{
  const state=[s.seated,...s.rearTemp].join()
  if(state!==climate){
   const c=temps.image.getContext('2d')
   c.fillStyle='#030406';c.fillRect(0,0,1024,408);c.textAlign='center'
   if(s.seated)for(const [i,t] of s.rearTemp.entries()){
    const x=256+i*512
    for(const [k,at,color] of [['seat',-128,'#ff5a3c'],['vent',128,'#5bb2ff']]){
     c.strokeStyle='#5b6067';c.lineWidth=5;c.beginPath();c.arc(x+at,78,56,0,7);c.stroke()
     icon(c,k,x+at,78,62,'#eef2f6');c.fillStyle=color;c.fillRect(x+at-24,146,48,6)
    }
    c.fillStyle='#f4f7fa';c.font='500 84px Arial, sans-serif';c.fillText(t.toFixed(1)+'°',x,264)
    c.font='500 70px Arial, sans-serif';c.fillStyle='#5bb2ff';c.fillText('−',x-172,258);c.fillStyle='#ff5a3c';c.fillText('+',x+172,258)
    c.fillStyle='#aab1b8';c.font='500 40px Arial, sans-serif';c.fillText(i?'MAN':'AUTO',x,356)
   }
   temps.needsUpdate=true;climate=state
  }
  if(previous!==last&&(last==='Next'||last==='Prev'))dialAngle+=last==='Next'?.4:-.4
  for(const [k,o] of Object.entries(letters))o.material.color.set(!s.seated?'#39404a':s.gear===k||k==='D'&&s.gear==='M'?'#ff4a45':'#aeb8c4')
  parkLED.material.emissive.setHex(s.park&&s.seated?0xff132c:0)
  previous=last
  // Map lamps come on with the switch or an open door. At night the ambient lights and symbols glow.
  const open=doors.slice(0,4).some(k=>s.panels[k]),level=s.seated&&s.damage.burn<.15?s.brightness/3:0
  for(const [i,m] of lamps.entries()){
   const lit=open||s.reading[i];flares[i].visible=lit
   if(lit)m.color.setRGB(1.25,1.02,.74);else m.color.set(colors[s.ambient]).lerp(new T.Color(0x8a8f98),.6).multiplyScalar(s.night?.07*level:0).addScalar(s.night?.004:.03)
  }
  dots.color.set(colors[s.ambient]).multiplyScalar(level*(s.night?1.7:.8)+.01)
  for(const [o,color] of signs)o.material.color.set(color).multiplyScalar(s.seated?s.night?.95:.8:.12)
  dial.rotation.y=T.MathUtils.lerp(dial.rotation.y,dialAngle,.31)
  lever.rotation.x=T.MathUtils.lerp(lever.rotation.x,s.gear==='R'?-.2:'DM'.includes(s.gear)?.2:0,.24)
  for(const [o,id] of rockers)o.rotation.x=T.MathUtils.lerp(o.rotation.x,last===id+'Up'?.2:last===id+'Down'?-.2:.05,.4)
  stalks[1].rotation.z=T.MathUtils.lerp(stalks[1].rotation.z,last==='Right'?-.16:last==='Left'?.16:0,.35)
  stalks[0].rotation.z=T.MathUtils.lerp(stalks[0].rotation.z,last==='Wiper'?.12:0,.35)
  for(const [o,k,home] of keys){
   o.position.copy(home)
   if(k==='Play'&&(last==='Louder'||last==='Quieter'))o.rotateY(last==='Louder'?.048:-.048)
   if(last===k){
    if(k==='Select'||k==='Play')o.position.z-=.002
    else if(k==='M1'||k==='M2')o.position.z+=.003
    else o.translateZ(-.0018)
   }
   const active=k==='Pilot'&&s.pilot||k==='Cruise'&&s.cruise||k==='MirrorL'&&!s.mirrorSide||k==='MirrorR'&&s.mirrorSide||k==='ChildLock'&&s.childLock||k==='Start'&&s.ready||k===s.gear||k==='Hazard'&&s.signal===3||k==='High'&&s.high||k==='Fog'&&s.fog||k==='Lights'&&s.lights
   const label=o.children[0]?.material
   if(label?.map&&k!=='Hazard')label.color.set(active&&k!=='Start'?0xff464a:s.ready||s.seated?0xf5faff:0x6e747e)
  }
 }
}
