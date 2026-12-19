import {telemetry,measure} from './telemetry.mjs'
import {assistance,assistKeys,assistCommand,assist,disengage} from './assist.mjs'
import {MathUtils} from 'three'
import {course,obstacles,city,closest,roadside} from './course.mjs'
export {course,length,next,obstacles} from './course.mjs'
import {standard,presets,setup,settings,field,lowest,redline,shift,powertrain,energy} from './powertrain.mjs'
export {power} from './powertrain.mjs'
const {clamp,damp}=MathUtils
export const doors=['FrontLeft','FrontRight','RearLeft','RearRight','Hood','Trunk']
export const modes=['Road','Sport','Track']
export const tick=1/120
export function initial(){
 const origin=course[0]
 return {x:city?origin.x+1.95*origin.nx:-14,z:city?origin.z+1.95*origin.nz:0,yaw:city?Math.atan2(-origin.nz,origin.nx):.24,dusk:city,offRoute:false,v:0,spin:0,yawRate:0,steer:0,angle:0,gas:0,brake:0,slip:0,pitch:0,roll:0,
  seated:false,belt:false,park:true,gear:'P',ratio:1,shift:0,boot:0,ready:false,ice:false,rpm:0,charge:86,fuel:78,
  mode:0,...assistance(),...standard,presets:presets.slice(),heat:90,holdCharge:86,electricShare:0,
  cold:false,warm:10000,launch:0,cooldown:0,boost:null,boostTime:0,boostPull:false,
  lateral:0,ax:0,ay:0,rearAngle:0,frontForce:0,rearForce:0,intervention:false,
  welcome:-10,high:false,lights:1,signal:0,wiper:0,rain:false,night:false,motion:true,
  temp:21,passengerTemp:21,rearTemp:[21,21],mirrorSide:0,mirrors:[[0,0],[0,0]],fan:2,defrost:false,fanBefore:2,rearHeat:false,ambient:0,brightness:3,panels:{},opening:{},windows:[false,false,false,false],glass:[0,0,0,0],
  time:0,index:0,...telemetry(),impact:0}
}
export const shut=s=>doors.every(k=>!s.panels[k]&&!s.opening[k])
export const lit=s=>s.lights===2||s.lights===1&&s.ready&&(s.night||s.rain)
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
 const stopped=Math.hypot(s.v,s.lateral)<.1
 if(assistKeys.includes(k))return assistCommand(s,k)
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
  if(s.ready||s.boot){if(s.cold)s.warm=0;s.welcome=s.time;s.ready=false;s.boot=0;s.park=true;s.ice=false;s.rpm=0;return}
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
 else if(['rain','night','motion','dusk'].includes(k))s[k]=!s[k]
}
// shortcut: single-body contacts approximate impacts until per-wheel collision shapes are available.
function contact(s,nx,nz,penetration){
 s.x+=nx*penetration;s.z+=nz*penetration
 const toward=Math.sin(s.yaw)*nx+Math.cos(s.yaw)*nz
 const side=Math.cos(s.yaw)*nx-Math.sin(s.yaw)*nz
 if(toward*s.v+side*s.lateral>=0)return
 s.impact=Math.max(s.impact,Math.min(1,-(toward*s.v+side*s.lateral)/8))
 s.lateral=0;s.yawRate=0
 s.v*=Math.max(0,1-1.4*Math.abs(toward))
 if(Math.abs(s.v)<.6)s.v=0
}
function locate(s){
 let best=Infinity
 for(let j=-5,i=s.index;j<=5;j++){
  const k=(i+j+course.length)%course.length,p=course[k],d=(s.x-p.x)**2+(s.z-p.z)**2
  if(d<best){best=d;s.index=k}
 }
 if(city&&best>12){
  s.index=closest(s.x,s.z)
  best=(s.x-course[s.index].x)**2+(s.z-course[s.index].z)**2
 }
 const p=course[s.index],cross=(s.x-p.x)*p.nx+(s.z-p.z)*p.nz
 s.cross=cross
 const pit=s.z> -24&&s.z<62&&s.x<0&&s.x> -26
 if(city){
  s.offRoute=best>17
  if(best>10){
   const {d,nx,nz}=roadside(s.x,s.z)
   if(d>-.93){
    const r=Math.sqrt(best),amount=r-3.15
    if(d+.93<amount)contact(s,-nx,-nz,d+.93)
    else if(amount>0)contact(s,(p.x-s.x)/r,(p.z-s.z)/r,amount)
   }
  }
  return true
 }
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
 return pit||Math.abs(cross)<7.5
}
export function step(s,input){
 const d=tick,u=Math.abs(s.v)
 s.time+=d;s.impact=Math.max(0,s.impact-d*3)
 for(const k of doors)s.opening[k]=clamp((s.opening[k]||0)+(s.panels[k]?d:-d)*1.24,0,1)
 s.glass.forEach((v,i)=>s.glass[i]=clamp(v+(s.windows[i]?d:-d)*.65,0,1))
 if(s.boot>0){s.boot=Math.max(0,s.boot-d);if(!s.boot)s.ready=true}
 const grip=(locate(s)?1:.52)*(s.rain?.72:1)
 input=assist(s,input,grip,d)
 const engaged=s.ready&&!s.park&&'DMR'.includes(s.gear)
 const brake=+input.brake||0,gas=+input.gas||0
 if(s.boost){
  if(gas>.2)s.boostPull=true
  if(brake||!engaged||!gas&&(s.boostPull||s.time-s.boostTime>2))cancelBoost(s)
 }
 s.cooldown=Math.max(0,s.cooldown-d)
 if(s.ready)s.warm=Math.min(10000,s.warm+u*d)
 const eligible=engaged&&s.gear==='M'&&s.program===5&&s.drive!==2&&s.dsc>0&&
  s.warm>=10000&&s.heat<105&&s.charge>2&&s.fuel>0&&gas>=.98&&!s.cooldown
 if(s.launch===2){
  if(!eligible||brake||u>200/3.6){s.launch=0;s.cooldown=30}
 }else if(!eligible||s.ratio!==1||u>.2)s.launch=0
 else if(brake>.9)s.launch=1
 else if(s.launch===1&&!brake){s.launch=2;s.brake=0}
 s.brake=damp(s.brake,brake,s.brakes?28:17,d)
 s.steer=damp(s.steer,input.steer||0,s.steering?10:7,d)
 s.angle=s.steer*Math.min(.54,46/(u*u+38))
 s.rearAngle=s.angle*clamp((u-16)*.009,-.11,.065)
 const force=powertrain(s,brake&&!s.launch?0:gas,engaged,d)
 const regen=engaged?(1-s.gas)*Math.min(1,u/4)*[.18,.68,1.35][s.regen]:0
 const braking=regen+s.brake*(s.brakes?12.8:11.2)
 // Axle loads and forces per unit mass. A driven tire shares grip between thrust and cornering.
 const damping=[6,10,15][s.suspension]
 const front=clamp(.52+s.pitch*8.8,.3,.78)
 const gripScale=11.65*grip*(1-Math.abs(s.roll)*.7)
 const f=front*gripScale,r=(1-front)*gripScale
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
 s.yawRate+=((1.45*fy-1.556*ry)/2.25+moment-.18*s.yawRate)*d
 const v=s.v+((s.gear==='R'?-push:push)+s.yawRate*s.lateral)*d
 const drag=.12+.000205*u*u+Math.abs(fy*Math.sin(s.angle))
 s.v=Math.sign(v)*Math.max(0,Math.abs(v)-(decel+drag)*d)
 s.lateral+=(fy+ry-s.yawRate*s.v)*d
 if(s.park||s.gear==='P'||Math.hypot(s.v,s.lateral)<.04&&brake)s.v=s.lateral=s.yawRate=0
 const scale=Math.min(1,(250/3.6)/Math.hypot(s.v,s.lateral))
 s.v*=scale;s.lateral*=scale
 s.ax=!s.v&&!u?0:(s.gear==='R'?-push:push)-Math.sign(v)*(decel+drag)
 s.ay=fy+ry
 s.pitch=damp(s.pitch,-s.ax*.002,damping,d)
 s.roll=damp(s.roll,s.ay*(.003-.00055*s.suspension),damping,d)
 s.yaw+=s.yawRate*d
 s.spin=(s.spin+s.v*d/.36)%(Math.PI*2)
 s.x+=(Math.sin(s.yaw)*s.v+Math.cos(s.yaw)*s.lateral)*d
 s.z+=(Math.cos(s.yaw)*s.v-Math.sin(s.yaw)*s.lateral)*d
 energy(s,push,Math.min(decel,regen+s.brake*3),u,d)
 measure(s,d,u)
}
