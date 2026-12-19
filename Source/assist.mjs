import {MathUtils} from 'three'
import {course,length,city,stopDistance} from './course.mjs'
const {clamp}=MathUtils
const count=course.length,spacing=length/count
const wrap=m=>(m%length+length)%length
const offset=(a,b)=>wrap(a-b+length/2)-length/2
const lane=city?-1.95:2.65
const curvature=course.map((p,i)=>{
 const a=course.at(i-2),b=course[(i+2)%count]
 return Math.abs(a.nx*b.nz-a.nz*b.nx)/(4*spacing)
})
function position(car){
 const i=car.m/spacing,k=Math.floor(i),a=course[k],b=course[(k+1)%count],t=i-k
 const nx=a.nx+(b.nx-a.nx)*t,nz=a.nz+(b.nz-a.nz)*t
 car.x=a.x+(b.x-a.x)*t+nx*car.lane
 car.z=a.z+(b.z-a.z)*t+nz*car.lane
 car.yaw=Math.atan2(-nz,nx)
}
export function urbanTraffic(n,from=0){
 return Array.from({length:n},(_,i)=>{
  const type=['tuk','sedan','bus','van','compact','bike','suv','sedan'][i%8]
  const group=Math.floor(i/5),slot=i%5
  const m=wrap(from+group*length/Math.ceil(n/5)+34+slot*27)
  const pace=type==='bus'?9:type==='tuk'?8.5:11+i%5
  const car={type,m,v:0,pace,lane:i%3===1?lane:-lane,bus:type==='bus'}
  position(car);return car
 })
}
export function assistance(){
 return {traffic:city?urbanTraffic(30):[],pilot:false,cruise:false,guidance:false,target:city?45:105,gap:1,
  warning:false,emergency:false,planned:-lane,path:-lane,integral:0,error:0,
  changing:0,signalUntil:0,passAfter:0,assisted:false,collision:false,roadM:0}
}
export function disengage(s){
 if(s.signalUntil)s.signal=0
 s.pilot=s.cruise=s.guidance=false
 s.integral=s.error=s.signalUntil=s.changing=0
}
export const assistKeys=['Pilot','Cruise','Guidance','Gap','Faster','Slower','Traffic']
export function assistCommand(s,k){
 if(k==='Traffic'){
  if(city){
   const n=({0:12,12:30,30:45,45:60,60:0})[s.traffic.length]
   s.traffic=urbanTraffic(n,s.roadM)
   return
  }
  const n=(s.traffic.length+1)%7
  if(n===0)s.traffic=[]
  else{
   const car={m:wrap(s.index*spacing+105+(n-1)*length/6),lane:n%3? -lane:lane,pace:n%3?13:16,v:n%3?13:16}
   position(car);s.traffic.push(car)
  }
  return
 }
 if(k==='Gap'){s.gap=(s.gap+1)%3;return}
 if(k==='Faster'||k==='Slower'){s.target=clamp(s.target+(k==='Faster'?5:-5),30,city?65:160);return}
 if(s.offRoute)return 'Return to the marked route for assistance'
 if(!s.ready||s.park||s.gear!=='D')return 'Select automatic Drive and release the parking brake'
 if(s.mode===2||s.mode===1&&k!=='Cruise')return 'Select ROAD for full assistance'
 if(k==='Pilot'){
  const on=!s.pilot
  disengage(s)
  if(!on)return
  const p=course[s.index]
  if(p.nx*Math.cos(s.yaw)-p.nz*Math.sin(s.yaw)<.6)return 'Align with the circuit first'
  s.pilot=true;s.planned=-lane;s.path=clamp(s.cross||0,-Math.abs(lane),Math.abs(lane))
  s.passAfter=s.time
 }else{
  if(s.pilot)disengage(s)
  if(k==='Cruise')s.cruise=!s.cruise
  else{s.guidance=!s.guidance;s.path=s.planned=s.cross>0?Math.abs(lane):-Math.abs(lane)}
 }
}
export function cue(s){
 if(s.emergency)return (s.pilot?'AUTOPILOT · ':'')+'BRAKE • EMERGENCY'
 if(s.warning&&!s.pilot)return '⚠ VEHICLE AHEAD'
 const path=s.planned>0?'↖ LEFT':'↗ RIGHT'
 if(s.pilot)return 'AUTOPILOT  '+s.target+'  '+path+(s.warning?' ⚠':'')
 return [s.cruise?'ACC '+s.target+'  '+['Ⅰ','Ⅱ','Ⅲ'][s.gap]:'',s.guidance?path:''].filter(Boolean).join('  ')
}
function steer(s,d){
 const u=Math.max(0,s.v),look=city?5+.46*u:10+.58*u
 const ahead=wrap(s.roadM+look)/spacing,i=Math.floor(ahead),p=course[i],q=course[(i+1)%count],t=ahead-i
 const dx=p.x+(q.x-p.x)*t+s.path*p.nx-s.x,dz=p.z+(q.z-p.z)*t+s.path*p.nz-s.z
 const error=Math.atan2(Math.sin(Math.atan2(dx,dz)-s.yaw),Math.cos(Math.atan2(dx,dz)-s.yaw))
 s.integral=clamp(s.integral+error*d,-.25,.25)
 const rate=clamp((error-s.error)/d,-.8,.8)
 s.error=error
 const angle=(6.3*Math.sin(error)+.32*s.integral+.42*rate)/look
 return clamp(angle/Math.min(.54,46/(u*u+38)),-1,1)
}
function cornerSpeed(s,grip){
 let limit=(s.target/3.6)**2
 for(let j=0;j<55;j++){
  const curve=curvature[(s.index+j)%count]
  if(curve>.0005)limit=Math.min(limit,grip*(4.2/curve+Math.max(0,j*spacing-12)*8))
 }
 return Math.sqrt(limit)
}
export function assist(s,input,grip,d){
 const p=course[s.index]
 s.roadM=wrap(s.index*spacing-(s.x-p.x)*p.nz+(s.z-p.z)*p.nx)
 s.nearTraffic=s.assisted=s.warning=s.emergency=s.collision=false
 const override=s.pilot&&(input.gas||input.brake||input.steer||input.manual)
 if(override){s.gas=s.brake=s.steer=0}
 if(override||s.offRoute||s.mode===2||s.gear!=='D'||s.park||!s.ready)disengage(s)
 if(s.mode===1){
  if(s.pilot)disengage(s)
  s.guidance=false
 }
 if(input.gas||input.brake)s.cruise=false
 if(input.steer)s.guidance=false
 let lead,dist=Infinity,blocked=false,returnBlocked=false
 const u=Math.max(0,s.v),gap=[1.2,1.7,2.2][s.gap]
 for(const car of s.traffic){
  if(car.pace){
   let pace=car.pace
   if(city){
    const stop=stopDistance(car.m,car.v,s.time)
    pace=Math.min(pace,Math.sqrt(6*Math.max(0,stop-(car.bus?5.8:3.1))))
    const turn=curvature[Math.floor(wrap(car.m+6)/spacing)]
    if(turn>.015)pace=Math.min(pace,Math.sqrt(4/turn))
   }
   const behind=offset(s.roadM,car.m)
   if(!s.offRoute&&Math.abs(car.lane-s.cross)<2.5&&behind>0)pace=Math.min(pace,u+(behind-(car.bus?12:8)-u)*.6)
   for(const other of s.traffic){
    if(other===car)continue
    const ahead=offset(other.m,car.m)
    if(other.lane===car.lane&&ahead>0)pace=Math.min(pace,other.v+(ahead-(car.bus||other.bus?12:8)-other.v)*.6)
   }
   car.braking=pace<car.v-.1||pace<.1
   car.v=clamp(pace,Math.max(0,car.v-8*d),car.v+2*d)
  }
  car.m=wrap(car.m+car.v*d);position(car)
  if(s.offRoute)continue
  const delta=offset(car.m,s.roadM),side=Math.abs(s.cross-car.lane)
  if(side<5&&Math.abs(delta)<30)s.nearTraffic=true
  if(side<2.05&&Math.abs(delta)<(car.bus?7.1:4.75)){
   s.collision=true;s.impact=1
   if(delta>=0&&u>car.v)s.v=car.v
   if(delta<0)car.m=wrap(s.roadM-4.8)
   s.lateral*=.5
  }
  if(delta> -Math.max(18,(car.v-u)*4+10)&&delta<Math.max(42,u*gap+20)){
   if(car.lane===lane)blocked=true
   else returnBlocked=true
  }
  if(delta>0&&delta<dist&&(side<2.4||s.pilot&&car.lane===s.planned)){
   lead=car;dist=delta
  }
 }
 if(s.mode===2||!s.ready||s.gear!=='D'&&s.gear!=='M'||override)return input
 if(!lead&&!s.pilot&&!s.cruise&&!s.guidance)return input
 let target=s.pilot||s.cruise?cornerSpeed(s,grip):0
 if(s.pilot){
  if(s.time>s.passAfter&&(!city||stopDistance(s.roadM,u,s.time)>65)){
   const pass=s.planned===-lane&&lead&&lead.lane===-lane&&dist>16&&dist<Math.max(45,u*3.4)&&!blocked&&target>lead.v+2
   const back=s.planned===lane&&!returnBlocked
   if(pass||back){
    s.planned=pass?lane:-lane;s.signal=s.planned>0?1:2
    s.changing=s.time+.5;s.signalUntil=s.time+3.8;s.passAfter=s.time+5
   }
  }
  if(s.time>=s.changing)s.path+=clamp(s.planned-s.path,-1.85*d,1.85*d)
  if(s.signalUntil&&s.time>=s.signalUntil){s.signal=s.signalUntil=0}
 }
 if(lead){
  const closing=Math.max(0,u-lead.v),clear=dist-(lead.bus?8:5)
  target=Math.min(target,Math.max(0,lead.v+(clear-3-u*gap)*.58))
  if(!lead.v&&clear<4.5)target=0
  s.warning=closing>.4&&clear<closing*2.1+3
  s.emergency=s.mode===0&&(clear<closing*closing/(15*grip)+closing*.35+1.4||clear<2&&lead.v===0)
 }
 if(city&&(s.cruise||s.pilot)){
  const stop=stopDistance(s.roadM,u,s.time)
  target=Math.min(target,Math.sqrt(4.6*Math.max(0,stop-4.5)))
 }
 s.assisted=s.pilot||s.guidance||s.cruise||s.emergency
 if(!s.assisted)return input
 const error=target-u
 const auto=s.pilot||s.cruise
 const stop=auto&&target<.15
 const throttle=clamp(.115+error*.19,0,.9)
 return {steer:s.pilot||s.guidance?steer(s,d):input.steer,
  gas:s.emergency||stop?0:auto?throttle:input.gas,
  brake:s.emergency||stop&&u<1?1:auto?clamp((-error-.6)*.115,0,1):input.brake}
}
