import {course,city} from './course.mjs'
export function telemetry(){
 return {last:0,best:0,lap:0,gate:0,invalid:false,lastInvalid:false,sectors:[],previous:[],split:0,
  braking:false,points:[],lastPoints:[],angleDeg:0,drifting:false,driftDistance:0,driftTime:0,score:0,
  sessionDrift:0,driftBest:0,dirtyDrift:false,recordChanged:false,
  sprint:null,times:{},personal:{}}
}
function record(s,key,value){
 if(!s[key]||value<s[key]){s[key]=value;s.recordChanged=true}
}
export function measure(s,d,oldSpeed){
 const dirty=city||!!(s.assisted||s.nearTraffic||s.impact)
 if(s.lap){
  s.invalid||=dirty
  s.lap+=d
  if(s.brake>.24&&!s.braking&&s.v>2){
   s.points.push(Math.round(s.roadM))
   if(s.points.length>10)s.points.shift()
  }
  s.braking=s.brake>.24
  const fraction=s.index/course.length
  if(s.gate<4&&Math.abs(fraction-s.gate/4)<.01){
   s.sectors.push(s.lap-s.split);s.split=s.lap;s.gate++
  }
 }
 if(!city&&s.z>60&&s.z<61&&Math.abs(s.x)<8&&Math.cos(s.yaw)*s.v>0&&s.gate!==1){
  if(s.gate===4){
   s.last=s.lap;s.lastInvalid=s.invalid
   s.previous=[...s.sectors,s.lap-s.split];s.lastPoints=s.points
   if(!s.invalid)record(s,'best',s.lap)
  }
  s.lap=d;s.gate=1;s.split=0;s.sectors=[];s.points=[];s.invalid=dirty
 }
 const speed=Math.hypot(s.lateral,s.v)
 s.angleDeg=speed>1?Math.atan2(s.lateral,Math.abs(s.v))*180/Math.PI:0
 const slide=s.v>4&&Math.abs(s.angleDeg)>8&&Math.abs(s.yawRate)>.12
 if(slide){
  if(!s.drifting){s.driftDistance=s.driftTime=s.score=0;s.dirtyDrift=false}
  s.dirtyDrift||=dirty
  s.driftDistance+=speed*d;s.driftTime+=d
  s.score+=Math.min(55,Math.abs(s.angleDeg))*speed*d
 }else if(s.drifting&&!dirty&&!s.dirtyDrift&&s.driftTime>.25){
  s.sessionDrift=Math.max(s.sessionDrift,s.score)
  if(s.score>s.driftBest){s.driftBest=s.score;s.recordChanged=true}
 }
 s.drifting=slide
 if(oldSpeed===0&&s.v>0){
  s.times={};s.sprint={time:0,distance:0,dirty:false}
 }
 if(s.v<=0)s.sprint=null
 const run=s.sprint
 if(!run)return
 run.dirty||=dirty
 run.distance+=(oldSpeed+s.v)*d/2;run.time+=d
 for(const k of ['100','200','quarter']){
  if(s.times[k]||(k==='quarter'?run.distance<402.336:s.v*3.6<+k))continue
  s.times[k]=run.time
  if(!run.dirty&&(!s.personal[k]||run.time<s.personal[k])){
   s.personal[k]=run.time;s.recordChanged=true
  }
 }
 if(run.distance>=402.336&&s.times[200]||run.time>60)s.sprint=null
}
