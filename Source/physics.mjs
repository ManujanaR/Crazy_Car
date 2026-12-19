import {CatmullRomCurve3,Vector3,MathUtils} from 'three'
const {clamp,damp}=MathUtils
const route=new CatmullRomCurve3([[0,0],[0,220],[0,480],[14,588],[89,641],[199,619],[250,530],[218,445],[132,380],[129,312],[216,281],[303,321],[405,303],[456,205],[403,131],[260,107],[181,15],[177,-101],[108,-161],[24,-132],[0,-78]].map(([x,z])=>new Vector3(x,0,z)),true)
route.arcLengthDivisions=2000
export const length=route.getLength(), course=route.getSpacedPoints(Math.ceil(length/3)).slice(0,-1)
export const next=i=>course[(i+1)%course.length]
for(const [i,p] of course.entries()){
 const t=next(i).clone().sub(course.at(i-1)).normalize()
 p.nx=t.z;p.nz=-t.x
}
export const obstacles=[[-23,-20,-6,-16],[-22,-16,-21,54],[-21,54,-12,55],[-11,27,-10,28],[-11,32,-10,33]]
export const doors=['FrontLeft','FrontRight','RearLeft','RearRight','Hood','Trunk']
export const modes=['Road','Sport','Track'], power=['Hybrid','Electric','eControl']
export const tick=1/120
export function initial(){
 return {x:-14,z:0,yaw:.24,v:0,spin:0,yawRate:0,steer:0,angle:0,gas:0,brake:0,slip:0,pitch:0,roll:0,
  seated:false,belt:false,park:true,gear:'P',ratio:1,shift:0,boot:0,ready:false,ice:false,rpm:0,charge:86,fuel:78,
  mode:0,hybrid:0,response:0,steering:0,presets:[[1,0,1,1],[2,2,2,1]],welcome:-10,high:false,lights:1,signal:0,wiper:0,rain:false,night:false,motion:true,
  temp:21,passengerTemp:21,rearTemp:[21,21],mirrorSide:0,mirrors:[[0,0],[0,0]],fan:2,defrost:false,fanBefore:2,rearHeat:false,ambient:0,brightness:3,panels:{},opening:{},windows:[false,false,false,false],glass:[0,0,0,0],
  time:0,index:0,lap:0,gate:0,last:0,best:0,impact:0}
}
export const shut=s=>doors.every(k=>!s.panels[k]&&!s.opening[k])
export const lit=s=>s.lights===2||s.lights===1&&s.ready&&(s.night||s.rain)
export const speed=s=>Math.round(Math.abs(s.v)*3.6)
export const gear=s=>s.gear+('DM'.includes(s.gear)?s.ratio:'')
const redline=[0,62,96,144,182,232,300,364,460]
export function command(s,k,braking=false){
 const stopped=Math.abs(s.v)<.1
 if(doors.includes(k)){
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  s.panels[k]=!s.panels[k]
  if(k==='FrontLeft'&&s.panels[k])s.welcome=s.time
 }else if(k==='Belt'){
  if(!s.seated)return 'Enter the driver’s seat'
  if(s.gear!=='P')return 'Select Park first'
  s.belt=!s.belt
 }else if(k==='Start'){
  if(!s.seated)return 'Enter the driver’s seat'
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  if(s.ready||s.boot){s.welcome=s.time;s.ready=false;s.boot=0;s.park=true;s.ice=false;s.rpm=0;return}
  if(!shut(s))return 'Close all panels and wait for them to latch'
  if(!s.belt)return 'Fasten your seat belt'
  if(!braking)return 'Hold S or the brake pedal'
  s.boot=1.7
 }else if(['P','R','N','D','M'].includes(k)){
  if(!s.ready)return 'Start the car first'
  if(!stopped&&(k==='P'||k==='R'||s.v<0&&k!=='N'))return 'Stop before changing direction'
  if(k!=='P'&&k!=='N'){
   if(!shut(s)||!s.belt)return 'Close all panels and fasten your belt'
   if(stopped&&!braking)return 'Hold the brake while selecting a gear'
  }
  if(!stopped&&s.gear==='N'&&'DM'.includes(k))s.ratio=redline.findIndex(limit=>limit>speed(s))
  s.gear=k
  if(stopped)s.ratio=1
 }else if(k==='Park'){
  if(!s.park&&!stopped)return 'Stop before applying the parking brake'
  if(s.park&&(!s.ready||!braking))return 'Start and hold the brake to release'
  s.park=!s.park
 }else if(k==='Up'||k==='Down'){
  if(!'DM'.includes(s.gear))return 'Select Drive first'
  const n=clamp(s.ratio+(k==='Up'?1:-1),1,8)
  if(speed(s)>redline[n])return 'Downshift blocked • high RPM'
  s.gear='M';s.ratio=n;s.shift=.16
 }else if(k==='Mode')s.mode=(s.mode+1)%3
 else if(k==='Hybrid')s.hybrid=(s.hybrid+1)%3
 else if(k==='Response')s.response=(s.response+1)%3
 else if(k==='Steering')s.steering=1-s.steering
 else if(k==='M1'||k==='M2')[s.mode,s.hybrid,s.response,s.steering]=s.presets[+k[1]-1]
 else if(k==='Save1'||k==='Save2')s.presets[+k[4]-1]=[s.mode,s.hybrid,s.response,s.steering]
 else if(k==='Lights'){s.high=false;s.lights=(s.lights+1)%3}
 else if(k==='High'){s.high=!s.high;if(s.high)s.lights=2}
 else if(k==='Wiper')s.wiper=(s.wiper+1)%4
 else if(['Left','Right','Hazard'].includes(k)){
  const n=['','Left','Right','Hazard'].indexOf(k)
  s.signal=s.signal===n?0:n
 }else if(k.startsWith('Window')){
  const i=doors.indexOf(k.slice(6))
  if(i>=0&&i<4)s.windows[i]=!s.windows[i]
 }else if(k==='Warm'||k==='Cool')s.temp=clamp(s.temp+(k==='Warm'?1:-1),16,30)
 else if(k==='PassengerWarm'||k==='PassengerCool')s.passengerTemp=clamp(s.passengerTemp+(k==='PassengerWarm'?1:-1),16,30)
 else if(/^Back(Left|Right)(Warm|Cool)$/.test(k)){
  const i=k.includes('Left')?0:1
  s.rearTemp[i]=clamp(s.rearTemp[i]+(k.endsWith('Warm')?1:-1),16,30)
 }
 else if(k==='MirrorSide')s.mirrorSide=1-s.mirrorSide
 else if(/^Mirror(Up|Down|Left|Right)$/.test(k)){
  const angles=s.mirrors[s.mirrorSide],axis=Number(k==='MirrorUp'||k==='MirrorDown')
  angles[axis]=clamp(angles[axis]+(k==='MirrorUp'||k==='MirrorRight'?.035:-.035),-.28,.28)
 }
 else if(k==='Max'){
  if(s.defrost)s.fan=s.fanBefore
  else{s.fanBefore=s.fan;s.fan=5}
  s.defrost=!s.defrost
 }else if(k==='RearHeat')s.rearHeat=!s.rearHeat
 else if(['Fan','FanDown','FanUp'].includes(k)){
  s.defrost=false
  s.fan=k==='Fan'?(s.fan+1)%6:clamp(s.fan+(k==='FanUp'?1:-1),0,5)
 }
 else if(k==='Color')s.ambient=(s.ambient+1)%5
 else if(k==='Dim')s.brightness=(s.brightness+1)%6
 else if(['rain','night','motion'].includes(k))s[k]=!s[k]
}
// shortcut: single-body contacts approximate impacts until per-wheel collision shapes are available.
function contact(s,nx,nz,penetration){
 s.x+=nx*penetration;s.z+=nz*penetration
 const toward=Math.sin(s.yaw)*nx+Math.cos(s.yaw)*nz
 if(toward*s.v>=0)return
 s.impact=Math.max(s.impact,Math.min(1,-toward*s.v/8))
 s.v*=Math.max(0,1-1.4*Math.abs(toward))
 if(Math.abs(s.v)<.6)s.v=0
}
function locate(s){
 let best=Infinity
 for(let j=-5,i=s.index;j<=5;j++){
  const k=(i+j+course.length)%course.length,p=course[k],d=(s.x-p.x)**2+(s.z-p.z)**2
  if(d<best){best=d;s.index=k}
 }
 const p=course[s.index],cross=(s.x-p.x)*p.nx+(s.z-p.z)*p.nz
 const pit=s.z> -24&&s.z<62&&s.x<0&&s.x> -26
 if(pit){
  if(s.x< -20)contact(s,1,0,-20-s.x)
  for(const [x,z,X,Z] of obstacles){
   const dx=s.x-clamp(s.x,x,X),dz=s.z-clamp(s.z,z,Z),d=Math.hypot(dx,dz)
   if(d<1.9&&d>0)contact(s,dx/d,dz/d,1.9-d)
  }
 }else{
  const sign=Math.sign(cross),limit=10.8-1.4*Math.abs(Math.sin(s.yaw)*p.nx+Math.cos(s.yaw)*p.nz)
  if(Math.abs(cross)>limit)contact(s,-sign*p.nx,-sign*p.nz,Math.abs(cross)-limit)
 }
 if(s.lap)s.lap+=tick
 const t=s.index/course.length
 if(t>.24&&t<.26&&s.gate===1)s.gate=2
 if(t>.49&&t<.51&&s.gate===2)s.gate=3
 if(t>.74&&t<.76&&s.gate===3)s.gate=4
 if(s.z>60&&s.z<61&&Math.abs(s.x)<8&&Math.cos(s.yaw)*s.v>0&&s.gate!==1){
  if(s.gate===4){s.last=s.lap;s.best=Math.min(s.best||Infinity,s.lap)}
  s.lap=tick;s.gate=1
 }
 return pit||Math.abs(cross)<7.5
}
export function step(s,input){
 const d=tick,u=Math.abs(s.v)
 s.time+=d;s.impact=Math.max(0,s.impact-d*3)
 for(const k of doors)s.opening[k]=clamp((s.opening[k]||0)+(s.panels[k]?d:-d)*1.24,0,1)
 s.glass.forEach((v,i)=>s.glass[i]=clamp(v+(s.windows[i]?d:-d)*.65,0,1))
 if(s.boot>0){s.boot=Math.max(0,s.boot-d);if(!s.boot)s.ready=true}
 const grip=(locate(s)?1:.52)*(s.rain?.72:1)
 s.brake=damp(s.brake,+!!input.brake,17,d)
 const engaged=s.ready&&!s.park&&'DMR'.includes(s.gear)
 s.gas=damp(s.gas,engaged&&!input.brake&&input.gas?1:0,7+s.mode*3+s.response*5,d)
 s.steer=damp(s.steer,input.steer||0,5+s.mode+3*s.steering,d)
 s.angle=s.steer*Math.min(.54,34/(u*u+28))
 const aim=s.v*Math.tan(s.angle)/3.006,limit=10.7*grip/Math.max(u,1)
 s.slip=damp(s.slip,Math.max(0,Math.abs(aim)-limit)*u,5,d)
 s.yawRate=damp(s.yawRate,clamp(aim,-limit,limit),9*grip,d)
 s.yaw+=s.yawRate*d
 const km=u*3.6
 if(s.charge<.01&&s.hybrid===1)s.hybrid=0
 s.ice=s.ready&&s.fuel>0&&(s.hybrid!==1&&(s.hybrid===2||s.mode>0||s.gas>(s.ice?.24:.56)||km>135||s.charge<1)||km>140)
 s.shift=Math.max(0,s.shift-d)
 if(s.gear==='D'&&!s.shift){
  const n=s.ratio,point=.38+.55*s.gas+.05*s.mode
  if(n<8&&km>redline[n]*point)s.ratio++
  else if(n>1&&km<redline[n-1]*(point-.12))s.ratio--
  if(s.ratio!==n)s.shift=.13
 }
 const rpm=km*7200/redline[s.ratio]
 s.rpm=damp(s.rpm,s.ice?clamp(engaged?rpm+Math.max(0,1-u/8)*s.gas*2550:800,800,7200):0,10,d)
 const electric=!s.ice,rev=s.gear==='R',cap=rev?30:electric?140:250
 // shortcut: fit the power curve to published sprint times until measured torque data is available.
 const accel=electric?Math.min(3.9,55/Math.max(u,1)):Math.min(9.12,(s.charge>0?185:149)/Math.max(1,u))
 const torque=s.gear==='M'?clamp(1.8*redline[1]/redline[s.ratio]+rpm/7600,.18,1):1
 const force=engaged&&(s.charge>0||s.ice)&&km<cap&&(rpm<7200||rev)?s.gas*accel*torque*(s.shift?.52:1)+Math.max(0,1-u/1.7)*.92:0
 const traction=Math.sqrt(Math.max(.22,1-(s.yawRate*u/(11*grip))**2))
 const push=Math.min(force,10*grip*traction)
 const regen=engaged?(1-s.gas)*Math.min(1,u/4)*(.65+.18*s.mode):0
 const drag=.12+.000205*u*u+regen+s.slip*.32
 const dv=Math.min(11.5*grip,drag+s.brake*11.2)*d
 const v=s.v+(rev?-1:1)*push*d
 const old=s.v
 s.v=s.park||s.gear==='P'?0:Math.sign(v)*Math.max(0,Math.abs(v)-dv)
 s.pitch=damp(s.pitch,clamp((old-s.v)/d,-12,12)*.002,7,d)
 s.roll=damp(s.roll,s.yawRate*s.v*.003,6,d)
 s.spin=(s.spin+s.v*d/.36)%(Math.PI*2)
 s.x+=Math.sin(s.yaw)*s.v*d;s.z+=Math.cos(s.yaw)*s.v*d
 if(s.ready){
  const recovered=Math.min(55,(regen+s.brake*3)*u*1.55)
  const draw=push*u*2.5*(electric?1:s.hybrid===2?0:.21)
  s.charge=clamp(s.charge+(recovered-draw-.75)*d/669,0,100)
  if(s.ice)s.fuel=Math.max(0,s.fuel-(.001+push*u*.00048)*d)
 }
}
