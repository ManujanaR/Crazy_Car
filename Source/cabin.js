import * as T from 'three'
import {canvasMap} from './track.js'
import {icon} from './icons.js'
const V=(...p)=>new T.Vector3(...p)
// The lit strips look paler than the light they throw.
const core=['#58a8ff','#b991ff','#ff6068','#ffc680','#78ffd3']
export const colors=['#236dff','#9561ff','#ff3849','#ffab4e','#34f2b1']

export function weave(){
 // Rounded tows in a two over two twill, seen under clear lacquer. One tile holds eight by eight tows.
 const twill=canvasMap(256,256,c=>{
  c.fillStyle='#0b0c0e';c.fillRect(0,0,256,256)
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   const x=i*32,y=j*32,warp=(i+j)%4<2,shade=((i*13+j*7)%5)*2
   const g=warp?c.createLinearGradient(x,y,x,y+32):c.createLinearGradient(x,y,x+32,y)
   const tone=(v,k=1)=>'rgb('+[v+shade,v+shade,v*k+shade].map(Math.round).join()+')'
   for(const [at,v] of warp?[[0,12],[.3,62],[.55,88],[1,16]]:[[0,8],[.4,28],[.6,38],[1,10]])g.addColorStop(at,tone(v,1.03))
   c.fillStyle=g;c.beginPath();c.roundRect(x+1.5,y+1.5,29,29,7);c.fill()
   c.strokeStyle='#00000026';c.lineWidth=1;c.beginPath()
   for(let k=6;k<30;k+=5){if(warp){c.moveTo(x+2,y+k);c.lineTo(x+30,y+k)}else{c.moveTo(x+k,y+2);c.lineTo(x+k,y+30)}}
   c.stroke()
  }
 })
 twill.wrapS=twill.wrapT=T.RepeatWrapping;twill.repeat.set(28,2);twill.anisotropy=16
 return twill
}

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
  c.save();c.scale(1,.75);c.globalAlpha=.45;facets(c,0,1024);c.restore()
 })
 // Large triangular cuts, light and dark, as in the crystal of the production bar.
 function facets(c,from,to){
  for(let x=from,i=0;x<to;x+=46,i++){
   const w=70+(i*37)%50,up=i%2
   c.fillStyle=['#ffffff3a','#00061c52','#ffffff1f','#00061c33'][i%4];c.beginPath()
   c.moveTo(x,up?0:128);c.lineTo(Math.min(to,x+w),up?0:128);c.lineTo(Math.min(to,x+w*.35+(i*23)%40),up?128:0);c.fill()
  }
 }
 function climateBar(c){
  const g=c.createLinearGradient(0,0,1024,0)
  for(const [v,t] of [[0,'#46a4ff'],[.2,'#1c62f2'],[.6,'#2338ea'],[.7,'#b32bd0'],[.77,'#ff2036'],[1,'#ff3a4c']])g.addColorStop(v,t)
  c.fillStyle=g;c.fillRect(0,0,1024,128)
  facets(c,0,190);facets(c,850,1024)
  // Light runs all the way round a black panel with slanted ends.
  c.fillStyle='#030407';c.beginPath();c.moveTo(196,20);c.lineTo(858,20);c.lineTo(828,110);c.lineTo(166,110);c.fill()
  for(let i=0;i<4;i++){c.strokeStyle='#030407';c.lineWidth=5;for(const x of [148-i*15,884+i*15]){c.beginPath();c.moveTo(x+(x<500?30:0),20);c.lineTo(x-(x<500?0:30),110);c.stroke()}}
  c.textAlign='center';c.font='600 28px Arial, sans-serif'
  // Fan sliders on both sides of maximum defrost, hazard and rear defrost.
  for(const x of [276,748]){
   c.fillStyle='#e7eef8';c.fillText('0',x-72,86);c.fillText('1',x+72,62)
   c.fillStyle='#8d97a5';c.fillRect(x-54,70,108,4);c.fillStyle='#4be07a';c.fillRect(x-56+108*s.fan/5,52,5,22)
  }
  const tone=on=>on?'#ff9d40':'#e7eef8'
  icon(c,'front',420,78,42,tone(s.defrost),8);icon(c,'hazard',512,64,58,s.signal===3?'#fff':'#ff383b',9);icon(c,'back',604,78,42,tone(s.rearHeat),8)
  c.font='700 22px Arial, sans-serif';c.fillStyle=tone(s.defrost);c.fillText('MAX',420,46);c.fillStyle=tone(s.rearHeat);c.fillText('REAR',604,46)
 }
 const center=canvasMap(1024,128,climateBar)
 // The driver's end of the light strip carries the light switches.
 function lightBar(c){
  c.globalCompositeOperation='source-over';c.drawImage(prism.image,0,0,1024,128)
  c.globalCompositeOperation='multiply';c.fillStyle=colors[s.ambient];c.fillRect(0,0,1024,128)
  c.globalCompositeOperation='source-over';c.fillStyle='rgba(2,4,10,'+(.86-s.brightness*.06)+')';c.fillRect(0,12,1024,104)
  const x=v=>(.718-v)/.178*1024,white='#f1f5fa',green='#c8f04a'
  c.fillStyle=white;c.font='600 34px Arial, sans-serif';c.textAlign='center'
  c.fillText('0',x(.711),76);c.fillText('1',x(.679),76)
  c.fillStyle='#7d8896';c.fillRect(x(.707),61,x(.683)-x(.707),6);c.fillStyle=white;c.beginPath();c.arc(x(.707)+(x(.683)-x(.707))*s.brightness/5,64,11,0,7);c.fill()
  icon(c,'beam',x(.66),64,62,s.high?'#62a8ff':white,8)
  icon(c,'lamp',x(.633),64,58,s.lights===2?green:white,8);c.font='700 38px Arial, sans-serif';c.fillStyle=s.lights===1?green:white;c.fillText('/ AUTO',x(.612),78)
  icon(c,'fog',x(.584),50,50,s.fog?'#ffb03a':white,8);c.font='700 24px Arial, sans-serif';c.fillStyle=s.fog?'#ffb03a':white;c.fillText('REAR',x(.584),104)
 }
 const lightMap=canvasMap(1024,128,lightBar)
 let previous='',lamps=''
 const crystal=new T.MeshBasicMaterial({map:prism,side:T.DoubleSide,toneMapped:false})
 const strip=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false,map:canvasMap(1024,96,c=>{
  c.drawImage(prism.image,0,0);c.fillStyle='#030407'
  // Slanted lines, then the vent slider on a black panel near the door.
  for(let i=0;i<4;i++){const x=790+i*17;c.beginPath();c.moveTo(x+30,8);c.lineTo(x+35,8);c.lineTo(x+5,88);c.lineTo(x,88);c.fill()}
  c.beginPath();c.moveTo(892,8);c.lineTo(985,8);c.lineTo(955,88);c.lineTo(862,88);c.fill()
  c.fillStyle='#e7eef8';c.fillRect(892,46,66,5);c.fillStyle='#c8f04a';c.fillRect(934,34,5,16)
 })})
 const bar=new T.MeshBasicMaterial({map:center,side:T.DoubleSide,toneMapped:false}),lightStrip=bar.clone();lightStrip.map=lightMap
 function mesh(parent,geo,mat,pos){
  const o=new T.Mesh(geo,mat);o.position.copy(pos);parent.add(o);return o
 }
 function ribbon(parent,pts,h,material,tuck=0){
  const path=new T.CatmullRomCurve3(pts.map(p=>parent.worldToLocal(V(...p))))
  const g=new T.PlaneGeometry(1,h,48,1),a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const p=path.getPointAt((i%49)/48)
   a.setXYZ(i,p.x,p.y+a.getY(i),p.z-a.getY(i)*tuck)
  }
  g.computeVertexNormals()
  mesh(parent,g,material,V())
 }
 // A rounded moulding between an upper and a lower edge. Stations are [x, top y, top z, bottom y, bottom z, bulge].
 function moulding(stations,material){
  const nu=96,nv=18,g=new T.PlaneGeometry(1,1,nu,nv),a=g.attributes.position,uv=g.attributes.uv,size=.003*8
  const curve=k=>new T.CatmullRomCurve3(stations.map(p=>V(p[0],p[k],p[k+1])),false,'centripetal'),top=curve(1),low=curve(3),lower=[]
  for(let i=0;i<=nu;i++){
   const A=top.getPoint(i/nu),B=low.getPoint(i/nu),f=i/nu*(stations.length-1),n=Math.min(stations.length-2,Math.floor(f)),bulge=T.MathUtils.lerp(stations[n][5],stations[n+1][5],f-n)
   lower.push(B);let run=0,last
   for(let j=0;j<=nv;j++){
    // Even steps around the curve keep the weave from stretching at the edges.
    const w=(1-Math.cos(Math.PI*j/nv))/2,p=A.clone().lerp(B,w);p.z-=bulge*Math.sin(Math.PI*j/nv)
    if(last)run+=p.distanceTo(last);last=p
    a.setXYZ(j*(nu+1)+i,p.x,p.y,p.z);uv.setXY(j*(nu+1)+i,-p.x/size,-run/size)
   }
  }
  g.computeVertexNormals();mesh(car,g,material,V())
  mesh(car,new T.TubeGeometry(new T.CatmullRomCurve3(lower),96,.0014,6),satin,V())
 }
 const satin=new T.MeshStandardMaterial({color:0xaeb2b6,metalness:.9,roughness:.28,side:T.DoubleSide})
 const twill=weave();twill.repeat.set(1,1)
 const carbon=new T.MeshPhysicalMaterial({color:0xb8b8b8,map:twill,emissiveMap:twill,emissive:0,bumpMap:twill,bumpScale:.5,roughness:.42,metalness:.3,clearcoat:1,clearcoatRoughness:.06,side:T.DoubleSide})
 carbon.userData.gloss=1
 // The long passenger strip and the red-blue climate bar sit on different dash levels.
 const passenger=[[-.207,.901,.541],[-.32,.901,.554],[-.54,.902,.569],[-.717,.902,.578]]
 ribbon(car,passenger,.027,strip)
 // Thin strip under the center display.
 const below=[[.19,.917,.581],[.09,.917,.571],[0,.917,.558],[-.1,.917,.541],[-.18,.917,.525]]
 ribbon(car,below,.008,crystal)
 ribbon(car,[[.718,.9,.582],[.661,.901,.589],[.54,.901,.597]],.024,lightStrip)
 ribbon(car,[[.2,.867,.535],[.09,.867,.523],[0,.867,.508],[-.1,.867,.49],[-.196,.867,.473]],.028,bar)
 // Carbon is a thick rounded pad: slim under the climate bar, then full height below the light strips.
 const joystick=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasMap(256,128,c=>{
  c.fillStyle='#050607';c.beginPath();c.ellipse(128,64,112,44,0,0,7);c.fill();c.strokeStyle='#33373b';c.lineWidth=3;c.stroke()
  c.strokeStyle='#eef2f5';c.lineWidth=8;c.beginPath();c.moveTo(96,62);c.lineTo(128,38);c.lineTo(160,62);c.stroke()
  c.fillStyle='#eef2f5';for(const d of [-1,1]){c.beginPath();c.moveTo(128+d*88,72);c.lineTo(128+d*70,62);c.lineTo(128+d*70,82);c.fill()}
 })})
 const badge=new T.MeshBasicMaterial({map:canvasMap(512,80,c=>{c.fillStyle='#0a1a33';c.fillRect(0,0,512,80);c.fillStyle='#8fc0ff';c.font='600 50px Arial, sans-serif';c.textAlign='center';c.fillText('Bowers & Wilkins',256,57)})})
 const barPath=[[.2,.535],[.09,.523],[0,.508],[-.1,.49],[-.196,.473]],along=(y,lift)=>barPath.map(([x,z])=>[x,y,z-lift])
 moulding([[.2,.852,.532,.797,.528,.012],[.09,.852,.52,.797,.517,.012],[0,.852,.505,.797,.504,.012],[-.1,.852,.487,.797,.488,.012],[-.185,.852,.471,.797,.475,.013],
  [-.215,.86,.47,.798,.478,.02],[-.245,.882,.494,.799,.488,.032],[-.33,.886,.53,.801,.505,.042],[-.45,.886,.552,.802,.52,.046],[-.55,.886,.565,.803,.531,.047],[-.69,.886,.575,.805,.547,.045],[-.722,.88,.578,.812,.556,.022]],carbon)
 moulding([[.735,.88,.578,.818,.556,.02],[.705,.887,.582,.812,.552,.04],[.6,.888,.592,.81,.556,.045],[.4,.888,.6,.808,.556,.045],[.3,.886,.6,.806,.55,.03]],carbon)
 ribbon(car,along(.887,.002),.012,satin)
 for(const side of [1,-1]){
  // Photos show no light strip on the rear doors.
  ribbon(car.getObjectByName(side===1?'FrontLeft':'FrontRight'),[[.74,-.09],[.75,.01],[.755,.2],[.748,.34],[.74,.55]].map(([x,z])=>[x*side,.905,z]),.012,crystal)
 // Lit speaker ring and maker's badge on the rear door.
  const rear=car.getObjectByName(side===1?'RearLeft':'RearRight')
  const glow=mesh(rear,new T.TorusGeometry(.027,.0011,8,56),light,rear.worldToLocal(V(side*.694,.805,-.47)));glow.rotation.y=-side*(Math.PI/2-.1)
  const name=mesh(rear,new T.PlaneGeometry(.042,.0066),badge,rear.worldToLocal(V(side*.6855,.762,-.531)));name.rotation.y=-side*(Math.PI/2-.08)
  const ring=mesh(car,new T.TorusGeometry(.041,.00145,8,64,Math.PI*1.65),light,V(side*.045,.675,.42))
  ring.rotation.set(Math.PI/2,0,side===1?Math.PI*1.175:Math.PI*.175)
  const usb=mesh(car,new T.BoxGeometry(.01,.001,.004),alloy,V(side*.008,.732,.342))
  mesh(car,new T.BoxGeometry(.008,.001,.0024),base,usb.position.clone().add(V(0,.0005,0)))
  const bevel=mesh(car,new T.TorusGeometry(.043,.0018,8,64),alloy,V(side*.045,.672,.42))
  bevel.rotation.x=Math.PI/2
  // The outlets are hidden. Only a small joystick shows below each one.
  for(const [x,y,z] of [[side*.045,.786,.537+side*.008],[side*.6,.788,.565]]){
   const stick=mesh(car,new T.PlaneGeometry(.036,.018),joystick,V(x,y,z));stick.rotation.set(.75,Math.PI-.17,0,'YXZ')
  }
 }
 mesh(car,new T.BoxGeometry(.021,.0025,.0025),light,V(0,.675,.441))
 const pad=new T.MeshStandardMaterial({roughness:.78,color:0x14171a})
 // Phone tray: an octagonal rubber mat low in its well, with slanted ribs that meet in the middle and two ridges.
 const cut=[[-.088,.045],[-.066,.067],[.066,.067],[.088,.045],[.088,-.045],[.066,-.067],[-.066,-.067],[-.088,-.045]]
 const octagon=k=>{const o=new T.Shape();cut.forEach(([x,y],i)=>o[i?'lineTo':'moveTo'](x*k,y*k));o.closePath();return new T.ShapeGeometry(o)}
 const edge=mesh(car,octagon(1.025),satin,V(0,.6675,.531));edge.rotation.x=-Math.PI/2
 const grooves=canvasMap(1024,780,c=>{
  c.fillStyle='#0b0d10';c.fillRect(0,0,1024,780);c.lineWidth=15
  for(const side of [-1,1]){
   c.save();c.beginPath();c.rect(side<0?0:512,0,512,780);c.clip()
   for(let i=-20;i<60;i++){const x=i*42;c.strokeStyle='#30343a';c.beginPath();c.moveTo(512+side*x,0);c.lineTo(512+side*(x+(side<0?90:420)),780);c.stroke()}
   c.restore()
  }
 })
 grooves.anisotropy=8
 const rubber=octagon(1),place=rubber.attributes.position,uv=rubber.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,place.getX(i)/.176+.5,place.getY(i)/.134+.5)
 pad.color.set(0xffffff);pad.map=pad.bumpMap=grooves;pad.bumpScale=.6
 const mat=mesh(car,rubber,pad,V(0,.6685,.531));mat.rotation.x=-Math.PI/2
 for(const [x,w] of [[-.018,.05],[.018,.07]]){const ridge=mesh(car,new T.BoxGeometry(.004,.006,w),base,V(x,.671,.531));ridge.rotation.y=.12}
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
 // Double seam along the front edge of the armrest.
 const cross=new T.InstancedMesh(new T.BoxGeometry(.0033,.00064,.00076),seam,4*17)
 for(let i=0;i<cross.count;i++){
  const x=(.02+(i%17)*.0048)*(i<34?1:-1),z=.058-(i%34<17?0:.0055)-Math.abs(x)**2*.9
  cross.setMatrixAt(i,new T.Matrix4().makeRotationY(Math.sign(x)*Math.abs(x)*1.8).setPosition(x,.7512-175*x**4-(.07-z)*.09,z))
 }
 car.add(cross)
 const wash=canvasMap(256,256,c=>{
  const g=c.createRadialGradient(128,128,5,128,128,128)
  g.addColorStop(0,'#ffffff96');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,256,256)
 })
 const spill=new T.MeshBasicMaterial({map:wash,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const trayGlow=spill.clone()
 for(const side of [-1,1]){
  const floor=mesh(car,new T.PlaneGeometry(.49,.45),spill,V(side*.412,.375,.571))
  floor.rotation.x=-Math.PI/2
 }
 const tray=mesh(car,new T.PlaneGeometry(.2,.15),trayGlow,V(0,.673,.528))
 tray.rotation.x=-Math.PI/2
 const bounce=new T.PointLight(0x356dff,0,1.24,1.6)
 bounce.position.set(0,.745,.545);car.add(bounce)
 const windshield=canvasMap(1024,128,c=>{
  const g=c.createLinearGradient(0,0,0,128)
  g.addColorStop(0,'#ffffff00');g.addColorStop(.45,'#ffffff55');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(10,0,317,128);c.fillRect(782,0,228,128)
 })
 const reflection=new T.MeshBasicMaterial({map:windshield,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
 ribbon(car,[[.591,1.117,.727],[.29,1.121,.79],[0,1.122,.805],[-.29,1.121,.79],[-.59,1.117,.727]],.025,reflection)
 // Soft light around every strip.
 const fade=canvasMap(512,64,c=>{
  const g=c.createLinearGradient(0,0,0,64);for(const [v,a] of [[0,0],[.25,.12],[.42,.55],[.5,.8],[.58,.55],[.75,.12],[1,0]])g.addColorStop(v,'rgba(255,255,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,512,64);c.globalCompositeOperation='destination-in';const e=c.createLinearGradient(0,0,512,0);for(const [v,a] of [[0,0],[.06,1],[.94,1],[1,0]])e.addColorStop(v,'rgba(0,0,0,'+a+')');c.fillStyle=e;c.fillRect(0,0,512,64)
 })
 const halo=new T.MeshBasicMaterial({map:fade,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}),warm=halo.clone();warm.color.set(0xff3a2a)
 const nearer=(pts,d)=>pts.map(([x,y,z])=>[x,y,z-d])
 ribbon(car,nearer(passenger,.012),.12,halo);ribbon(car,nearer(below,.012),.05,halo);ribbon(car,nearer(along(.867,0).slice(0,3),.012),.1,halo);ribbon(car,nearer(along(.867,0).slice(2),.012),.1,warm)
 for(const side of [1,-1])ribbon(car.getObjectByName(side===1?'FrontLeft':'FrontRight'),[[.728,-.09],[.738,.01],[.743,.2],[.736,.34],[.728,.55]].map(([x,z])=>[x*side,.905,z]),.09,halo)
 return ()=>{
  const state=[s.signal,s.defrost,s.rearHeat,s.fan].join()
  if(state!==previous){climateBar(center.image.getContext('2d'));center.needsUpdate=true;previous=state}
  const now=[s.ambient,s.brightness,s.high,s.lights,s.fog].join()
  if(now!==lamps){lightBar(lightMap.image.getContext('2d'));lightMap.needsUpdate=true;lamps=now}
  const age=s.time-s.welcome
  const awake=s.damage.burn>.15?0:s.seated||s.panels.FrontLeft?1:Math.max(0,1-age/4)
  const level=awake*s.brightness/5
  const flash=s.boot?Math.sin(Math.PI*s.boot/1.7):0
  light.color.set(colors[s.ambient]).lerp(new T.Color(0x22dbff),flash*.8).multiplyScalar(level*(s.night?1.6:1.05)+.008)
  crystal.color.copy(light.color)
  bar.color.setScalar(.012+level*1.45);lightStrip.color.setScalar(.012+awake)
  bounce.color.copy(light.color);bounce.intensity=s.night?.16:.04
  spill.color.copy(light.color);spill.opacity=s.night?.6:.14
  trayGlow.color.copy(light.color);trayGlow.opacity=s.night?.9:.55
  // At night the strips burn brighter, light the trim around them and show in the lacquer.
  if(s.night)crystal.color.set(core[s.ambient]).multiplyScalar(level*2.1+.008)
  strip.color.copy(crystal.color);if(s.night)bar.color.multiplyScalar(1.9)
  halo.visible=s.night;halo.color.set(colors[s.ambient]).multiplyScalar(level*.55);warm.visible=s.night;warm.opacity=level*.3
  carbon.emissive.set(colors[s.ambient]).lerp(new T.Color(0xffffff),.45);carbon.emissiveIntensity=s.night?level*.75:0
  reflection.color.copy(light.color);reflection.opacity=s.night?.18:.025
 }
}
