export function telemetry(){
 return {trip:0,tripTime:0,angleDeg:0,drifting:false,driftDistance:0,driftTime:0,score:0,
  sessionDrift:0,driftBest:0,dirtyDrift:false,recordChanged:false,
  sprint:null,times:{},personal:{}}
}
export function measure(s,d,oldSpeed){
 const dirty=!!(s.assisted||s.nearTraffic||s.impact)
 const speed=Math.hypot(s.lateral,s.v)
 s.trip+=speed*d
 if(speed>.1)s.tripTime+=d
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
 // Runs only count on level road.
 run.dirty||=dirty||Math.abs(s.slope)>.01||s.surface!=='asphalt'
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
