import {telemetry,measure} from './telemetry.mjs'
import {assistance,assistKeys,assistCommand,assist,disengage} from './assist.mjs'
import {MathUtils} from 'three'
import {hold,weatherCommand,weatherNow} from './weather.mjs'
import {bump,damageCommand,strike,suffer,tumble,whole} from './damage.mjs'
import {height,railed,waterDepth} from './ground.mjs'
import {stops} from './stops.mjs'
import {book,law} from './fines.mjs'
import {sideRoad} from './junction.mjs'
import {at,close,crossing,crossings,first,layby,local,REACH,rounding,spacing,spot,STUB,survey,take,world} from './course.mjs'
import {standard,presets,setup,settings,field,lowest,redline,shift,powertrain,energy} from './powertrain.mjs'
export {power} from './powertrain.mjs'
import {remember} from './parking.mjs'
const {clamp,damp}=MathUtils
export const doors=['FrontLeft','FrontRight','RearLeft','RearRight','Hood','Trunk']
export const modes=['Road','Sport','Track']
// Electric front seat adjustments and their lowest setting. The highest is always 1.
export const seatParts={Reach:-1,Height:-1,Back:-1,Tilt:-1,Thigh:0,Width:0,Lumbar:0}
const neutralSeats=()=>Object.fromEntries(['Driver','Passenger'].map(k=>[k,Object.fromEntries(Object.keys(seatParts).map(p=>[p,0]))]))
export const tick=1/120
export const rail=8.3
export function initial(){
 return {x:0,y:0,z:-40,yaw:0,slope:0,bank:0,dusk:false,offRoute:false,v:0,spin:0,yawRate:0,steer:0,angle:0,gas:0,brake:0,slip:0,pitch:0,roll:0,
  seated:false,belt:false,park:true,gear:'P',ratio:1,shift:0,boot:0,ready:false,ice:false,rpm:0,charge:86,fuel:47,use:{fuel:10.25,electric:27.8},outside:18,damage:whole(),fragile:true,
  mode:0,law:book(),...assistance(),...standard,presets:presets.slice(),heat:90,holdCharge:86,electricShare:0,
  cold:false,warm:10000,launch:0,cooldown:0,boost:null,boostTime:0,boostPull:false,
  lateral:0,ax:0,ay:0,rearAngle:0,frontForce:0,rearForce:0,intervention:false,
  welcome:-10,high:false,lights:1,signal:0,wiper:4,rain:false,night:false,motion:true,...weatherNow(),
  temp:21,passengerTemp:21,rearTemp:[21,21],mirrorSide:0,mirrors:[[0,0],[0,0]],fan:2,defrost:false,fanBefore:2,rearHeat:false,fog:false,childLock:false,ambient:0,brightness:3,
  flap:false,flapOpen:0,plug:false,locked:false,wink:0,package:false,laneAssist:true,
  seatHeat:0,seatVent:0,rightHeat:0,rightVent:0,wheelHeat:false,seats:neutralSeats(),pose:neutralSeats(),seatSide:0,glove:false,gloveOpen:0,reading:[false,false],blind:false,blindShut:0,fold:false,folded:0,panels:{},opening:{},windows:[false,false,false,false],glass:[0,0,0,0],
  surface:'asphalt',dig:0,water:0,jolt:[0,0,0],solids:[],time:0,index:0,...telemetry(),impact:0}
}
export const shut=s=>doors.every(k=>!s.panels[k]&&!s.opening[k])
export const lit=s=>s.lights===2||s.lights===1&&s.ready&&(s.night||s.rain||s.snowfall>.1||s.daylight<.75)
export const speed=s=>Math.round(Math.hypot(s.v,s.lateral)*3.6)
export const gear=s=>s.gear+('DM'.includes(s.gear)?s.ratio:'')
function apply(s,values){
 Object.assign(s,values)
 if('DM'.includes(s.gear))s.gear=s.program>=3?'M':'D'
 if(values.hybrid===2)s.holdCharge=s.charge
}
function cancelBoost(s){
 apply(s,s.boost);s.boost=null
}
export const topSpeed=s=>s.package?305:250
// Charge flows at 7.4 kW into 18.6 kWh. One second of play is one minute at the wallbox.
export const chargeMinutes=s=>Math.ceil((100-s.charge)/100*18.6/7.4*60)
export function driveStatus(s){
 const launch=s.launch===1?'⚑ LAUNCH READY':s.launch===2?'⚑ LAUNCH':s.cooldown?'Cooldown '+Math.ceil(s.cooldown)+' s':s.warm<10000?'Warm-up '+((10000-s.warm)/1000).toFixed(1)+' km':s.heat>=105?'HOT':''
 return [s.boost?'BOOST':launch,settings.Program[s.program],settings.Drive[s.drive],'DSC '+settings.DSC[s.dsc],Math.round(s.heat)+'°C'].filter(Boolean).join(' · ')
}
export function confirmation(s,k){
 if(k==='Track')return 'Enter TRACK and disable driver assistance?'
 if((k==='M1'||k==='M2')&&s.presets[+k[1]-1].dsc>s.dsc)return 'Recall '+k+' with reduced stability assistance?'
}
export function command(s,k,braking=false,confirmed=false){
 const prompt=confirmation(s,k)
 if(prompt&&!confirmed)return prompt
 if(s.boost&&(k in settings||['M1','M2','Up','Down','D','M','N','Boost'].includes(k))){
  cancelBoost(s)
  if(k==='Boost')return
 }
 const stopped=Math.hypot(s.v,s.lateral)<.1,refused=damageCommand(s,k)
 if(refused||k==='Repair'||k==='Refuel')return refused
 if(assistKeys.includes(k))return assistCommand(s,k)
 if(weatherCommand(s,k))return
 if(k==='Road'){
  if(!s.offRoute&&s.dig<.2)return 'The car is on the road'
  // To the right lane beside the car, or a little further back if somebody is there
  let i=s.index
  while(i>first+12&&s.traffic.some(c=>Math.hypot(c.x-at(i).x,c.z-at(i).z)<12))i-=5
  const p=at(i=Math.max(first+12,i))
  disengage(s);Object.assign(s,{index:i,x:p.x-2.65*p.nx,z:p.z-2.65*p.nz,yaw:Math.atan2(-p.nz,p.nx),v:0,lateral:0,yawRate:0,dig:0,trail:[],task:null})
  if(!s.ready){s.gear='P';s.park=true}
  return
 }
 if(k==='Lock'){
  if(s.locked){s.locked=false;s.welcome=s.time;s.wink=s.time+1.2;return}
  if(s.seated)return 'Leave the car to lock it'
  if(s.ready||s.boot||s.task)return 'Switch off first'
  if(!shut(s))return 'Close all panels first'
  s.locked=true;s.wink=s.time+.4
 }else if(doors.includes(k)){
  if(s.locked)return 'Unlock the car first'
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  s.panels[k]=!s.panels[k]
  if(k==='FrontLeft'&&s.panels[k])s.welcome=s.time
 }else if(k==='Flap'){
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  if(s.plug)return 'Unplug the cable first'
  if(s.locked)return 'Unlock the car first'
  s.flap=!s.flap
 }else if(k==='Plug'){
  if(!s.flap)return 'Open the charging flap first'
  s.plug=!s.plug
 }else if(k==='Fold'){
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  s.fold=!s.fold
 }else if(k==='Belt'){
  if(!s.seated)return 'Enter the driver’s seat'
  s.belt=!s.belt
 }else if(k==='Start'){
  if(!s.seated)return 'Enter the driver’s seat'
  if(!stopped||s.gear!=='P')return 'Stop and select Park first'
  if(s.ready||s.boot){if(s.cold)s.warm=0;s.welcome=s.time;s.ready=false;s.boot=0;s.park=true;s.ice=false;s.rpm=0;return}
  if(!shut(s))return 'Close all panels and wait for them to latch'
  if(!s.belt)return 'Fasten your seat belt'
  if(s.water>.45)return 'The engine stands in water · Backspace brings you back to the road'
  if(!braking)return 'Hold S or the brake pedal'
  s.boot=1.7
 }else if(['P','R','N','D','M'].includes(k)){
  if(!s.ready)return 'Start the car first'
  if(!stopped&&(k==='P'||k==='R'||s.v<0&&k!=='N'))return 'Stop before changing direction'
  if(k!=='P'&&s.flap)return s.plug?'Unplug the cable first':'Close the charging flap first'
  if(k!=='P'&&k!=='N'){
   if(!shut(s)||!s.belt)return 'Close all panels and fasten your belt'
   if(stopped&&!braking)return 'Hold the brake while selecting a gear'
  }
  if(!stopped&&s.gear==='N'&&'DM'.includes(k))s.ratio=lowest(speed(s))
  if('DM'.includes(k))s.program=s.program%3+(k==='M'?3:0)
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
  s.gear='M';s.program=3+s.program%3;shift(s,n)
 }else if(k==='Mode'||k==='Track'){disengage(s);s.mode=k==='Track'?2:s.mode===0?1:0}
 else if(k in settings){
  const name=field(k)
  if(k==='Drive'&&s.dsc===0)return 'Select MDM or DSC Off for 4WD Sport'
  const value=(s[name]+1)%(k==='Drive'?1+s.dsc:settings[k].length)
  apply(s,{[name]:value})
  s.drive=Math.min(s.drive,s.dsc)
 }else if(k==='M1'||k==='M2')apply(s,s.presets[+k[1]-1])
 else if(k==='Save1'||k==='Save2')s.presets[+k[4]-1]=setup(s.boost||s)
 else if(k==='Cold'){
  if(s.ready||s.boot)return 'Switch off first'
  s.cold=!s.cold;s.warm=s.cold?0:10000;s.heat=s.cold?25:90
 }else if(k==='Boost'){
  if(!s.ready||!'DM'.includes(s.gear)||s.v*3.6<30||s.v*3.6>150||braking||s.launch||s.park)return 'Boost requires Drive at 30–150 km/h'
  s.boost=setup(s);s.boostTime=s.time;s.boostPull=false
  apply(s,{...presets[1],drive:s.drive,dsc:s.dsc})
  shift(s,lowest(s.v*3.6))
 }
 else if(k==='Lights'){s.high=false;s.lights=(s.lights+1)%3}
 else if(k==='High'){s.high=!s.high;if(s.high)s.lights=2}
 else if(k==='Fog')s.fog=!s.fog
 else if(k==='Wiper')s.wiper=(s.wiper+1)%5
 else if(['Left','Right','Hazard'].includes(k)){
  const n=['','Left','Right','Hazard'].indexOf(k)
  s.signal=s.signal===n?0:n
 }else if(k.startsWith('Window')){
  // A switch lowers, raises or stops the glass. The plain name toggles it.
  const [,name,way]=k.match(/^Window(.*?)(Up|Down|Stop)?$/),i=doors.indexOf(name)
  if(s.damage.glass[i])return 'The window is broken'
  if(i>=0&&i<4)s.windows[i]=way==='Stop'?s.glass[i]:way?way==='Down':!s.windows[i]
 }else if(k==='Warm'||k==='Cool')s.temp=clamp(s.temp+(k==='Warm'?1:-1),16,30)
 else if(k==='PassengerWarm'||k==='PassengerCool')s.passengerTemp=clamp(s.passengerTemp+(k==='PassengerWarm'?1:-1),16,30)
 else if(/^Back(Left|Right)(Warm|Cool)$/.test(k)){
  const i=k.includes('Left')?0:1
  s.rearTemp[i]=clamp(s.rearTemp[i]+(k.endsWith('Warm')?1:-1),16,30)
 }
 else if(k==='MirrorSide')s.mirrorSide=1-s.mirrorSide
 else if(k==='MirrorL'||k==='MirrorR')s.mirrorSide=+(k==='MirrorR')
 else if(k==='MirrorReset')s.mirrors=[[0,0],[0,0]]
 else if(k==='ChildLock')s.childLock=!s.childLock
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
 else if(['SeatHeat','SeatVent','RightHeat','RightVent'].includes(k)){
  const name=k[0].toLowerCase()+k.slice(1),other=name.replace(/Heat|Vent/,m=>m==='Heat'?'Vent':'Heat')
  s[name]=(s[name]+1)%4
  if(s[name])s[other]=0
 }
 else if(k==='WheelHeat')s.wheelHeat=!s.wheelHeat
 else if(/^(Driver|Passenger)\w+[+-]$/.test(k)){
  const [,side,part,way]=k.match(/^(Driver|Passenger)(\w+)([+-])$/)
  // Rounding keeps repeated steps from drifting off zero.
  if(part in seatParts)s.seats[side][part]=clamp(Math.round(s.seats[side][part]*5+(way==='+'?1:-1))/5,seatParts[part],1)
 }
 else if(k==='SeatSide')s.seatSide=1-s.seatSide
 else if(k==='SeatReset')s.seats=neutralSeats()
 else if(k==='Glove')s.glove=!s.glove
 // Left and right map lamp. The plain command switches both.
 else if(k==='ReadingLeft')s.reading[0]=!s.reading[0]
 else if(k==='ReadingRight')s.reading[1]=!s.reading[1]
 else if(k==='Reading')s.reading.fill(!s.reading.some(Boolean))
 else if(k==='Blind')s.blind=!s.blind
 else if(k==='Package')s.package=!s.package
 else if(k==='LaneAssist')s.laneAssist=!s.laneAssist
 else if(k==='Color')s.ambient=(s.ambient+1)%5
 else if(k==='Dim')s.brightness=(s.brightness+1)%6
 else if(k==='motion')s[k]=!s[k]
}
// One obstacle touching the car at (a,b): push it out, then let the crash take its course.
function contact(s,nx,nz,penetration,a=0,b=0,what=''){
 s.x+=nx*penetration;s.z+=nz*penetration
 const D=s.damage,before=D.front+D.rear+D.left+D.right
 strike(s,nx,nz,a,b,what)
 // The crushed length brings the car closer to the obstacle.
 const crushed=D.front+D.rear+D.left+D.right-before;s.x-=nx*crushed;s.z-=nz*crushed
}
function locate(s){
 let best=Infinity
 for(let j=-5,i=s.index;j<=5;j++){
  const k=Math.max(first,i+j),p=at(k),d=(s.x-p.x)**2+(s.z-p.z)**2
  if(d<best){best=d;s.index=k}
 }
 // Far off the road another stretch of it may be nearer.
 if(best>400)for(let k=Math.max(first,s.index-400),end=k+800;k<end;k+=8){const p=at(k),d=(s.x-p.x)**2+(s.z-p.z)**2;if(d<best){best=d;s.index=k}}
 let p=at(s.index),cross=(s.x-p.x)*p.nx+(s.z-p.z)*p.nz,corner
 const c=crossing(s.index)
 if(c){
  corner=rounding(c,s.x,s.z)
  for(const [k,arm] of c.arms.entries()){
   const dx=s.x-c.x,dz=s.z-c.z,along=dx*Math.sin(arm.yaw)+dz*Math.cos(arm.yaw)
   if(along<14)continue
   if(!c.closed){
    if(!arm.points.some((q,i)=>i<REACH&&i%3===0&&(s.x-q.x)**2+(s.z-q.z)**2<70))continue
    take(c,arm)
    // Everybody keeps the road they are on, whichever of them is the route now.
    const old=sideRoad(c,c.arms[k].points);for(const car of s.traffic){if(!car.turning)car.aim=null;if(car.road?.points===arm.points)car.road=null;else if(!car.road&&(car.m>c.i*spacing||car.turning&&car.dir>0))car.road=old}
    s.index=c.i;return locate(s)
   }
   // On the closed stub of a road not taken
   let best=(s.x-p.x)**2+(s.z-p.z)**2
   for(const q of arm.points){const d=(s.x-q.x)**2+(s.z-q.z)**2;if(d<best){best=d;p=q}}
   const e=arm.points[STUB-3];wall(s,e.x,e.z,-e.nz,e.nx,8.8,'barrier')
  }
  cross=(s.x-p.x)*p.nx+(s.z-p.z)*p.nz
 }
 for(const c of crossings)if(!c.closed&&s.index>c.i+130)close(c)
 s.cross=cross;s.water=0
 // Barrier across the closed end behind the start
 if(s.index<first+9){const e=at(first+2);wall(s,e.x,e.z,-e.nz,e.nx,8.8,'barrier')}
 const area=layby(s.index),q=area&&local(area,s.x,s.z)
 const pit=q&&q.z> -52&&q.z<62&&q.x<0&&q.x> -(q.z<6?stops[area.stop].yard:20.8)
 if(q&&area.stop!=='home'&&q.z>4&&q.z<66){const w=world(area,-20.8,35.5);wall(s,w.x,w.z,Math.cos(area.yaw),-Math.sin(area.yaw),29.5,'wall',.4)}
 const side=Math.sign(cross)||1
 if(corner){
  // Only a town has fences round its corners.
  if(p.town>.5)wall(s,s.x+corner.nx*(corner.d-rail),s.z+corner.nz*(corner.d-rail),corner.nx,corner.nz,1,'fence')
 }else if(!(pit&&cross<0)&&railed(p,side))wall(s,p.x+side*rail*p.nx,p.z+side*rail*p.nz,p.nx,p.nz,3,p.town>.5?'fence':'guardrail')
 s.parked=!!pit&&q.x< -7.5;s.stop=s.parked?area.stop:''
 const away=pit?0:corner?corner.d:Math.abs(cross),co=Math.cos(s.yaw),si=Math.sin(s.yaw)
 s.offRoute=away>9.5
 // Beside the road and at the stops stand things to run into.
 if(pit||away>=8.6)for(const q of s.solids)hit(s,q)
 if(away<8.6){
  // Height under the car and the slope along and across it.
  const along=(s.z-p.z)*p.nx-(s.x-p.x)*p.nz
  s.y=p.y+p.grade*along
  s.slope=p.grade*(p.nx*co-p.nz*si);s.bank=-p.grade*(p.nz*co+p.nx*si)
  s.surface=away<7.5?p.dirt>.5?p.desert>.5?'sandy':'dirt':'asphalt':'grass'
  return
 }
 const under=(a,b)=>height(s.x+a*si+b*co,s.z+a*co-b*si),front=under(1.5,0),back=under(-1.5,0),left=under(0,.9),right=under(0,-.9)
 s.y=(front+back)/2;s.slope=clamp((front-back)/3,-.9,.9);s.bank=clamp((left-right)/1.8,-.9,.9)
 survey(s.x,s.z)
 const beach=spot.sea!==undefined&&spot.out>.4&&s.y<spot.sea+4
 // The car does not go for a swim: where the water would close over the bonnet, it goes no further.
 s.water=waterDepth(s.x,s.z,s.y);survey(s.x,s.z)
 if(s.water>.95){const gx=s.slope*si+s.bank*co,gz=s.slope*co-s.bank*si,l=Math.hypot(gx,gz)||1;contact(s,gx/l,gz/l,.02)}
 s.surface=spot.desert>.5||beach?'sand':spot.town>.5&&spot.d<12.6?'asphalt':'grass'
}
// Thin barrier through (x,z) with its normal, solid from both sides and `half` long each way. The car's corners stop at it.
function wall(s,x,z,nx,nz,half,what,thick=.12){
 const t=(s.x-x)*nx+(s.z-z)*nz,way=t<0?-1:1,nf=way*(Math.sin(s.yaw)*nx+Math.cos(s.yaw)*nz),ns=way*(Math.cos(s.yaw)*nx-Math.sin(s.yaw)*nz)
 const long=2.5-(nf<0?s.damage.front:s.damage.rear),broad=.98-(ns<0?s.damage.left:s.damage.right),reach=thick+long*Math.abs(nf)+broad*Math.abs(ns)
 // A corner touches first, unless a whole side lies flat against it.
 if(Math.abs(t)<reach&&Math.abs((s.x-x)*nz-(s.z-z)*nx)<half+.9)contact(s,way*nx,way*nz,Math.min(.25,reach-Math.abs(t)),-long*clamp(nf*6,-1,1),-broad*clamp(ns*6,-1,1),what)
}
// Trees and rocks are circles, houses rectangles. The car is three circles in a row.
function hit(s,q){
 for(const at of [1.55-s.damage.front,0,s.damage.rear-1.55]){
  const dx=s.x+at*Math.sin(s.yaw)-q.x,dz=s.z+at*Math.cos(s.yaw)-q.z
  if(Math.abs(dx)+Math.abs(dz)>(q.r+q.w+q.l+1)*1.5)continue
  const c=Math.cos(q.yaw),n=Math.sin(q.yaw),x=dx*c-dz*n,z=dx*n+dz*c,ex=x-clamp(x,-q.w,q.w),ez=z-clamp(z,-q.l,q.l),d=Math.hypot(ex,ez),deep=q.r+.98-d
  if(deep<=0||d<.001)continue
  const nx=(ex*c+ez*n)/d,nz=(ez*c-ex*n)/d,nf=Math.sin(s.yaw)*nx+Math.cos(s.yaw)*nz,ns=Math.cos(s.yaw)*nx-Math.sin(s.yaw)*nz
  contact(s,nx,nz,Math.min(.25,deep),at-.98*nf,-.98*ns,q.kind||(q.w?'house':'tree'))
 }
}
// Grip compared with dry asphalt, rolling resistance in m/s² and how bumpy it is. Estimates by feel, not measured values.
export const surfaces={
 asphalt:{grip:1,drag:0,rough:0},dirt:{grip:.66,drag:.2,rough:.5},sandy:{grip:.58,drag:.5,rough:.35},
 grass:{grip:.52,drag:.5,rough:.9},sand:{grip:.5,drag:1.3,rough:.5}
}
export function step(s,input){
 const d=tick,u=Math.abs(s.v)
 s.time+=d;s.impact=Math.max(0,s.impact-d*3)
 for(const k of doors)s.opening[k]=clamp((s.opening[k]||0)+(s.panels[k]?d:-d)*1.24,0,1)
 s.glass.forEach((v,i)=>s.glass[i]=v+clamp(s.windows[i]-v,-d*.65,d*.65))
 s.flapOpen=clamp(s.flapOpen+(s.flap?d:-d)*1.3,0,1)
 s.gloveOpen=clamp(s.gloveOpen+(s.glove?d:-d)*1.6,0,1)
 s.blindShut=clamp(s.blindShut+(s.blind?d:-d)*.3,0,1)
 for(const id in s.pose)for(const k in seatParts)s.pose[id][k]+=clamp(s.seats[id][k]-s.pose[id][k],-d*.4,d*.4)
 s.folded=clamp(s.folded+(s.fold?d:-d)*.8,0,1)
 if(s.plug)s.charge=Math.min(100,s.charge+7.4*60*d/669)
 if(s.boot>0){s.boot=Math.max(0,s.boot-d);if(!s.boot)s.ready=true}
 locate(s)
 const loose=surfaces[s.surface],grip=loose.grip*hold(s)
 // Water in the air intake
 if(s.water>.45&&(s.ready||s.boot)){s.ready=s.ice=false;s.boot=0;s.rpm=0;disengage(s);s.damage.news.push('Water in the engine · Backspace brings you back to the road')}
 input=assist(s,suffer(s,input,loose.rough,d),grip,d)
 for(const car of s.traffic)bump(s,car)
 if(s.damage.flip){
  tumble(s,d);s.yaw+=s.yawRate*d
  s.x+=(Math.sin(s.yaw)*s.v+Math.cos(s.yaw)*s.lateral)*d;s.z+=(Math.cos(s.yaw)*s.v-Math.sin(s.yaw)*s.lateral)*d
  s.spin=(s.spin+s.v*d/.36)%(Math.PI*2);s.pitch=s.roll=0;s.jolt=[0,0,0];return
 }
 const run=s.damage.run,moving=Math.min(1,u/2)
 const engaged=s.ready&&!s.park&&'DMR'.includes(s.gear)
 const brake=+input.brake||0,gas=+input.gas||0
 if(s.boost){
  if(gas>.2)s.boostPull=true
  if(brake||!engaged||!gas&&(s.boostPull||s.time-s.boostTime>2))cancelBoost(s)
 }
 s.cooldown=Math.max(0,s.cooldown-d)
 if(s.ready)s.warm=Math.min(10000,s.warm+u*d)
 // BMW allows Launch Control in every setup except 2WD.
 const eligible=engaged&&s.gear!=='R'&&!s.task&&s.drive!==2&&
  s.warm>=10000&&s.heat<105&&s.charge>2&&s.fuel>0&&gas>=.98&&!s.cooldown
 if(s.launch===2){
  if(!eligible||brake||u>200/3.6){s.launch=0;s.cooldown=30}
 }else if(!eligible||s.ratio!==1||u>.2)s.launch=0
 else if(brake>.9)s.launch=1
 else if(s.launch===1&&!brake){s.launch=2;s.brake=0}
 s.brake=damp(s.brake,brake,s.brakes?28:17,d)
 s.steer=damp(s.steer,input.steer||0,s.steering?10:7,d)
 s.angle=s.steer*Math.min(.54,46/(u*u+38))+run.toeF
 // Rear axle steering is limited to 1.5 degrees.
 s.rearAngle=clamp(s.angle*clamp((u-16)*.009,-.11,.065),-.0262,.0262)+run.toeR
 const force=powertrain(s,brake&&!s.launch?0:gas,engaged,d)
 const regen=engaged?(1-s.gas)*Math.min(1,u/4)*[.18,.68,1.35][s.regen]:0
 const braking=regen+s.brake*(s.brakes?12.8:11.2)
 // Axle loads and forces per unit mass. A driven tire shares grip between thrust and cornering.
 const damping=[6,10,15][s.suspension]
 const front=clamp(.52+s.pitch*8.8,.3,.78)
 const gripScale=11.65*grip*(s.damage.slick?.8:1)*(1-Math.abs(s.roll)*.7)
 const f=front*gripScale*run.gripF,r=(1-front)*gripScale*run.gripR
 const beta=Math.atan2(s.lateral,Math.max(2,u))
 const correction=[1,.38,0][s.dsc]
 const split=s.launch===2?front:s.drive===2?0:clamp(front-(s.drive?.24:.08)+Math.abs(beta)*correction,.08,.49)
 const reserve=clamp(Math.abs(s.ay)/gripScale+Math.abs(beta),0,1)*correction
 const available=s.launch===2?.72:Math.sqrt(1-reserve**2*.96)
 const pushF=Math.min(f*available,force*split),pushR=Math.min(r*available,force*(1-split))
 const push=pushF+pushR
 const decel=Math.min(braking,gripScale)
 const fx=pushF-front*decel,rx=pushR-(1-front)*decel
 const lateralGrip=(limit,long)=>Math.sqrt(Math.max(0,limit*limit-long*long))
 const denom=Math.max(3,u)
 const frontSlip=(s.v*Math.tan(s.angle)-s.lateral-1.45*s.yawRate)/denom
 const rearSlip=(s.v*Math.tan(s.rearAngle)-s.lateral+1.556*s.yawRate)/denom
 const fy=lateralGrip(f,fx)*Math.tanh(frontSlip*12)
 const ry=lateralGrip(r,rx)*Math.tanh(rearSlip*14)
 s.frontForce=pushF;s.rearForce=pushR
 s.slip=Math.max(0,force-push)
 const aim=clamp(s.v*(Math.tan(s.angle)-Math.tan(s.rearAngle))/3.006,-gripScale/denom,gripScale/denom)
 const moment=correction*clamp((aim-s.yawRate)*5+beta*8,-6,6)
 s.intervention=!!correction&&(Math.abs(moment)>.7||s.slip>.3)
 s.yawRate+=((1.45*fy-1.556*ry)/2.25+moment+run.pull*moving-.18*s.yawRate)*d
 let v=s.v+((s.gear==='R'?-push:push)-9.81*s.slope+s.yawRate*s.lateral)*d
 // The gearbox does not let the car roll back against its gear.
 if('DM'.includes(s.gear)&&s.v>=0&&v<0||s.gear==='R'&&s.v<=0&&v>0)v=0
 // Spinning wheels dig into deep sand, without DSC until the car is stuck. Gentle throttle climbs out again.
 s.dig=clamp(s.dig+(s.surface!=='sand'?-1:s.slip>.8&&u<6?s.slip*[.02,.13,.2][s.dsc]:-.1-u*.05)*d,0,1)
 // Headwind, water and snow cost energy too.
 const head=11*Math.max(0,s.sky.wind-.2)*(Math.sin(s.yaw)+.35*Math.cos(s.yaw)),air=u-Math.sign(s.v)*head
 const drag=.12+.000205*air*Math.max(0,air)+.02*s.wet+.12*s.snow+run.drag*moving+loose.drag+s.dig*6+Math.min(1,s.water)*(2+u*.9)+Math.abs(fy*Math.sin(s.angle))
 s.v=Math.sign(v)*Math.max(0,Math.abs(v)-(decel+drag)*d)
 // Gusts lean on the side of a fast car.
 s.lateral+=(fy+ry-9.81*s.bank-s.yawRate*s.v+s.gust*Math.min(1.6,u/30)**2*.5)*d
 // Loose ground holds the car sideways as well.
 s.lateral=Math.sign(s.lateral)*Math.max(0,Math.abs(s.lateral)-(loose.drag+s.dig*6)*d)
 if(s.park||s.gear==='P'||Math.hypot(s.v,s.lateral)<.04&&brake)s.v=s.lateral=s.yawRate=0
 const scale=Math.min(1,(topSpeed(s)/3.6)/Math.hypot(s.v,s.lateral))
 s.v*=scale;s.lateral*=scale
 s.ax=!s.v&&!u?0:(s.gear==='R'?-push:push)-Math.sign(v)*(decel+drag)
 s.ay=fy+ry
 s.pitch=damp(s.pitch,-s.ax*.002,damping,d)
 s.roll=damp(s.roll,s.ay*(.003-.00055*s.suspension),damping,d)
 s.yaw+=s.yawRate*d
 s.spin=(s.spin+s.v*d/.36)%(Math.PI*2)
 s.x+=(Math.sin(s.yaw)*s.v+Math.cos(s.yaw)*s.lateral)*d
 s.z+=(Math.cos(s.yaw)*s.v-Math.sin(s.yaw)*s.lateral)*d
 // Bumps shake the whole car
 const shake=loose.rough*Math.min(1,u/9)
 s.jolt=[.014*shake*(Math.sin(s.x*1.9+s.z*.7)+Math.sin(s.z*2.3-s.x*1.1)),.006*shake*Math.sin(s.x*1.3+s.z*2.1),.007*shake*Math.sin(s.z*1.2-s.x*1.7)]
 if(run.shake){const w=run.shake*Math.min(1,u/12);s.jolt[0]+=.004*w*Math.sin(s.spin);s.jolt[2]+=.0025*w*Math.sin(s.spin+1)}
 energy(s,push,Math.min(decel,regen+s.brake*3),u,d)
 remember(s)
 law(s,d)
 measure(s,d,u)
}
