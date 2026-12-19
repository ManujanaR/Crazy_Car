import {cabin,colors} from './cabin.js'
import {optics} from './optics.js'
import {controls} from './controls.js'
import * as T from 'three'
import {course,doors,gear,lit,modes,power,speed,shut} from './physics.mjs'
import {canvasMap} from './track.js'
const V=(...v)=>new T.Vector3(...v)
const lights=['Off','Auto','On'],wipers=['Off','Intermittent','Low','High']
export function cockpit(car,s,act){
 const find=k=>car.getObjectByName(k)
 const targets=[],wheels=[],panes=[],blades=[]
 const steering=find('Steering'),axis=V(0,-.36,.93).normalize()
 const throttle=find('Throttle'),brake=find('Brake')
 for(const id of ['FL','FR','RL','RR']){
  const wheel=find('Wheel'+id);wheel.rotation.order='YXZ';wheels.push(wheel)
  if(id[0]==='F')wheels.push(find('Brake'+id))
 }
 for(const k of doors.slice(0,4)){
  const o=find('Window'+k)
  panes.push({o,home:o.position.clone()})
 }
 function plane(parent,w,h,x,y,z,map){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
  m.position.set(x,y,z);m.rotation.y=Math.PI;parent.add(m)
  return m
 }
 function box(parent,w,h,d,x,y,z,mat){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
  m.position.set(x,y,z);parent.add(m);return m
 }
 const black=new T.MeshStandardMaterial({color:0x10151c,metalness:.6,roughness:.34})
 const switches=controls(car,s,targets),lighting=optics(car,s)
 steering.userData.action='Horn';targets.push(steering)
 throttle.userData.action='Gas';brake.userData.action='Brake';targets.push(throttle,brake)
 function display(x,w){
  const map=canvasMap(2048,684,()=>{}),screen=plane(car,w,.125,x,.997,.58,map)
  screen.geometry=new T.PlaneGeometry(w,.125,18,1)
  const a=screen.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   const u=x-a.getX(i)
   a.setZ(i,.58-(.608-.218*(u-.412)**2+.215*a.getY(i)))
  }
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=8
  return screen
 }
 const cluster=display(.39,.357),media=display(.006,.395)
 media.userData.action='Touch';targets.push(media)
 const hud=plane(car,.172,.049,.394,1.126,.742,canvasMap(512,144,()=>{}))
 hud.material.transparent=true;hud.material.depthWrite=false
 const illuminate=cabin(car,s)
 for(const x of [-.31,.29]){
  const blade=box(car,.52,.013,.017,0,0,0,black);blades.push({x,blade})
 }
 const reverse=plane(car,.37,.115,.006,.996,.538,lighting.back)
 // Mirror only the camera region. The overhead view already has the driver's orientation.
 reverse.geometry.dispose()
 const video=new T.PlaneGeometry(.37,.115,4,1).toNonIndexed()
 const uv=video.attributes.uv
 for(let i=0;i<uv.count;i++)if(Math.floor(i/6)%4<3)uv.setX(i,.75-uv.getX(i))
 reverse.geometry=video;reverse.userData.parkingDisplay=true
 reverse.rotation.set(-.19,Math.PI-.16,0,'YXZ')
 const lines=plane(car,.37,.115,.006,.996,.536,canvasMap(640,216,()=>{}))
 lines.userData.parkingDisplay=true;lines.rotation.copy(reverse.rotation);lines.material.transparent=true
 function reflect(renderer,scene,rig,enabled,inside,eye,economy){
  lines.visible=reverse.visible=inside&&s.gear==='R'
  lighting.reflect(renderer,scene,rig,enabled,inside,eye,economy)
 }
 let page='Home',index=0,transition=-1,accessory=false,mediaKey='',booting=false
 const pages={
  Home:['Circuit','M setup','Music','Apps','Ambient','Climate'],
  Apps:['Circuit','Music','Vehicle','M setup','Climate','Ambient','Parking','Trip'],
  Parking:['P','R','D','Park'],Trip:[],
  Vehicle:['Lights','Wiper','Hazard','High',...doors.slice(0,4).map(k=>'Window'+k)],
  'M setup':['Mode','Hybrid','M1','M2','Save1','Save2','Response','Steering'],
  Climate:['Cool','Warm','Max','FanUp','PassengerCool','PassengerWarm','RearHeat','FanDown'],Ambient:['Color','Dim'],Music:['Play','Quieter','Louder'],Circuit:[]
 }
 function open(id){
  page=id;index=0;transition=s.time
 }
 function menu(k,uv){
  if(!s.seated||s.boot||s.gear==='R')return
  const wake=!s.ready&&!accessory
  accessory=true;mediaKey=''
  if(wake&&k==='Touch')return open('Home')
  const items=pages[page]
  if(k==='Setup')return open('M setup')
  if(k==='Home')return open('Home')
  if(k==='Touch'){
   if(uv.y<.18){
    const action=['Cool','Warm','Climate','Home','Fan','PassengerCool','PassengerWarm'][Math.min(6,Math.floor(uv.x*7))]
    if(pages[action])open(action);else act(action)
    return
   }
   if(uv.y>.85||!items.length)return open('Home')
   if(page==='Home'){
    const x=uv.x*960,y=(1-uv.y)*320
    index=x<84?(y<119?3:y<190?4:5):x<556?0:y<155?1:2
   }else if(page==='Vehicle'){
    index=(uv.x>.5?4:0)+Math.max(0,Math.min(3,Math.floor((.85-uv.y)/.1675)))
   }else{
    const cols=items.length<=3?3:4
    index=Math.min(cols-1,Math.floor(uv.x*cols))+(items.length>3&&uv.y<.515?cols:0)
   }
  }
  if(k==='Prev'||k==='Next'||k==='Select'&&!items.length){
   if(!items.length)return open('Home')
   index=(index+(k==='Next'?1:-1)+items.length)%items.length
   return
  }
  const item=items[index]
  if(!item)return
  if(pages[item])open(item);else act(item)
 }
 function paint(screen,draw,clear=false){
  const map=screen.material.map,c=map.image.getContext('2d')
  c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height)
  if(!clear)c.scale(c.canvas.width/960,c.canvas.height/320)
  if(!clear){c.fillStyle='#03070c';c.fillRect(0,0,960,320)}
  const label=(text,x,y,size,color='white')=>{
   c.fillStyle=color;c.font='500 '+size+'px Arial, sans-serif';c.textAlign='center';c.fillText(text,x,y)
  }
  c.save();draw(c,label);c.restore();map.needsUpdate=true
 }
 const blue='#68dfff',red='#ff474e'
 function shape(c,points,fill,stroke,width=2){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function emblem(c,x,y,scale=1){
  c.save();c.translate(x,y);c.scale(scale,scale)
  ;['#6fcfff','#1756d7','#f12b42'].forEach((color,i)=>{
   const a=i*13;shape(c,[[a,0],[a+16,-32],[a+28,-32],[a+12,0]],color)
  })
  c.fillStyle='white';c.font='italic 900 44px Arial';c.textAlign='left';c.fillText('M',42,0)
  c.restore()
 }
 function vehicle(c,x,y,scale,openings){
  c.save();c.translate(x,y);c.scale(scale,scale)
  const body=c.createLinearGradient(-30,0,30,0)
  for(const [at,col] of [[0,'#627684'],[.18,'#dcecf9'],[.45,'#879eb8'],[.83,'#d5e0f1'],[1,'#3a5771']])body.addColorStop(at,col)
  shape(c,[[-24,-60],[0,-65],[24,-60],[30,-28],[29,55],[22,63],[-22,63],[-29,55],[-30,-28]],body)
  shape(c,[[-26,-30],[0,-34],[26,-30],[21,-9],[-21,-9]],'#081220')
  shape(c,[[-21,23],[21,23],[24,44],[-24,44]],'#091422')
  c.fillStyle=red
  for(const side of [-1,1]){
   c.fillRect(side*17-8,55,16,4)
   for(const rear of [0,1])if(openings[doors[rear*2+(side===1?1:0)]]){
    c.save();c.translate(side*29,-25+rear*33);c.rotate(-side*.88);c.fillRect(-3,0,6,34);c.restore()
   }
  }
  if(openings.Hood)c.fillRect(-20,-54,40,17)
  if(openings.Trunk)c.fillRect(-20,45,40,8)
  c.restore()
 }
 function displays(){
  const blink=Math.floor(s.time*3)%2===0
  hud.visible=s.ready
  if(!s.seated||s.boot||booting&&!s.ready)accessory=false
  if(!s.seated){page='Home';index=0}
  const starting=s.boot>0
  if(starting&&!booting)open('Home')
  booting=starting
  const elapsed=starting?1.7-s.boot:2
  const awake=s.seated&&(s.ready||accessory||starting)
  if(!awake){
   if(mediaKey!=='off'){
    for(const scr of [cluster,media])paint(scr,()=>{})
    mediaKey='off'
   }
   return
  }
  const ahead=course[(s.index+18)%course.length],bearing=Math.atan2(ahead.x-s.x,ahead.z-s.z)-s.yaw
  const nav=Math.cos(bearing)<0?'↶':Math.abs(Math.sin(bearing))<.19?'↑':Math.sin(bearing)>0?'↰':'↱'
  if(s.ready)paint(hud,(c,t)=>{t(speed(s)+'  km/h',150,90,51);t(gear(s),338,90,49,blue);t(nav,437,90,59)},true)
  paint(cluster,(c,t)=>{
   const f=T.MathUtils.smoothstep(elapsed,.08,.88)
   c.save();c.globalAlpha=f
   const bed=c.createLinearGradient(0,33,0,280)
   bed.addColorStop(0,'#030817');bed.addColorStop(.39,'#164778');bed.addColorStop(.92,'#041021')
   shape(c,[[106,147],[169,48],[791,48],[854,147],[786,255],[174,255]],bed)
   for(const side of [-1,1]){
    c.save();c.translate(480,0);c.scale(side,1)
    const edge=302*f+23,col=side<0?'#39c7ff':'#ff1747'
    c.translate(edge-325,0)
    shape(c,[[154,50],[298,50],[359,149],[290,254],[140,254],[185,150]],'#071327bc','#1e3d66',2)
    for(const j of [0,12,22]){
     c.globalAlpha=f*(1-j/39)
     shape(c,[[143+j,46],[284+j,46],[347+j,149],[278+j,258],[145+j,258],[277+j,252],[338+j,149],[280+j,52]],col)
    }
    const pct=starting?Math.sin(Math.PI*T.MathUtils.clamp(elapsed/1.45,0,1)):side<0?speed(s)/260:s.rpm/7200
    for(let i=0;i<=32;i++){
     const x=304+Math.min(i,32-i)*4
     c.globalAlpha=f*(i/32<pct?1:.56)
     c.fillStyle=i/32<pct?col:'#bed7eb';c.fillRect(x,254-i*6.5,i%4?8:20,2.7)
    }
    c.restore()
   }
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.46,1.13)
   t(speed(s),243,164,74);t('km/h',243,202,23,'#b8d6ed')
   t(gear(s),714,160,64);t(s.ice?Math.round(s.rpm)+' rpm':'ePOWER',713,198,24,blue)
   const warning=!shut(s)?'PANEL OPEN':!s.belt?'SEAT BELT':s.slip>.6?'DSC':s.park?'(P)':''
   if(Math.abs(s.v)<1||!shut(s)){
    vehicle(c,480,158,.9,s.panels)
    t(starting?'M HYBRID':warning||'Drive ready',480,81,24,warning?'#ff8f9e':'white')
   }else{
    const turn=49*s.steer
    for(const side of [1,-1]){
     const x=480+turn+side*18
     shape(c,[[x,91],[x+side*4,91],[480+side*103,235],[480+side*93,235]],'#95ddff')
    }
    vehicle(c,480,193,.54,s.panels)
    t(nav,480+turn,87,40)
    if(warning)t(warning,480,252,21,red)
   }
   t(modes[s.mode].toUpperCase(),353,242,20)
   t(s.ready?'READY':starting?'STARTING':'PARKED',480,288,24,s.ready?'#70efb9':blue)
   t(power[s.hybrid],614,242,21,blue)
   for(const [x,v,color] of [[130,s.charge,blue],[678,s.fuel,'#eef6ff']]){
    c.fillStyle='#24394e';c.fillRect(x,269,152,5)
    c.fillStyle=color;c.fillRect(x,269,v*1.52,5)
   }
   t(Math.round(s.charge)+'%  ⚡',220,303,23,blue);t(Math.round(s.fuel)+'%  FUEL',745,303,22)
   if(lit(s))t(s.high?'HIGH':'AUTO',695,33,20,s.high?blue:'#64ee94')
   if(blink&&(s.signal&1))t('◀',337,37,30,'#53ec94')
   if(blink&&(s.signal&2))t('▶',619,37,30,'#53ec94')
   emblem(c,451,34,.68)
   c.restore()
  })
  // Upload the large centre texture only when its content changes.
  const player=document.getElementById('music')
  const key=[page,index,s.night,s.temp,s.passengerTemp,s.defrost,s.rearHeat,s.fan,s.mode,s.hybrid,s.response,s.steering,s.ambient,s.brightness,s.lights,s.high,s.wiper,s.signal,s.windows.join(),s.park,s.gear,s.ready,player.src,player.paused,Math.floor(Date.now()/60000)].join('|')
  const moving=['Home','Circuit','Trip'].includes(page)&&Math.abs(s.v)>.01
  if(moving||starting||s.time-transition<.26||mediaKey!==key)paint(media,(c,t)=>{
   mediaKey=moving||starting||s.time-transition<.26?'':key
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.83,1.58)
   const bg=c.createLinearGradient(0,0,960,280)
   bg.addColorStop(0,'#07182b');bg.addColorStop(.45,'#133854');bg.addColorStop(1,'#060b17')
   c.fillStyle=bg;c.fillRect(0,0,960,320)
   emblem(c,25,36,.8)
   t(page==='Home'?'BMW  iDrive':'‹   '+page,232,35,27)
   t(s.ready?power[s.hybrid]:'Welcome',701,35,24,blue)
   t(new Date().toTimeString().slice(0,5),885,35,26)
   c.save();c.globalAlpha*=.25+.75*Math.min(1,(s.time-transition)/.19)
   if(page==='Home'){
    const tile=(i,x,y,w,h)=>{
     c.fillStyle=index===i?'#154672':'#05111fd9';c.fillRect(x,y,w,h)
     if(i===index){c.fillStyle=blue;c.fillRect(x,y,4,h)}
    }
    for(let i=0;i<3;i++){
     tile(3+i,6,48+i*71,72,68)
     t(['▦','◈','❄'][i],42,95+i*71,37,i===1?colors[s.ambient]:blue)
    }
    tile(0,84,48,467,210)
    c.save();c.beginPath();c.rect(90,48,461,210);c.clip()
    const day=!s.night
    if(day){c.fillStyle='#dedde5';c.fillRect(90,48,461,210)}
    c.translate(306,186);c.rotate(s.yaw)
    const scale=.67
    for(const [x,z,w,h] of [[-23,-20,2,74],[-23,-20,17,4],[-21,54,9,1]]){
     c.fillStyle='#35475d';c.fillRect((s.x-x-w)*scale,(s.z-z-h)*scale,w*scale,h*scale)
    }
    c.strokeStyle=day?'#989aaa':'#3e5d78';c.lineWidth=2
    for(const offset of [0,13,-13]){
     c.beginPath()
     for(const p of course)c.lineTo((s.x-p.x-p.nx*offset)*scale,(s.z-p.z-p.nz*offset)*scale)
     c.closePath();c.stroke()
    }
    c.beginPath()
    for(const p of course)c.lineTo((s.x-p.x)*scale,(s.z-p.z)*scale)
    c.closePath();c.lineWidth=13;c.strokeStyle='#356086';c.stroke()
    c.lineWidth=9;c.strokeStyle=day?'#fafaff':'#081929';c.stroke()
    c.lineWidth=4;c.strokeStyle=day?'#206ab0':blue;c.stroke()
    c.restore()
    shape(c,[[306,163],[324,202],[306,196],[288,202]],'#35a5ef','white',3)
    c.fillStyle='#051123df';c.fillRect(101,57,162,41);t('Test circuit',181,87,24);t(nav,501,106,48,day?'#163755':blue)
    tile(1,556,48,398,102);emblem(c,575,115,.86)
    t('M Setup',783,91,30);t(modes[s.mode]+'   /   '+power[s.hybrid],783,127,23,blue)
    tile(2,556,156,398,102);t('♫',609,222,45,blue)
    shape(c,[[935,48],[954,48],[868,258],[849,258]],'#f0184733')
    t('Media',783,197,30);t(player.src?(player.paused?'Paused':'Playing'):'Local audio',783,232,23,blue)
   }
   if(page==='Circuit'){
    c.strokeStyle=blue;c.lineWidth=6;c.beginPath()
    for(const p of course)c.lineTo(568-p.x*.45,213-p.z*.24)
    c.closePath();c.stroke();c.fillStyle=red;c.beginPath();c.arc(568-s.x*.45,213-s.z*.24,10,0,7);c.fill()
    t('Test circuit',160,139,35);t('2.39 km',160,183,27,blue);t(nav,772,154,70)
    t(s.lap.toFixed(1)+' s',772,204,28)
   }
   if(page==='Trip'){
    t('Current lap',200,118,27,blue);t(s.lap.toFixed(1)+' s',200,191,50)
    t('Best lap',480,118,27,blue);t(s.best?s.best.toFixed(1)+' s':'—',480,191,50)
    t('Battery',752,118,27,blue);t(Math.round(s.charge)+'%',752,191,50)
   }
   const items=page==='Home'?[]:pages[page],cols=items.length<=3?3:4
   const labels={PassengerCool:'Right −',PassengerWarm:'Right +',FanUp:'Fan +',FanDown:'Fan −',Max:s.defrost?'MAX  ON':'MAX',RearHeat:s.rearHeat?'Rear  ON':'Rear',Park:'Park brake',Response:['Efficient','Sport','Sport +'][s.response],Steering:s.steering?'Steer S':'Steer C',Cool:'Left −',Warm:'Left +',Lights:lights[s.lights],High:'High beam',Wiper:wipers[s.wiper],Dim:'Level '+s.brightness,Hybrid:power[s.hybrid],Mode:modes[s.mode],Fan:'Fan  '+s.fan,Color:'Colour',Play:'Play / Pause',Quieter:'Volume −',Louder:'Volume +',Circuit:'Navigation',Music:'Media',Save1:'Save M1',Save2:'Save M2',Down:'Shift −',Up:'Shift +'}
   items.forEach((k,i)=>{
    const w=960/cols,h=items.length>3?107:214,x=i%cols*w,y=48+Math.floor(i/cols)*h
    const selected=index===i
    if(page==='Vehicle'){
     const col=Math.floor(i/4)*480,row=49+i%4*53
     const status=[lights[s.lights],wipers[s.wiper],s.signal===3?'On':'Off',s.high?'On':'Off',...s.windows.map(w=>w?'Lowered':'Raised')][i]
     c.fillStyle=selected?'#246ba2':'#04152ae8';c.fillRect(col+6,row,468,50)
     t(['Headlights','Wipers','Hazards','High beam','Front left','Front right','Rear left','Rear right'][i],col+154,row+35,26)
     t(status,col+360,row+35,23,blue)
     return
    }
    if(page==='Apps'){
     const shades=['#2baafa','#f63c67','#4284be','#ac244a','#1883a0','#784cd6','#259984','#3266d3']
     c.fillStyle=shades[i];c.beginPath();c.roundRect(x+w/2-31,y+6,62,60,12);c.fill()
     t(['↗','♫','⚙','M','❄','◈','P','◷'][i],x+w/2,y+52,44)
     t(labels[k]||k,x+w/2,y+95,25,selected?blue:'white')
     if(selected){c.strokeStyle='white';c.lineWidth=2;c.stroke()}
     return
    }
    shape(c,[[x+6,y+5],[x+w-5,y+5],[x+w-5,y+h-5],[x+6,y+h-5]],selected?'#216aa0':'#051328ae')
    if(selected){c.fillStyle=blue;c.fillRect(x+6,y+5,4,h-10)}
    t(labels[k]||k.replace('Window',''),x+w/2,y+h/2+11,31,k==='Color'?colors[s.ambient]:'white')
   })
   c.restore()
   c.fillStyle='#030711';c.fillRect(0,263,960,57)
   ;['−',s.temp+'° +','CLIMATE','⌂','FAN '+s.fan,'−',s.passengerTemp+'° +'].forEach((v,i)=>t(v,(i+.5)*960/7,302,i===3?40:26,i===0||i===5?blue:i===1||i===6?'#ff8994':'white'))
  })
  if(s.gear==='R')paint(lines,(c,t)=>{
   for(const side of [-1,1])for(let i=0;i<24;i++){
    const p=i/24;c.fillStyle=i<6?red:i<14?'#ffdc50':'#72ffb0'
    c.fillRect(240+side*(160-p*101)-s.angle*p*p*244,208-p*153,7,7)
   }
   c.fillStyle='#081421';c.fillRect(477,0,6,216);t('REVERSE',240,27,17);t('TOP VIEW',560,23,14)
  },true)
 }
 function animate(last){
  steering.quaternion.setFromAxisAngle(axis,-s.angle*12)
  throttle.rotation.x=s.gas*.19;brake.rotation.x=-s.brake*.16
  for(const w of wheels){
   if(w.name.includes('F'))w.rotation.y=s.angle
   if(w.name.startsWith('Wheel'))w.rotation.x=s.spin
  }
  panes.forEach(({o,home},i)=>{
   const f=s.glass[i];o.position.copy(home);o.position.y-=.41*f;o.position.x+=(i%2?-1:1)*.105*f;o.visible=f<.995
  })
  switches(last);lighting.animate()
  illuminate()
  const sweep=s.wiper?Math.max(0,Math.sin(s.time*[0,.92,2.5,4.3][s.wiper])):0
  for(const {x,blade} of blades){
   const a=sweep*1.13,dx=.26*Math.cos(a),dy=.26*Math.sin(a)
   blade.position.set(x+.26-dx,1.062+dy*.49,.95-dy*.87-x*x*.21)
   blade.quaternion.setFromUnitVectors(V(1,0,0),V(-dx,dy*.49,-dy*.87).normalize())
  }
  return sweep
 }
 return {animate,displays,reflect,targets,menu,lights,wipers}
}
