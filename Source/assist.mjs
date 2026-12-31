import {MathUtils} from 'three'
import {at,crossing,spacing} from './course.mjs'
import {plan,follow} from './parking.mjs'
import {size} from './vehicles.mjs'
import {limit as posted,solid} from './rules.mjs'
import {halt} from './junction.mjs'
import {density,drive,way} from './traffic.mjs'
const {clamp}=MathUtils
const lane=2.65
export function assistance(){
 return {traffic:[],pilot:false,cruise:false,guidance:false,target:105,gap:1,
  warning:false,emergency:false,planned:-lane,path:-lane,integral:0,error:0,
  limit:120,departure:0,evading:false,task:null,remote:false,trail:[],changing:0,signalUntil:0,passAfter:0,assisted:false,collision:false,roadM:0}
}
export function disengage(s){
 if(s.signalUntil)s.signal=0
 s.pilot=s.cruise=s.guidance=false
 s.integral=s.error=s.signalUntil=s.changing=0
}
export const assistKeys=['Pilot','Cruise','Guidance','Gap','Faster','Slower','Traffic','AutoPark','Backup']
export function assistCommand(s,k){
 if(k==='Traffic'){
  density(s)
  return
 }
 if(k==='Gap'){s.gap=(s.gap+1)%3;return}
 if(k==='Faster'||k==='Slower'){s.target=clamp(s.target+(k==='Faster'?5:-5),30,160);return}
 if(k==='AutoPark'||k==='Backup'){
  if(s.task){s.task=null;return}
  if(Math.abs(s.v)>2.8)return 'Slow below 10 km/h first'
  if(s.flap||[...Object.values(s.panels),...Object.values(s.opening)].some(Boolean))return 'Close all panels first'
  if(s.seated&&(!s.ready||!s.belt))return 'Start the car and fasten your belt'
  const task=plan(s,k)
  if(!task)return k==='Backup'?'Drive forward first. It retraces up to 50 m':'Line up on the road before a parking area'
  disengage(s);s.task=task;s.remote=!s.seated
  if(!s.ready)s.boot=1.7
  return
 }
 if(s.offRoute)return 'Return to the marked route for assistance'
 if(!s.ready||s.park||s.gear!=='D')return 'Select automatic Drive and release the parking brake'
 if(s.mode===2||s.mode===1&&k!=='Cruise')return 'Select ROAD for full assistance'
 if(k==='Pilot'){
  const on=!s.pilot
  disengage(s)
  if(!on)return
  const p=at(s.index)
  if(p.nx*Math.cos(s.yaw)-p.nz*Math.sin(s.yaw)<.6)return 'Align with the road first'
  s.pilot=true;s.planned=-lane;s.path=clamp(s.cross||0,-Math.abs(lane),Math.abs(lane))
  s.passAfter=s.time
 }else{
  if(s.pilot)disengage(s)
  if(k==='Cruise')s.cruise=!s.cruise
  else{s.guidance=!s.guidance;s.path=s.planned=s.cross>0?Math.abs(lane):-Math.abs(lane)}
 }
}
export function cue(s){
 if(s.task)return (s.remote?'REMOTE ':'')+(s.task.dir<0?'REVERSING ASSISTANT':'PARKING ASSISTANT')
 if(s.evading)return 'EVASION ASSIST'
 if(s.emergency)return (s.pilot?'DRIVING ASSISTANT · ':'')+'BRAKE • EMERGENCY'
 if(s.warning&&!s.pilot)return '⚠ VEHICLE AHEAD'
 if(s.departure)return 'LANE DEPARTURE'
 const path=s.planned>0?'↖ LEFT':'↗ RIGHT'
 if(s.pilot)return 'DRIVING ASSISTANT  '+s.target+'  '+path+(s.warning?' ⚠':'')
 return [s.cruise?'ACC '+s.target+'  '+['Ⅰ','Ⅱ','Ⅲ'][s.gap]:'',s.guidance?path:''].filter(Boolean).join('  ')
}
function steer(s,d){
 const u=Math.max(0,s.v),look=10+.58*u
 const ahead=(s.roadM+look)/spacing,i=Math.floor(ahead),p=at(i),q=at(i+1),t=ahead-i
 const dx=p.x+(q.x-p.x)*t+s.path*p.nx-s.x,dz=p.z+(q.z-p.z)*t+s.path*p.nz-s.z
 const error=Math.atan2(Math.sin(Math.atan2(dx,dz)-s.yaw),Math.cos(Math.atan2(dx,dz)-s.yaw))
 s.integral=clamp(s.integral+error*d,-.25,.25)
 const rate=clamp((error-s.error)/d,-.8,.8)
 s.error=error
 const angle=(6.3*Math.sin(error)+.32*s.integral+.42*rate)/look
 return clamp(angle/Math.min(.54,46/(u*u+38)),-1,1)
}
function cornerSpeed(s,grip){
 // The assistant keeps to the town limit by itself.
 let limit=((at(s.index).town>.5?Math.min(50,s.target):s.target)/3.6)**2
 for(let j=0;j<55;j++){
  const {k:curve,dirt}=at(s.index+j),room=Math.max(0,j*spacing-12)*8
  // Loose ground ahead: less grip in its bends, and no more than 70 km/h.
  if(curve>.0005)limit=Math.min(limit,Math.min(grip,1-.45*dirt)*(4.2/curve+room))
  // With the road rules on, the assistant keeps to the signs.
  if(s.law?.on&&s.pilot&&j%6===0)limit=Math.min(limit,(posted(s.index+j)/3.6)**2+room*.5)
  if(dirt>.5)limit=Math.min(limit,(70/3.6)**2+room*.6)
 }
 return Math.sqrt(limit)
}
export function assist(s,input,grip,d){
 const p=at(s.index)
 s.roadM=s.index*spacing-(s.x-p.x)*p.nz+(s.z-p.z)*p.nx
 s.limit=s.parked?30:posted(s.index)
 s.departure=0;s.evading=false
 s.nearTraffic=s.assisted=s.warning=s.emergency=s.collision=false
 const override=s.pilot&&(input.gas||input.brake||input.steer||input.manual)
 if(override){s.gas=s.brake=s.steer=0}
 if(s.task){
  const occupied=s.traffic.some(c=>Math.hypot(c.x-s.x,c.z-s.z)<7)
  s.assisted=true
  if(input.gas||input.brake||input.steer||input.manual||Object.values(s.panels).some(Boolean)){s.task=null;if(s.remote){s.ready=false;s.park=true;s.gear='P'}return {steer:0,gas:0,brake:1}}
  if(!s.ready)return {steer:0,gas:0,brake:1}
  const wanted=s.task.dir<0?'R':'D'
  if(s.gear!==wanted){
   if(Math.abs(s.v)>.05)return {steer:0,gas:0,brake:.5}
   s.gear=wanted;s.ratio=1
  }
  s.park=false
  const pedals=follow(s)
  if(!pedals||occupied){
   if(!pedals&&Math.abs(s.v)<.05){
    if(s.task.dir<0)s.trail=[]
    s.task=null;s.gear='P';s.park=true
    if(s.remote)s.ready=false
   }
   return {steer:s.steer,gas:0,brake:.6}
  }
  return pedals
 }
 if(override||s.offRoute||s.mode===2||s.gear!=='D'||s.park||!s.ready)disengage(s)
 if(s.mode===1){
  if(s.pilot)disengage(s)
  s.guidance=false
 }
 if(input.gas||input.brake)s.cruise=false
 if(input.steer)s.guidance=false
 // Steer back when drifting over the edge line without indicating.
 if(s.laneAssist&&!crossing(s.index,16)&&s.mode===0&&s.ready&&'DM'.includes(s.gear)&&!s.offRoute&&s.v>70/3.6&&!s.signal&&!s.pilot&&!s.guidance&&!input.steer){
  const edge=Math.sign(s.cross),out=edge*(s.v*(Math.sin(s.yaw)*p.nx+Math.cos(s.yaw)*p.nz)+s.lateral*(Math.cos(s.yaw)*p.nx-Math.sin(s.yaw)*p.nz))
  if(Math.abs(s.cross)+.98+Math.max(0,out)*.8>6.9&&out>-.5){s.departure=edge;input={...input,steer:-edge*.4}}
 }
 let lead,dist=Infinity,blocked=false,returnBlocked=false,meeting=Infinity,beside=Infinity
 const u=Math.max(0,s.v),gap=[1.2,1.7,2.2][s.gap],ahead=p.nx*Math.cos(s.yaw)-p.nz*Math.sin(s.yaw)<0?-1:1
 drive(s,d)
 for(const car of s.traffic){
  if(s.offRoute)continue
  // Somebody on the way round a corner counts where it is, not by its lane.
  if(car.turning){
   const x=car.x-s.x,z=car.z-s.z,f=x*Math.sin(s.yaw)+z*Math.cos(s.yaw),q=size(car)
   if(f>0&&f<dist&&f<70&&Math.abs(x*Math.cos(s.yaw)-z*Math.sin(s.yaw))<q.l+1.2){lead={car,v:Math.max(0,car.v*Math.cos(car.yaw-s.yaw)),l:q.l,lane:car.lane};dist=f}
   continue
  }
  if(car.road)continue
  // Speed and distance along the way the driver heads. `meeting`: seconds until the next car that comes closer is here.
  const v=car.v*way(car)*ahead,delta=(car.m-s.roadM)*ahead,side=Math.min(Math.abs(s.cross-car.lane-(car.edge||0)),Math.abs(s.cross-car.lane-(car.shift||0)-(car.edge||0))-(car.shift?.8:0))
  if(side<5&&Math.abs(delta)<30)s.nearTraffic=true
  if(v<-.5&&delta>-8)meeting=Math.min(meeting,Math.max(0,delta)/(u-v))
  if(delta> -Math.max(18,(v-u)*4+10)&&delta<Math.max(42,u*gap+20)){
   if(car.lane===lane||car.shift)blocked=true
   if(car.lane!==lane||car.shift){returnBlocked=true;if(v>=0&&delta>-10)beside=Math.min(beside,v)}
  }
  if(delta>0&&delta<dist&&(side<2.4||s.pilot&&car.lane===s.planned&&v>-.5)){
   lead={car,v,l:size(car).l,bus:car.bus,lane:car.lane};dist=delta
  }
 }
 if(s.mode===2||!s.ready||s.gear!=='D'&&s.gear!=='M'||override)return input
 if(!lead&&!s.pilot&&!s.cruise&&!s.guidance)return input
 let target=s.pilot||s.cruise?cornerSpeed(s,grip):0
 if(s.pilot){
  // Slowly back to the lane from beside the road, so the car does not swing into the oncoming one.
  if(Math.abs(s.cross-s.path)>1.6)target=Math.min(target,9)
  if(s.time>s.passAfter){
   let pass=s.planned===-lane&&lead&&lead.lane===-lane&&lead.v>-.5&&dist>16&&dist<Math.max(45,u*3.4)&&!blocked&&target>lead.v+2
   if(pass){
    // Only with a dashed line and a free road for the whole way past
    const time=(dist+30)/Math.max(3,Math.min(target,u+6)-lead.v)+4
    pass=meeting>time*1.15+2
    if(lead.v>.5)for(let j=0;pass&&j*spacing<u*time;j+=4)pass=!solid(s.index+j)
   }
   const back=s.planned===lane&&!returnBlocked
   if(pass||back){
    s.planned=pass?lane:-lane;s.signal=s.planned>0?1:2
    s.changing=s.time+.5;s.signalUntil=s.time+3.8;s.passAfter=s.time+5
   }
  }
  // Somebody comes and there is no gap to return to: fall back behind the car beside.
  if(s.planned===lane&&returnBlocked&&meeting<7)target=Math.min(target,Math.max(0,beside-5))
  if(s.time>=s.changing)s.path+=clamp(s.planned-s.path,-1.85*d,1.85*d)
  if(s.signalUntil&&s.time>=s.signalUntil){s.signal=s.signalUntil=0}
 }
 // The assistant stops at a red light like everybody else.
 const line=s.pilot||s.cruise?halt(s):undefined
 if(line!==undefined)target=Math.min(target,line<1?0:Math.sqrt(line*4))
 if(lead){
  const closing=Math.max(0,u-lead.v),clear=dist-(lead.bus?8:2.5+lead.l),comes=lead.v<-.5
  target=Math.min(target,Math.max(0,lead.v+(clear-3-u*gap)*.58))
  if(!lead.v&&clear<4.5)target=0
  s.warning=closing>.4&&clear<closing*2.1+3
  // Whoever comes closer in the same lane may still turn away, so the brakes wait longer.
  s.emergency=s.mode===0&&(clear<(comes?closing*1.3:closing*closing/(15*grip)+closing*.35+1.4)||clear<2&&lead.v===0)
 }
 s.assisted=s.pilot||s.guidance||s.cruise||s.emergency
 // Steering away from an obstacle keeps tire grip for the turn when the other lane is clear.
 if(s.emergency&&input.steer&&!s.pilot){
  const next=s.cross+Math.sign(input.steer)*3.6
  s.evading=Math.abs(next)<6&&!s.traffic.some(c=>{
   const gap=(c.m-s.roadM)*ahead;return Math.abs(c.lane-next)<2.4&&gap>-12&&gap<(way(c)===ahead?40:160)
  })
  if(s.evading)return {steer:input.steer,gas:0,brake:.25}
 }
 if(!s.assisted)return input
 const error=target-u
 const auto=s.pilot||s.cruise
 const stop=auto&&target<.15
 const throttle=clamp(.115+error*.19,0,.9)
 return {steer:s.pilot||s.guidance?steer(s,d):input.steer,
  gas:s.emergency||stop?0:auto?throttle:input.gas,
  brake:s.emergency||stop&&u<1?1:auto?clamp((-error-.6)*.115,0,1):input.brake}
}
