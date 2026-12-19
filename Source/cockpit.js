import {city,district,signals,lightColor,length,streetsMap} from './course.mjs'
import {cue} from './assist.mjs'
import {settings,field} from './powertrain.mjs'
import {cabin,colors} from './cabin.js'
import {optics} from './optics.js'
import {controls} from './controls.js'
import * as T from 'three'
import {course,driveStatus,doors,gear,lit,modes,power,speed,shut} from './physics.mjs'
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
  const map=canvasMap(2048,684,()=>{}),screen=plane(car,w,.125,x,.997,.58,map)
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
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=16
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
  lines.visible=reverse.visible=inside&&s.gear==='R'&&s.mode!==2
  lighting.reflect(renderer,scene,rig,enabled,inside,eye,economy)
 }
 let page='Home',index=0,transition=-1,accessory=false,mediaKey='',booting=false
 const pages={
  Home:['Circuit','M setup','Music','Apps','Ambient','Climate'],
  Apps:['Circuit','Music','Vehicle','M setup','Climate','Ambient','Parking','Telemetry'],
  Parking:['P','R','D','Park'],Trip:[],Telemetry:['M Laptimer','Drift Analyzer','Sprints','Trip'],'M Laptimer':[],'Drift Analyzer':[],Sprints:[],
  Vehicle:['Lights','Wiper','Hazard','High',...doors.slice(0,4).map(k=>'Window'+k)],
  'M setup':[...Object.keys(settings),'M1','M2'],
  Climate:['Cool','Warm','PassengerCool','PassengerWarm','BackLeftCool','BackLeftWarm','BackRightCool','BackRightWarm','Max','RearHeat','FanDown','FanUp'],Ambient:['Color','Dim'],Music:['Play','Quieter','Louder'],Circuit:[]
 }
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
  if(k==='Touch'){
   if(uv.y<.18){
    const action=['Cool','Warm','Climate','Home','Fan','PassengerCool','PassengerWarm'][Math.min(6,Math.floor(uv.x*7))]
    if(pages[action])open(action);else act(action)
    return
   }
   if(uv.y>.85||!items.length)return open('Home')
   if(page==='Home'){
    const x=uv.x*960,y=(1-uv.y)*320
    index=x<84?(y<119?3:y<190?4:5):x<622-(y-48)*.54?0:y<155?1:2
   }else if(page==='Climate'||page==='M setup'){
    index=Math.min(3,Math.floor(uv.x*4))+4*Math.min(2,Math.floor((.85-uv.y)*3/.67))
   }else if(page==='Vehicle'){
    index=(uv.x>.5?4:0)+Math.max(0,Math.min(3,Math.floor((.85-uv.y)/.1675)))
   }else{
    const cols=items.length<=3?3:4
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
  const light=city&&!s.offRoute&&signals.find(l=>l.m>s.roadM&&l.m-s.roadM<90)
  const assist=cue(s)
  const signal=light?lightColor(light,s.time)+'  '+Math.round(light.m-s.roadM)+' m':''
  const alert=s.boost?'BOOST':s.launch?'⚑ LAUNCH':s.cooldown?'Cooldown '+Math.ceil(s.cooldown)+' s':''
  if(s.ready)paint(hud,(c,t)=>{
   t(speed(s)+'  km/h',123,67,45);t(gear(s),295,67,43,blue)
   t(s.mode?Math.round(s.rpm):nav,422,67,s.mode?40:51,s.rpm>6300?red:'white')
   if(signal)t(signal,255,24,23,signal.startsWith('Red')?red:signal.startsWith('Amber')?'#ffb63a':'#6afaa3')
   t(assist||alert||(s.mode?'RPM   ·   '+modes[s.mode].toUpperCase():''),256,117,29,s.warning?red:blue)
  },true)
  paint(cluster,(c,t)=>{
   const f=T.MathUtils.smoothstep(elapsed,.08,.8)
   const sweep=starting?Math.sin(Math.PI*T.MathUtils.clamp(elapsed/1.4,0,1)):Math.min(1,s.rpm/7200)
   const running=!!s.ready
   const bg=c.createLinearGradient(0,0,0,320)
   bg.addColorStop(0,'#020408');bg.addColorStop(.72,'#0b1522');bg.addColorStop(1,'#030609')
   c.fillStyle=bg;c.fillRect(0,0,960,320)
   c.globalAlpha=f
   for(const side of [-1,1]){
    c.save();c.translate(480,0);c.scale(side,1)
    const glow=c.createLinearGradient(80,0,340,0)
    glow.addColorStop(0,'#050b1100');glow.addColorStop(.83,side>0?'#cf13323a':'#0a69dd39')
    glow.addColorStop(1,'#00000000')
    c.beginPath();c.moveTo(10,42);c.lineTo(384,42);c.lineTo(237,256);c.lineTo(10,256)
    c.fillStyle=glow;c.fill()
    for(let i=0;i<2;i++){
     const x=356-i*16
     shape(c,[[x,44],[x+6,44],[x-134,252],[x-140,252]],i?'#467bba':'#da2644')
    }
    c.restore()
   }
   // The graduated scale follows the swept edge, with numbers on the outside.
   for(let i=0;i<=32;i++){
    const y=251-6.38*i,x=720+4.28*i,major=i%4===0
    c.fillStyle=i<=sweep*32?(i>26?red:blue):'#59697e'
    c.fillRect(x,y,major?15:7,major?3:1.6)
    if(major)t(i/4,x+30,y+7,18,i>=28?red:'#dce6f6')
   }
   const pointer=sweep*32
   const px=716+4.28*pointer,py=251-6.38*pointer
   shape(c,[[px,py],[px-23,py-6],[px-30,py+6]],'#ffffff')
   t('1/min × 1000',817,250,15,'#97a6bf')
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.47,1.18)
   const warning=!shut(s)?'PANEL OPEN':!s.belt?'SEAT BELT':s.intervention?'DSC':s.park?'PARK BRAKE':''
   if(!shut(s))vehicle(c,495,149,1.24,s.panels)
   else{
    t(gear(s),494,144,86)
    t(speed(s),488,214,65)
    t('km/h',569,210,20,'#b4c6de')
    if(!s.mode&&running&&speed(s)>4)t(nav,615,132,40,blue)
   }
   const lines=s.mode?[[modes[s.mode].toUpperCase(),Math.round(s.rpm)+' RPM'],['LATERAL',(s.ay/9.81).toFixed(2)+' G'],['LONGITUDINAL',(s.ax/9.81).toFixed(2)+' G'],['LAP',s.lap.toFixed(2)+' s']]:[['ENGINE',['EFFICIENT','SPORT','SPORT PLUS'][s.response]],['STEERING',s.steering?'SPORT':'COMFORT'],['M MODE',modes[s.mode].toUpperCase()],['M HYBRID',power[s.hybrid].toUpperCase()]]
   for(let i=0;i<lines.length;i++){
    const y=68+i*47,x=212+i*32
    t(lines[i][0],x+25,y,13,'#96acbf')
    t(lines[i][1],x+26,y+19,16)
    c.fillStyle='#3385d2';c.fillRect(x-30,y+25,91,2)
    c.fillStyle=red;c.fillRect(x+62,y+25,18,2)
   }
   if(s.mode)for(let i=0;i<14;i++){
    c.fillStyle=s.rpm<3500+i*255?'#303e50':i<8?blue:i<11?'#ffbf47':red
    c.fillRect(359+i*18,20,14,11)
   }else emblem(c,453,43,.65)
   t(starting?'M HYBRID':assist||alert||warning||(running?'READY':'ACCESSORY'),485,249,18,warning?'#ff9b93':'#a4f1ca')
   for(const [x,v,col] of [[112,s.charge,blue],[654,s.fuel,'#e8f1f8']]){
    c.fillStyle='#23344a';c.fillRect(x,271,185,4)
    c.fillStyle=col;c.fillRect(x,271,185*v/100,4)
   }
   t(Math.round(s.charge)+'%   BATTERY',204,300,17,blue)
   t(Math.round(s.fuel)+'%   FUEL',743,300,17)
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
  const key=[page,index,s.night,s.temp,s.passengerTemp,...s.rearTemp,s.defrost,s.rearHeat,s.fan,s.mode,...Object.keys(settings).map(k=>s[field(k)]),s.ambient,s.brightness,s.lights,s.high,s.wiper,s.signal,s.windows.join(),s.park,s.gear,s.ready,player.src,player.paused,Math.floor(Date.now()/60000)].join('|')
  const moving=['M Laptimer','Drift Analyzer','Sprints'].includes(page)||['Home','Circuit','Trip'].includes(page)&&Math.abs(s.v)>.01
  if(moving||starting||s.time-transition<.26||mediaKey!==key)paint(media,(c,t)=>{
   mediaKey=moving||starting||s.time-transition<.26?'':key
   c.globalAlpha=T.MathUtils.smoothstep(elapsed,.83,1.58)
   const bg=c.createLinearGradient(0,0,960,280)
   bg.addColorStop(0,'#040910');bg.addColorStop(.45,'#101a2c');bg.addColorStop(1,'#060b17')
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
    const day=!s.night
    c.save()
    shape(c,[[85,48],[607,48],[493,261],[85,261]],day?'#d9dcd9':'#101d30')
    c.clip()
    c.translate(304,181);c.rotate(s.yaw)
    const scale=.97
    // Service roads, pit buildings, verges and the live test circuit.
    if(!city)for(const [x,z,w,h] of [[-23,-20,2,74],[-23,-20,17,4],[-21,54,9,1],[-20,-16,11,66]]){
     c.fillStyle=day?'#babec1':'#334355'
     c.fillRect((s.x-x-w)*scale,(s.z-z-h)*scale,w*scale,h*scale)
    }
    if(city){
     c.strokeStyle=day?'#b2b0ad':'#385068';c.lineWidth=6;c.beginPath()
     for(const [,path] of streetsMap){
      if(Math.abs(path[0][0]-s.x)>430||Math.abs(path[0][1]-s.z)>430)continue
      c.moveTo((s.x-path[0][0])*scale,(s.z-path[0][1])*scale)
      for(const [x,z] of path)c.lineTo((s.x-x)*scale,(s.z-z)*scale)
     }
     c.stroke()
    }
    for(const [width,col] of [[37,day?'#c4d4c2':'#182e35'],[19,day?'#b0b5b9':'#536074'],[16,day?'#fff':'#1b283a'],[3,day?'#447da0':blue]]){
     c.beginPath()
     for(const p of course)c.lineTo((s.x-p.x)*scale,(s.z-p.z)*scale)
     c.closePath();c.lineWidth=width;c.strokeStyle=col;c.stroke()
    }
    c.restore()
    shape(c,[[304,160],[320,195],[304,189],[288,195]],'#db2d3d','white',2)
    c.fillStyle='#07121dcc';c.fillRect(100,61,154,34)
    t(city?district(s):'Test circuit',177,85,city?16:20)
    t(nav,474,109,44,day?'#203851':blue)
    shape(c,[[609,48],[622,48],[506,261],[493,261]],index===0?'#56c7ff':'#176ab4')
    shape(c,[[627,48],[934,48],[934,151],[571,151]],index===1?'#12263c':'#080d16')
    emblem(c,622,102,.66);t('SETUP',647,130,16)
    const setup=[['ENGINE',['Efficient','Sport','Sport +'][s.response]],['STEERING',s.steering?'Sport':'Comfort'],['DRIVE',modes[s.mode]]]
    for(const [i,[keyName,val]] of setup.entries()){
     t(keyName,743,75+i*29,14,'#9aabba');t(val.toUpperCase(),857,76+i*29,18)
     c.fillStyle=i===2?red:blue;c.fillRect(697,82+i*29,213,1)
    }
    shape(c,[[567,157],[934,157],[934,258],[512,258]],index===2?'#12263c':'#080d16')
    t('MEDIA',628,207,19);t(player.src?(player.paused?'Paused':'Playing'):'No active source',810,207,19,blue)
    for(let i=0;i<3;i++){
     if(index===3+i){c.fillStyle=blue;c.fillRect(16,51+i*71,2,62)}
    }
   }
   if(page==='Circuit'){
    c.strokeStyle=blue;c.lineWidth=6;c.beginPath()
    const X=x=>city?465-x*.14:568-x*.45,Z=z=>city?181-z*.078:213-z*.24
    for(const p of course)c.lineTo(X(p.x),Z(p.z))
    c.closePath();c.stroke();c.fillStyle=red;c.beginPath();c.arc(X(s.x),Z(s.z),10,0,7);c.fill()
    t(city?district(s):'Test circuit',160,139,city?26:35);t((length/1000).toFixed(2)+' km',160,183,27,blue);t(nav,772,154,70)
    t(city?(s.roadM/1000).toFixed(2)+' km':s.lap.toFixed(1)+' s',772,204,28)
   }
   const seconds=v=>v?v.toFixed(2)+' s':'—'
   if(page==='M Laptimer'){
    const rows=[['Current'+(s.invalid?' *':''),s.lap],['Previous'+(s.lastInvalid?' *':''),s.last],['Personal best',s.best]]
    rows.forEach(([name,value],i)=>{
     t(name,160+320*i,84,22,blue);t(seconds(value),160+320*i,124,35)
    })
    t('Sectors   '+Array.from({length:4},(_,i)=>seconds(s.sectors[i]||s.previous[i])).join('   /   '),480,165,23)
    t('Braking points (m)   '+((s.points.length?s.points:s.lastPoints).join(' · ')||'—'),480,205,21,blue)
    t('* Unranked    /    Longitudinal '+(s.ax/9.81).toFixed(2)+' G    /    Lateral '+(s.ay/9.81).toFixed(2)+' G',480,244,21)
   }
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
   if(page==='Trip'){
    t('Current lap',200,118,27,blue);t(s.lap.toFixed(1)+' s',200,191,50)
    t('Best lap',480,118,27,blue);t(s.best?s.best.toFixed(1)+' s':'—',480,191,50)
    t('Battery',752,118,27,blue);t(Math.round(s.charge)+'%',752,191,50)
   }
   const items=page==='Home'?[]:pages[page],cols=items.length<=3?3:4
   const labels={PassengerCool:'Right −',PassengerWarm:'Right +',FanUp:'Fan +',FanDown:'Fan −',Max:s.defrost?'MAX  ON':'MAX',RearHeat:s.rearHeat?'Rear  ON':'Rear',Park:'Park brake',Response:['Efficient','Sport','Sport +'][s.response],Steering:s.steering?'Steer S':'Steer C',Cool:'Left −',Warm:'Left +',Lights:lights[s.lights],High:'High beam',Wiper:wipers[s.wiper],Dim:'Level '+s.brightness,Hybrid:power[s.hybrid],Mode:modes[s.mode],Fan:'Fan  '+s.fan,Color:'Colour',Play:'Play / Pause',Quieter:'Volume −',Louder:'Volume +',Circuit:'Navigation',Music:'Media',Save1:'Save M1',Save2:'Save M2',Down:'Shift −',Up:'Shift +'}
   items.forEach((k,i)=>{
    const w=960/cols,h=items.length>4?107:214,x=i%cols*w,y=48+Math.floor(i/cols)*h
    const selected=index===i
    if(page==='M setup'){
     const top=49+Math.floor(i/4)*71,left=i%4*240
     c.fillStyle=selected?'#17487a':'#07182c';c.fillRect(left+2,top+2,236,67)
     t(({Response:'Engine',Program:'Drivelogic',Regen:'Regeneration',Sound:'M Sound',Drive:'xDrive'})[k]||k,left+120,top+23,18,'#a7c9ec')
     t(settings[k]?.[s[field(k)]]||'Recall',left+120,top+54,26,selected?'white':blue)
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
    t(labels[k]||k.replace('Window',''),x+w/2,y+h/2+11,page==='Telemetry'?25:31,k==='Color'?colors[s.ambient]:'white')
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
   w.rotation.y=w.name.includes('F')?s.angle:s.rearAngle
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
