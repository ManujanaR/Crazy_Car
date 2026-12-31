import {clock} from './weather.mjs'
import {at,crossings,first} from './course.mjs'
import {cue} from './assist.mjs'
import {settings,field} from './powertrain.mjs'
import {cabin,colors} from './cabin.js'
import {optics} from './optics.js'
import {controls} from './controls.js'
import * as T from 'three'
import {chargeMinutes,driveStatus,doors,gear,lit,modes,power,seatParts,speed,shut} from './physics.mjs'
import {canvasMap} from './track.js'
import {icon} from './icons.js'
import {wipers} from './wipers.js'
const V=(...v)=>new T.Vector3(...v)
const lights=['Off','Auto','On'],wiperModes=['Off','Intermittent','Low','High','Rain sensor']
export function cockpit(car,s,act){
 const find=k=>car.getObjectByName(k)
 const targets=[],wheels=[],panes=[]
 const steering=find('Steering'),axis=V(0,-.36,.93).normalize()
 const throttle=find('Throttle'),brake=find('Brake')
 for(const id of ['FL','FR','RL','RR']){
  const wheel=find('Wheel'+id);wheel.rotation.order='YXZ';wheels.push(wheel)
  if(find('Brake'+id))wheels.push(find('Brake'+id))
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
  const map=canvasMap(2048,684,()=>{},true),screen=plane(car,w,.125,x,.997,.58,map)
  screen.geometry.dispose()
  screen.geometry=new T.PlaneGeometry(w,.125,18,1)
  const a=screen.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   const u=x-a.getX(i)
   a.setZ(i,.58-(.608-.218*(u-.412)**2+.215*a.getY(i)))
  }
  const surround=new T.Mesh(screen.geometry.clone(),black)
  surround.scale.set(1.015,1.076,1);surround.position.z=-.002
  screen.add(surround)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4
  return screen
 }
 const cluster=display(.39,.357),media=display(.006,.395)
 media.userData.action='Touch';targets.push(media)
 const hud=plane(car,.235,.066,.394,1.136,.742,canvasMap(1024,288,()=>{},true))
 hud.material.transparent=true;hud.material.depthWrite=false
 const illuminate=cabin(car,s)
 const wipe=wipers(car,s)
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
  lines.visible=reverse.visible=inside&&s.gear==='R'&&s.mode!==2
  lighting.reflect(renderer,scene,rig,enabled,inside,eye,economy)
 }
 let page='Home',index=0,transition=-1,accessory=false,mediaKey='',booting=false
 const pages={
  Home:['Telemetry','Vehicle','M setup','Music','Climate','Apps','Map'],Phone:[],
  Apps:['Map','Music','Seats','Vehicle','M setup','Climate','Ambient','Parking','Charging','Telemetry'],
  Seats:['SeatHeat','SeatVent','RightHeat','RightVent','WheelHeat','Adjust','Glove','Blind'],Adjust:['SeatSide','Reach','Height','Back','Tilt','Thigh','Width','Lumbar'],Charging:['Flap','Plug'],
  Parking:['AutoPark','Backup','P','R','D','Park'],Trip:[],Telemetry:['Drift Analyzer','Sprints','Trip'],'Drift Analyzer':[],Sprints:[],
  Vehicle:['Lights','Wiper','Hazard','High',...doors.slice(0,4).map(k=>'Window'+k)],
  'M setup':[...Object.keys(settings),'M1','M2'],
  Climate:['Cool','Warm','PassengerCool','PassengerWarm','BackLeftCool','BackLeftWarm','BackRightCool','BackRightWarm','Max','RearHeat','FanDown','FanUp'],Ambient:['Color','Dim'],Music:['Play','Quieter','Louder'],Map:[]
 }
 const dock=['Cool','Warm','Music','Climate','Home','Apps','Map','PassengerCool','PassengerWarm']
 function open(id){
  page=id;index=0;transition=s.time
 }
 function menu(k,uv){
  if(!s.seated||s.boot||s.gear==='R'||s.mode===2)return
  const wake=!s.ready&&!accessory
  accessory=true;mediaKey=''
  if(wake&&k==='Touch')return open('Home')
  const items=pages[page]
  if(k==='Setup')return open('M setup')
  if(k==='Home')return open('Home')
  if(k.startsWith('Open'))return open(k.slice(4))
  if(k==='Touch'){
   if(uv.y<.18){
    const action=dock[Math.min(8,Math.floor(uv.x*9))]
    if(pages[action])open(action);else act(action)
    return
   }
   if(uv.y>.85||!items.length)return open('Home')
   if(page==='Home'){
    const x=uv.x*960,y=(1-uv.y)*320
    index=x<352-(y-48)*.3?0:x<652-(y-48)*.3?1:2
   }else if(page==='M setup'){
    index=6*Math.floor(uv.x*2)+Math.max(0,Math.min(5,Math.floor(((1-uv.y)*320-48)/35)))
   }else if(page==='Climate'){
    index=Math.min(3,Math.floor(uv.x*4))+4*Math.min(2,Math.floor((.85-uv.y)*3/.67))
   }else if(page==='Vehicle'){
    index=(uv.x>.5?4:0)+Math.max(0,Math.min(3,Math.floor((.85-uv.y)/.1675)))
   }else{
    const cols=page==='Apps'?5:items.length<=3?3:4
    index=Math.min(cols-1,Math.floor(uv.x*cols))+(items.length>4&&uv.y<.515?cols:0)
   }
  }
  if(k==='Prev'||k==='Next'||k==='Select'&&!items.length){
   if(!items.length)return open('Home')
   index=(index+(k==='Next'?1:-1)+items.length)%items.length
   return
  }
  const item=items[index]
  if(!item)return
  // The left half of a seat tile is less, the right half more.
  if(page==='Adjust'&&index)return act(['Driver','Passenger'][s.seatSide]+item+(k==='Touch'&&uv.x*4%1<.5?'-':'+'))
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
  c.fillStyle='white';c.font='italic 900 44px Arial, sans-serif';c.textAlign='left';c.fillText('M',42,0)
  c.restore()
 }
 function limitSign(c,t,x,y,r){
  c.beginPath();c.arc(x,y,r,0,7);c.fillStyle='#fff';c.fill();c.lineWidth=r*.24;c.strokeStyle='#e0212b';c.stroke()
  const over=speed(s)>s.limit+4&&Math.floor(s.time*2)%2===0
  c.save();c.shadowBlur=0;t(s.limit,x,y+r*.36,r*(s.limit>99?.82:1.02),over?'#e0212b':'#111');c.restore()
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
 function displays(economy=false){
  // Reduce canvas uploads in the wide driving view, keeping full detail for touch controls.
  const width=economy?1024:2048
  if(cluster.material.map.image.width!==width){
   for(const screen of [cluster,media]){
    const map=screen.material.map
    map.dispose()
    map.image.width=width;map.image.height=economy?342:684
   }
   mediaKey=''
  }
  const blink=Math.floor(s.time*3)%2===0
  hud.visible=s.ready
  if(!s.seated||s.boot||booting&&!s.ready)accessory=false
  if(!s.seated){page='Home';index=0}
  const starting=s.boot>0
  if(starting&&!booting)open('Home')
  booting=starting
  const elapsed=starting?1.7-s.boot:2
  const awake=s.seated&&(s.ready||s.damage.off&&!s.damage.dead||accessory||starting)
  if(!awake){
   if(mediaKey!=='off'){
    for(const scr of [cluster,media])paint(scr,()=>{})
    mediaKey='off'
   }
   return
  }
  const ahead=at(s.index+18),bearing=Math.atan2(ahead.x-s.x,ahead.z-s.z)-s.yaw
  const nav=Math.cos(bearing)<0?'↶':Math.abs(Math.sin(bearing))<.19?'↑':Math.sin(bearing)>0?'↰':'↱'
  const assist=cue(s)
  const alert=s.boost?'BOOST':s.launch?'⚑ LAUNCH':s.cooldown?'Cooldown '+Math.ceil(s.cooldown)+' s':''
  if(s.ready)paint(hud,(c,t)=>{
   // A dark edge keeps the projection readable against a bright road.
   c.scale(2,2)
   const soft=c.createRadialGradient(0,0,10,0,0,250);soft.addColorStop(0,'#04080eb8');soft.addColorStop(.7,'#04080e8c');soft.addColorStop(1,'#04080e00')
   c.fillStyle=soft;c.save();c.translate(256,72);c.scale(1,.28);c.fillRect(-256,-257,512,514);c.restore();c.shadowColor='#000';c.shadowBlur=9
   if(s.mode===0)limitSign(c,t,372,52,30)
   t(speed(s),88,74,66);t('km/h',176,72,28);t(gear(s),276,72,54,blue)
   t(s.mode?Math.round(s.rpm):nav,s.mode?422:446,67,s.mode?40:51,s.rpm>6300?red:'white')
   t(assist||alert||(s.mode?'RPM   ·   '+modes[s.mode].toUpperCase():''),256,122,32,s.warning?red:blue)
  },true)
  paint(cluster,(c,t)=>{
   const signs=!starting&&s.mode===0
   const f=T.MathUtils.smoothstep(elapsed,.08,.8)
   const sweep=starting?Math.sin(Math.PI*T.MathUtils.clamp(elapsed/1.4,0,1)):Math.min(1,s.rpm/7200)
   const running=!!s.ready
   const bg=c.createLinearGradient(0,0,0,320)
   bg.addColorStop(0,'#020408');bg.addColorStop(.72,'#0b1522');bg.addColorStop(1,'#030609')
   c.fillStyle=bg;c.fillRect(0,0,960,320)
   c.globalAlpha=f
   // Two angular dials: speed on the left in blue, gear and engine speed on the right in red.
   const hex=[[-92,40],[76,40],[152,150],[76,262],[-92,262],[-150,150]]
   for(const side of [-1,1]){
    const tone=side<0?'#2f8fe8':'#e3202f'
    c.save();c.translate(480+side*262,0);c.scale(side,1)
    const face=c.createLinearGradient(-150,40,150,262)
    face.addColorStop(0,'#050a12');face.addColorStop(.55,side<0?'#0d2a49':'#1b2a40');face.addColorStop(1,side<0?'#1d5f9f':'#5a1722')
    shape(c,hex,face,'#5d7793',1.5)
    c.lineJoin='miter'
    for(const [offset,width,alpha] of [[0,6,1],[13,2,.6]]){
     c.save();c.globalAlpha*=alpha;c.beginPath()
     for(const [x,y] of [[-40,40],[76,40],[152,150],[76,262],[-40,262]])c.lineTo(x+offset*(x>0?1:0),y)
     c.lineWidth=width;c.strokeStyle=tone;c.stroke();c.restore()
    }
    c.restore()
   }
   // Engine speed climbs the outer edge of the right dial.
   const edge=v=>v<.5?[818+152*v,262-224*v]:[894-152*(v-.5),150-220*(v-.5)]
   for(let i=0;i<=32;i++){
    const [x,y]=edge(i/32),major=i%4===0
    c.fillStyle=i<=sweep*32?(i>26?red:'#ffffff'):'#59697e'
    c.fillRect(x+16,y,major?13:6,major?3:1.6)
    if(major)t(i/4,x+42,y+7,17,i>=28?red:'#dce6f6')
   }
   c.beginPath();for(let i=0;i<=20;i++)c.lineTo(...edge(sweep*i/20));c.lineWidth=11;c.strokeStyle=red;c.stroke()
   t('1/min x1000',884,34,13,'#97a6bf')
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.47,1.18)
   const D=s.damage,warning=D.off&&!s.ready?'SOS CALL · DEMO':D.fire?'FIRE · GET OUT':D.engine?'ENGINE FAULT':D.oilLevel<.35?'OIL PRESSURE':s.heat>112?'ENGINE TOO HOT':D.wheels.some(w=>w.flat)?'TYRE PRESSURE':D.leak?'COOLANT LOW':D.hv?'HIGH-VOLTAGE FAULT':s.fuel<6?'LOW FUEL':!shut(s)?'PANEL OPEN':!s.belt?'SEAT BELT':s.intervention?'DSC':s.park?'PARK BRAKE':''
   t(speed(s),212,176,92);t('km/h',212,212,20,'#b4c6de')
   t(gear(s),742,176,92);t(power[s.hybrid].toUpperCase(),742,212,16,'#b4c6de')
   if(!shut(s))vehicle(c,480,146,1.1,s.panels)
   else if(s.mode)for(const [i,[name,value]] of [['LATERAL',(s.ay/9.81).toFixed(2)+' G'],['LONGITUDINAL',(s.ax/9.81).toFixed(2)+' G'],['TRIP',(s.trip/1000).toFixed(1)+' km']].entries()){
    t(name,480,76+i*54,13,'#96acbf');t(value,480,100+i*54,23)
   }else{
    if(running)t(nav,480,130,64,blue)
    if(signs&&running)limitSign(c,t,480,186,25)
   }
   if(s.mode)for(let i=0;i<14;i++){
    c.fillStyle=s.rpm<3500+i*255?'#303e50':i<8?blue:i<11?'#ffbf47':red
    c.fillRect(355+i*18,20,14,11)
   }else emblem(c,447,43,.65)
   t(starting?'M HYBRID':assist||alert||warning||(running?'READY':'ACCESSORY'),480,249,18,warning?'#ff9b93':'#a4f1ca')
   for(const [x,v,col,name] of [[92,s.fuel/.6,'#e8f1f8',Math.round(s.fuel/s.use.fuel*100)+' km  ·  '+Math.round(s.fuel)+' l'],[748,s.charge,blue,Math.round(s.charge*18.6/s.use.electric)+' km  ·  '+Math.round(s.charge)+'%']]){
    c.fillStyle='#23344a';c.fillRect(x,281,120,4)
    c.fillStyle=col;c.fillRect(x,281,120*v/100,4)
    t(name,x+60,307,17,col)
   }
   t(running?driveStatus(s):'M HYBRID',480,297,14,'#ced9ea')
   if(lit(s))t(s.high?'HIGH':'AUTO',688,36,17,s.high?blue:'#64ee94')
   if(blink&&(s.signal&1))t('◀',343,42,25,'#53ec94')
   if(blink&&(s.signal&2))t('▶',612,42,25,'#53ec94')
  })
  if(s.mode===2){
   if(mediaKey!=='track')paint(media,()=>{})
   mediaKey='track';return
  }
  // Upload the large centre texture only when its content changes.
  const player=document.getElementById('music')
  const key=[page,index,s.damage.count,...s.damage.wheels.map(w=>w.flat),s.night,s.temp,s.passengerTemp,...s.rearTemp,s.defrost,s.rearHeat,s.fan,s.mode,...Object.keys(settings).map(k=>s[field(k)]),s.ambient,s.brightness,s.lights,s.high,s.wiper,s.signal,s.windows.join(),s.seatHeat,s.seatVent,s.rightHeat,s.rightVent,s.wheelHeat,s.glove,s.blind,s.seatSide,JSON.stringify(s.seats),s.flap,s.plug,Math.floor(s.charge),!!s.task,s.park,s.gear,s.ready,player.src,player.paused,Math.floor(Date.now()/60000)].join('|')
  const moving=['Drift Analyzer','Sprints'].includes(page)||['Home','Map','Trip'].includes(page)&&Math.abs(s.v)>.01
  if(moving||starting||s.time-transition<.26||mediaKey!==key)paint(media,(c,t)=>{
   mediaKey=moving||starting||s.time-transition<.26?'':key
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.83,1.58)
   const bg=c.createLinearGradient(0,0,960,280)
   bg.addColorStop(0,'#040910');bg.addColorStop(.45,'#101a2c');bg.addColorStop(1,'#060b17')
   c.fillStyle=bg;c.fillRect(0,0,960,320)
   emblem(c,25,36,.8)
   t(page==='Home'?'BMW  iDrive':'‹   '+page,232,35,27)
   t(s.ready?power[s.hybrid]:'Welcome',701,35,24,blue)
   t(clock(s),885,35,26)
   c.save();c.globalAlpha*=.25+.75*Math.min(1,(s.time-transition)/.19)
   if(page==='Home'){
    // Drivetrain, tyres and setup, divided by slanted edges.
    for(const [i,[a,b,tone]] of [[0,352,'#0d4f8c'],[352,652,'#14264a'],[652,1040,'#3c1830']].entries()){
     const g=c.createLinearGradient(a,48,b,262);g.addColorStop(0,index===i?'#1c62a0':'#0a1524');g.addColorStop(1,tone)
     shape(c,[[a?a:-80,48],[b-6,48],[b-70,262],[a?a-64:-80,262]],g)
     if(i)shape(c,[[a-6,48],[a,48],[a-64,262],[a-70,262]],i>1?'#e3202f':'#38a0f0')
    }
    for(const [i,[name,value,part]] of [['ENGINE',Math.round(s.heat)+' °C',s.heat/130],['BATTERY',Math.round(s.charge)+' %',s.charge/100],['RPM',Math.round(s.rpm),s.rpm/7200],['PEDAL',Math.round(s.gas*100)+' %',s.gas]].entries()){
     const y=78+i*37
     c.textAlign='left';c.fillStyle='#a9bccf';c.font='500 15px Arial, sans-serif';c.fillText(name,30,y)
     t(value,236-i*6,y,20);c.fillStyle='#27405c';c.fillRect(30,y+7,230-i*6,4);c.fillStyle=blue;c.fillRect(30,y+7,(230-i*6)*Math.min(1,Math.max(0,part)),4)
    }
    t('DRIVETRAIN',98,248,19)
    vehicle(c,470,140,1.02,s.panels)
    // shortcut: cold target pressures, replace when tyre temperature is simulated.
    for(const [i,[x,y]] of [[392,92],[548,92],[392,168],[548,168]].entries()){const {flat}=s.damage.wheels[i];t(flat?'0.0':'2.3',x,y,24,flat?red:'white');t('bar',x+32,y,12,'#a9bccf');c.fillStyle=flat?red:'#57e08b';c.fillRect(x-20,y+7,40,3)}
    t('TYRES',372,248,19)
    const setup=[['ENGINE',['Efficient','Sport','Sport +'][s.response]],['STEERING',s.steering?'Sport':'Comfort'],['HYBRID',power[s.hybrid]],['DRIVE',settings.Drive[s.drive]],['MODE',modes[s.mode]]]
    for(const [i,[name,value]] of setup.entries()){
     const y=78+i*33
     c.textAlign='left';c.fillStyle='#a9bccf';c.font='500 15px Arial, sans-serif';c.fillText(name,676-i*8,y)
     t(String(value).toUpperCase(),858,y,18);c.fillStyle=red;c.fillRect(676-i*8,y+8,262+i*8,1.5)
    }
    t('SETUP',628,248,19)
   }
   if(page==='Phone')t('No phone connected',480,165,30,'#a7c9ec')
   if(page==='Map'){
    // The road around the car, heading up.
    const co=Math.cos(s.yaw),si=Math.sin(s.yaw)
    c.save();c.beginPath();c.rect(300,40,360,222);c.clip();c.strokeStyle=blue;c.lineWidth=7;c.lineJoin='round';c.beginPath()
    for(let i=Math.max(first,s.index-90);i<s.index+330;i+=3){
     const p=at(i),dx=p.x-s.x,dz=p.z-s.z
     c.lineTo(480-(dx*co-dz*si)*.36,215-(dx*si+dz*co)*.36)
    }
    c.stroke();c.strokeStyle='#5f7f9c'
    // Side roads of a crossing
    for(const q of crossings)if(Math.abs(q.i-s.index)<330)for(const arm of q.arms){
     c.beginPath();for(let i=0;i<arm.points.length&&i<200;i+=3){const p=arm.points[i],dx=p.x-s.x,dz=p.z-s.z;c.lineTo(480-(dx*co-dz*si)*.36,215-(dx*si+dz*co)*.36)}
     c.stroke()
    }
    c.fillStyle=red;c.beginPath();c.moveTo(480,201);c.lineTo(490,226);c.lineTo(480,220);c.lineTo(470,226);c.fill();c.restore()
    t({forest:'Forest',hill:'Mountain pass',town:'Town',desert:'Desert',coast:'Coast'}[at(s.index).area]+' road',160,139,26);t((s.trip/1000).toFixed(1)+' km',160,183,27,blue);t(nav,772,154,70)
   }
   const seconds=v=>v?v.toFixed(2)+' s':'—'
   if(page==='Drift Analyzer'){
    const values=[['Slip angle',s.angleDeg.toFixed(1)+'°'],['Distance',s.driftDistance.toFixed(1)+' m'],['Duration',seconds(s.driftTime)],
     [s.dirtyDrift?'Unranked':'Score',Math.round(s.score)],['Session',Math.round(s.sessionDrift)],['Personal best',Math.round(s.driftBest)]]
    values.forEach(([name,value],i)=>{
     const x=160+320*(i%3),y=i<3?85:187
     t(name,x,y,23,blue);t(value,x,y+43,36)
    })
   }
   if(page==='Sprints'){
    t('Standing start',180,83,22,blue);t('Run',485,83,22,blue);t('Personal best',790,83,22,blue)
    ;['100','200','quarter'].forEach((k,i)=>{
     const y=130+i*53
     t(i===2?'¼ mile':'0–'+k+' km/h',180,y,26)
     t(seconds(s.times[k]),485,y,30);t(seconds(s.personal[k]),790,y,30)
    })
   }
   if(page==='Charging'){
    t(Math.round(s.charge)+'%',800,120,56,blue);t(s.plug?s.charge>=100?'Full':'7.4 kW':'Not connected',800,162,23)
    const left=chargeMinutes(s);if(s.plug&&left)t(Math.floor(left/60)+' h '+left%60+' min left',800,198,20,'#a7c9ec')
    t('Shown 60× faster than real life',800,236,16,'#8fa0b5')
   }
   if(page==='Trip'){
    t('Distance',200,76,22,blue);t((s.trip/1000).toFixed(1)+' km',200,122,38)
    t('Average',480,76,22,blue);t(Math.round(s.trip/Math.max(1,s.tripTime)*3.6)+' km/h',480,122,38)
    t('Battery',752,76,22,blue);t(Math.round(s.charge)+'%',752,122,38)
    c.fillStyle='#24405f';c.fillRect(24,146,912,1)
    t('Fines',200,176,22,blue);t(s.law.total+' €',200,222,38)
    const last=s.law.list.slice(0,3);last.forEach((f,i)=>t(f.text+' · '+f.euros+' €',620,178+i*30,21,'#d3dfec'));if(!last.length)t(s.law.on?'None · good driving':'Road rules are off',620,208,22,'#8fa0b5')
   }
   const items=page==='Home'?[]:pages[page],cols=page==='Apps'?5:items.length<=3?3:4
   const level=n=>n?'● '.repeat(n).trim():'Off'
   const labels={AutoPark:s.task?'Stop':'Auto park',Backup:'Reverse assist',Adjust:'Adjust seats',Glove:s.glove?'Close glovebox':'Glovebox',Blind:s.blind?'Open blind':'Close blind',Flap:s.flap?'Close flap':'Open flap',Plug:s.plug?'Unplug':'Plug in',PassengerCool:'Right −',PassengerWarm:'Right +',FanUp:'Fan +',FanDown:'Fan −',Max:s.defrost?'MAX  ON':'MAX',RearHeat:s.rearHeat?'Rear  ON':'Rear',Park:'Park brake',Response:['Efficient','Sport','Sport +'][s.response],Steering:s.steering?'Steer S':'Steer C',Cool:'Left −',Warm:'Left +',Lights:lights[s.lights],High:'High beam',Wiper:wiperModes[s.wiper],Dim:'Level '+s.brightness,Hybrid:power[s.hybrid],Mode:modes[s.mode],Fan:'Fan  '+s.fan,Color:'Colour',Play:'Play / Pause',Quieter:'Volume −',Louder:'Volume +',Map:'Navigation',Music:'Media',Save1:'Save M1',Save2:'Save M2',Down:'Shift −',Up:'Shift +'}
   items.forEach((k,i)=>{
    const w=960/cols,h=items.length>4?107:214,x=i%cols*w,y=48+Math.floor(i/cols)*h
    const selected=index===i
    if(page==='M setup'){
     const top=48+i%6*35,left=Math.floor(i/6)*480
     if(selected){c.fillStyle='#17487a';c.fillRect(left+6,top+1,468,32)}
     c.textAlign='left';c.fillStyle='#d3dfec';c.font='500 20px Arial, sans-serif'
     c.fillText(({Response:'Engine',Program:'Drivelogic',Regen:'Regeneration',Sound:'M Sound',Drive:'xDrive'})[k]||k,left+24,top+24)
     c.textAlign='right';c.fillStyle=selected?'#fff':red;c.fillText(settings[k]?.[s[field(k)]]||'Recall',left+456,top+24)
     c.fillStyle='#2a3a4e';c.fillRect(left+18,top+34,444,1)
     return
    }
    if(page==='Climate'){
     const row=Math.floor(i/4),left=i%4*240,top=49+row*71
     c.fillStyle=selected?'#17487a':'#06101e';c.fillRect(left+2,top+2,236,67)
     if(i<8){
      const zone=Math.floor(i/2)
      t(['Driver','Passenger','Rear left','Rear right'][zone],left+106,top+23,16,'#b6cbe8')
      t([s.temp,s.passengerTemp,...s.rearTemp][zone]+'°',left+108,top+54,28)
      t(i%2?'+':'−',left+190,top+46,35,i%2?red:blue)
     }else t(labels[k],left+120,top+45,22)
     return
    }
    if(page==='Vehicle'){
     const col=Math.floor(i/4)*480,row=49+i%4*53
     const status=[lights[s.lights],wiperModes[s.wiper],s.signal===3?'On':'Off',s.high?'On':'Off',...s.windows.map(w=>w?'Lowered':'Raised')][i]
     c.fillStyle=selected?'#246ba2':'#04152ae8';c.fillRect(col+6,row,468,50)
     t(['Headlights','Wipers','Hazards','High beam','Front left','Front right','Rear left','Rear right'][i],col+154,row+35,26)
     t(status,col+360,row+35,23,blue)
     return
    }
    if(page==='Apps'){
     const shades=['#2baafa','#f63c67','#c8562d','#4284be','#ac244a','#1883a0','#784cd6','#259984','#2f9e44','#3266d3']
     c.fillStyle=shades[i];c.beginPath();c.roundRect(x+w/2-31,y+6,62,60,12);c.fill()
     t(['↗','♫','♨','⚙','M','❄','◈','P','⚡','◷'][i],x+w/2,y+52,44)
     t(labels[k]||k,x+w/2,y+95,25,selected?blue:'white')
     if(selected){c.strokeStyle='white';c.lineWidth=2;c.stroke()}
     return
    }
    shape(c,[[x+6,y+5],[x+w-5,y+5],[x+w-5,y+h-5],[x+6,y+h-5]],selected?'#216aa0':'#051328ae')
    if(page==='Seats'&&i<5){
     const heat=k.endsWith('Heat'),value=[s.seatHeat,s.seatVent,s.rightHeat,s.rightVent,+s.wheelHeat][i]
     t(['Driver heat','Driver vent','Right heat','Right vent','Wheel heat'][i],x+w/2,y+44,24)
     t(i===4?value?'On':'Off':level(value),x+w/2,y+82,24,value?heat?'#ff8a4a':blue:'#8fa0b5')
     return
    }
    if(page==='Adjust'){
     const id=['Driver','Passenger'][s.seatSide]
     if(!i){t('Seat',x+w/2,y+42,22,'#8fa0b5');t(id,x+w/2,y+78,28);return}
     t(['Position','Height','Backrest','Cushion tilt','Thigh support','Side support','Lumbar'][i-1],x+w/2,y+36,22)
     t('−',x+34,y+76,36,blue);t('+',x+w-34,y+76,36,red)
     c.fillStyle='#33465c';c.fillRect(x+62,y+62,w-124,6)
     const low=seatParts[k],p=(s.seats[id][k]-low)/(1-low);c.fillStyle='#fff';c.fillRect(x+58+p*(w-124),y+54,8,22)
     return
    }
    if(selected){c.fillStyle=blue;c.fillRect(x+6,y+5,4,h-10)}
    t(labels[k]||k.replace('Window',''),x+w/2,y+h/2+11,page==='Telemetry'||page==='Seats'?25:31,k==='Color'?colors[s.ambient]:'white')
   })
   c.restore()
   c.fillStyle='#030711';c.fillRect(0,263,960,57)
   dock.forEach((k,i)=>{
    const x=(i+.5)*960/9,on=page===k||page==='Home'&&pages.Home[index]===k&&index>2
    if(i<2||i>6)t(i%7?(i<2?s.temp:s.passengerTemp)+'° +':'−',x,302,26,i%7?'#ff8994':blue)
    else icon(c,{Music:'note',Climate:'fan',Home:'home',Apps:'grid',Map:'map'}[k],x,291,34,on?blue:'#f4f8fc')
   })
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
   w.rotation.y=w.name.includes('F')?s.angle:s.rearAngle
   if(w.name.startsWith('Wheel'))w.rotation.x=s.spin
  }
  panes.forEach(({o,home},i)=>{
   const f=s.glass[i];o.position.copy(home);o.position.y-=.41*f;o.position.x+=(i%2?-1:1)*.105*f;o.visible=f<.995
  })
  switches(last);lighting.animate()
  illuminate()
  return wipe()
 }
 return {animate,displays,reflect,targets,menu,lights,wipers:wiperModes,blades:wipe.blades}
}
