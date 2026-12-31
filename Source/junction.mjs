// Crossings: who drives first, traffic lights, stopping at the line, and the way round the corner.
import {at,crossings,REACH,spacing} from './course.mjs'
import {size} from './vehicles.mjs'
const lane=2.65,EXIT=24
// Distance of the stop lines from the middle of a crossing
export const LINE=27
const cycle=[['green','red',19],['yellow','red',3],['red','red',2],['red','green',12],['red','yellow',3],['red','red',2]],round=cycle.reduce((n,p)=>n+p[2],0)
// Traffic lights stand at crossings in towns, signs at the others.
// They work once their model has arrived, so nobody stops for lights that cannot be seen.
export const signals={on:false}
export const lights=c=>signals.on&&(c.lights??=at(c.i-20).town>.5)
// Colour for the road that runs through (`side` false) or for the side roads
export function colour(c,time,side=false){
 let t=(time+c.i*7)%round
 for(const [main,cross,secs] of cycle){if(t<secs)return side?cross:main;t-=secs}
}
const middle=c=>c.i*spacing
// The roads that leave a crossing: which way they run and how a car gets onto them. The way back is `back`.
function roads(c){
 const p=at(c.i+1),ways=[{id:'back',yaw:Math.PI,dir:-1,road:null},{id:'on',yaw:Math.atan2(-p.nz,p.nx),dir:1,road:null}]
 for(const arm of c.arms)ways.push({id:arm.points,yaw:arm.yaw,dir:1,road:c.roads?.find(r=>r.points===arm.points)||keep(c,arm.points)})
 return ways
}
function keep(c,points){const r={i:c.i,points,c};(c.roads??=[]).push(r);return r}
const onSide=w=>Math.abs(Math.sin(w.yaw))>.1
const turnOf=(from,to)=>{const a=to.yaw-from.yaw-Math.PI;return Math.atan2(Math.sin(a),Math.cos(a))}
// Whoever drives on another road than the route: the shared object of that road
export const sideRoad=(c,points)=>roads(c).find(w=>w.id===points)?.road
// The next crossing on the way of a car, with the distance to its middle
function next(car,dir){
 if(car.road)return dir<0?{c:car.road.c,far:car.m-middle(car.road.c),from:roads(car.road.c).find(w=>w.road===car.road)}:null
 for(const c of crossings){const far=(middle(c)-car.m)*dir;if(!c.closed&&far>-2&&far<170)return {c,far,from:roads(c)[dir>0?0:1]}}
 return null
}
// The way of a turning car: a smooth curve from where it is to its lane on the other road
function curve(car,c,to){
 const s=Math.sin(to.yaw),k=Math.cos(to.yaw),end=[c.x+s*EXIT-lane*k,c.z+k*EXIT+lane*s],h=Math.hypot(end[0]-car.x,end[1]-car.z)*.42
 const p=[[car.x,car.z],[car.x+Math.sin(car.yaw)*h,car.z+Math.cos(car.yaw)*h],[end[0]-s*h,end[1]-k*h],end],list=[];let length=0
 for(let i=0;i<=24;i++){
  const t=i/24,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t],x=w.reduce((n,q,j)=>n+q*p[j][0],0),z=w.reduce((n,q,j)=>n+q*p[j][1],0),q=list.at(-1)
  if(q)length+=Math.hypot(x-q.x,z-q.z)
  list.push({x,z,at:length})
 }
 return {list,length,done:0,c,y:c.y}
}
// Drives a turning car along its curve. True while it turns.
export function round1(car,d){
 const w=car.turning;if(!w)return false
 w.done+=car.v*d;car.m=middle(w.c)+(car.dir||1)*(EXIT-(w.length-w.done))
 if(w.done>=w.length){car.turning=null;car.aim=null;car.signal=0;return false}
 let i=1;while(w.list[i].at<w.done)i++
 const a=w.list[i-1],b=w.list[i],t=(w.done-a.at)/(b.at-a.at),yaw=Math.atan2(b.x-a.x,b.z-a.z),n=w.list[Math.min(24,i+1)],yaw2=i<24?Math.atan2(n.x-b.x,n.z-b.z):yaw
 car.x=a.x+(b.x-a.x)*t;car.z=a.z+(b.z-a.z)*t;car.y=w.y;car.grade=0;car.yaw=yaw+Math.atan2(Math.sin(yaw2-yaw),Math.cos(yaw2-yaw))*t
 return true
}
// Is the crossing free for this way? Nobody inside, and nobody with priority arrives within `secs`.
function free(s,car,c,from,to,me,secs){
 const signals=lights(c),left=turnOf(from,to)>.3
 for(const o of me?[...s.traffic,me]:s.traffic){
  if(o===car||o.free)continue
  if(o.turning){if(o.turning.c===c&&o.turning.done<o.turning.length*.8)return false;continue}
  const away=Math.hypot(o.x-c.x,o.z-c.z);if(away>170)continue
  if(away<LINE-3&&!((o.x-c.x)*Math.sin(o.yaw)+(o.z-c.z)*Math.cos(o.yaw)>11))return false
  const q=next(o,o.dir||1);if(!q||q.c!==c||q.from.id===from.id)continue
  if(q.far<LINE+5&&o.v>1&&!onSide(q.from))return false
  const time=(q.far-LINE)/Math.max(.1,o.v+2),straight=!o.aim||Math.abs(turnOf(q.from,o.aim.to))<.3
  if(onSide(q.from)){
   // Among the side roads whoever has waited longer goes first.
   if(!signals&&onSide(from)&&o.aim?.since<(car.aim.since??Infinity))return false
  }else{
   if(signals&&onSide(from)&&colour(c,s.time)==='red')continue
   if(signals&&!onSide(from)&&!(left&&straight))continue
   // Somebody at the line who is about to drive off counts like somebody who comes.
   if(o.v>1&&time<secs||straight&&q.far<LINE+14&&(!signals||colour(c,s.time)!=='red'))return false
  } }
 return true
}
// What a crossing asks of a car: `stop` is the distance to the line where it has to stand, `wish` its highest speed.
export function approach(s,car,me){
 if(car.turning)return {wish:6.5}
 const dir=car.dir||1,q=next(car,dir)
 if(!q||q.far>150){car.aim=null;return {wish:Infinity}}
 const {c,far,from}=q,l=size(car).l,ways=roads(c)
 if(car.aim?.c!==c||!ways.some(w=>w.id===car.aim.to.id)){
  if(far<LINE)return {wish:Infinity}
  const straight=ways[dir>0&&!car.road?1:0],dice=Math.random(),sides=ways.slice(2)
  car.aim={c,to:car.road?ways[dice<.5?0:1]:dice<.72?straight:sides[dice<.86?0:1]||straight}
 }
 const {aim}=car,turn=turnOf(from,aim.to),bends=Math.abs(turn)>.1,toLine=far-LINE-l,side=onSide(from)
 if(bends&&far<75)car.signal=turn>0?1:2
 const wish=bends?Math.sqrt(42+Math.max(0,toLine)*3):Infinity
 if(toLine<-4&&!bends)return {wish}
 const near=toLine<car.v*car.v/5+6
 if(!near)return {wish}
 if(car.v<.4&&toLine<4)aim.since??=s.time
 let go=true
 if(car.call)go=!bends||toLine<3&&free(s,car,c,from,aim.to,me,4.5)
 else if(lights(c)){
  const now=colour(c,s.time,side);go=now==='green'||now==='yellow'&&toLine<car.v*car.v/8
  if(go&&turn>.3)go=toLine<3&&free(s,car,c,from,aim.to,me,5)
  else if(go&&bends)go=toLine<3
 }else if(side)go=aim.since!==undefined&&s.time-aim.since>1&&free(s,car,c,from,aim.to,me,s.time-aim.since>25?4.5:7)
 else if(turn>.3)go=toLine<3&&free(s,car,c,from,aim.to,me,5.5)
 // Nobody drives into a crossing where somebody still turns.
 if(go&&s.traffic.some(o=>o!==car&&o.turning?.c===c&&o.turning.done<o.turning.length*.75))go=toLine<-3&&!bends
 if(!go)return {wish,stop:Math.max(.1,toLine+.6)}
 if(bends&&toLine<1.2){
  car.turning=curve(car,c,aim.to);car.dir=aim.to.dir;car.road=aim.to.road;car.lane=-lane*car.dir;car.shift=car.turn=car.edge=0;car.m=middle(c)+car.dir*(EXIT-car.turning.length)
 }
 return {wish}
}
// Somebody comes from a side road of a crossing ahead, far enough away not to be seen appearing.
export function arrive(s,car){
 const c=crossings.find(c=>!c.closed&&middle(c)-s.roadM>40&&middle(c)-s.roadM<600);if(!c)return false
 const arm=c.arms[Math.random()*c.arms.length|0],k=80+Math.floor(Math.random()*110),p=arm.points[k],road=sideRoad(c,arm.points)
 if(Math.hypot(p.x-s.x,p.z-s.z)<330||s.traffic.some(o=>o.road===road&&Math.abs(o.m-(c.i+k)*spacing)<45))return false
 Object.assign(car,{dir:-1,road,lane,m:(c.i+k)*spacing});return true
}
// At the end of what is known of a side road
export const ends=car=>car.road&&((car.dir||1)>0&&!car.turning&&car.m>(car.road.i+Math.min(REACH,car.road.points.length)-12)*spacing||car.road.c?.closed)
// The red light or the end of the line for the driver's assistant: distance to the line, or undefined
export function halt(s){
 const c=crossings.find(c=>!c.closed&&middle(c)>s.roadM&&middle(c)-s.roadM<140);if(!c||!lights(c))return
 const far=middle(c)-s.roadM-LINE-2.5,now=colour(c,s.time)
 if(far>-1.5&&(now==='red'||now==='yellow'&&far>s.v*s.v/7))return Math.max(0,far)
}
