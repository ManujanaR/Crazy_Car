import {MathUtils} from 'three'
import {at,crossing,first,spacing} from './course.mjs'
import {slideCar} from './damage.mjs'
import {recast,size} from './vehicles.mjs'
import {limit,solid} from './rules.mjs'
import {approach,arrive,ends,round1} from './junction.mjs'
const {clamp}=MathUtils
const lane=2.65,edge=2.4
// 1: the way the route runs, -1: towards the driver. Everybody keeps to the right, so the own lane is at -lane*way.
export const way=c=>c.dir||1
const point=(car,j)=>car.road&&j>=car.road.i?car.road.points[Math.min(car.road.points.length-1,j-car.road.i)]:at(j)
const together=(a,b)=>a.road===b.road||(!a.road||a.m<a.road.i*spacing)&&(!b.road||b.m<b.road.i*spacing)
const across=c=>c.lane+(c.shift||0)+(c.edge||0)
function position(car){
 const i=car.m/spacing,k=Math.floor(i),t=i-k,a=point(car,k),b=point(car,k+1),dir=way(car)
 const nx=a.nx+(b.nx-a.nx)*t,nz=a.nz+(b.nz-a.nz)*t
 // `shift` is what is left of a lane change
 const out=across(car)
 car.x=a.x+(b.x-a.x)*t+nx*out
 car.z=a.z+(b.z-a.z)*t+nz*out
 car.y=a.y+(b.y-a.y)*t;car.grade=a.grade*dir
 car.yaw=Math.atan2(-nz,nx)+(dir<0?Math.PI:0)+(car.turn||0)*dir
}
// The driver as the others see them, if on the road
function driver(s){
 if(s.offRoute)return null
 const p=at(s.index),v=s.v*(p.nx*Math.cos(s.yaw)-p.nz*Math.sin(s.yaw))
 return {m:s.roadM,v:Math.abs(v),dir:v<-.5?-1:1,lane:s.cross,w:.99,l:2.5,x:s.x,z:s.z,yaw:s.yaw}
}
// Traffic far out of sight queues up again beyond the other end of the view.
function rejoin(s,car,me){
 if(car.road&&!ends(car)||car.turning&&!ends(car))return
 if(car.road){car.road=car.turning=null;car.m=s.roadM-2000*way(car)}
 let dir=way(car)
 const meets=me&&me.v>1&&me.dir!==dir,ahead=(car.m-s.roadM)*dir
 if(car.m>(first+14)*spacing&&ahead>-1500&&ahead<(meets?460:800))return
 // Turning at crossings changes the numbers of both ways; whoever starts anew evens them out.
 if(s.traffic.filter(c=>way(c)===dir).length>s.traffic.length/2+1){car.dir=dir=-dir;car.m=s.roadM-2000*dir;return rejoin(s,car,me)}
 const fresh=()=>{recast(car,s.traffic);car.shift=car.turn=car.signal=car.edge=0;car.turning=car.aim=null;car.v=car.keen?wish(car):car.pace}
 if(car.keen&&Math.random()<.5&&arrive(s,car))return fresh()
 const front=!meets&&ahead<0&&car.m>(first+14)*spacing
 // The first free place: not beside somebody, nor in front of somebody who is just passing there
 let to=front?440:(meets?-470:-360)-Math.random()*50
 const taken=()=>s.traffic.some(c=>c!==car&&!c.road&&(way(c)===dir?Math.abs(c.m-s.roadM-to*dir)<58:Math.abs(across(c)+lane*dir)<4&&Math.abs(c.m-s.roadM-to*dir)<400))
 for(let n=0;n<(front?5:15)&&taken();n++)to+=front?60:-60
 const m=s.roadM+to*dir
 if(m<=(first+16)*spacing||taken()&&car.m>(first+14)*spacing)return
 car.m=m;car.lane=-lane*dir;fresh()
}
// The speed a driver likes here: a share of the limit, less in bends.
function wish(car){
 const i=Math.floor(car.m/spacing),dir=way(car),road=j=>point(car,j)
 let v=limit(i,car.road?road:at)/3.6*car.keen*(car.call?1.15:1)
 for(let j=0;j<30;j+=3)v=Math.min(v,Math.sqrt(2.6/Math.max(.0005,road(i+j*dir).k)+j*spacing*3))
 return v
}
// Others pass a slower car only where the line is dashed and nobody comes, then return at once.
function change(s,car,seen){
 if(car.shift||s.time<(car.nextChange||0))return
 const dir=way(car),own=-lane*dir,out=car.lane!==own,to=-car.lane,l=size(car).l,i=Math.floor(car.m/spacing)
 const space=(room)=>seen.every(o=>{
  if(!o.same||!o.near(to))return true
  const need=9+o.l+l
  return o.gap>0?o.gap>need+Math.max(0,car.v-o.v)*4+car.v*.5+room:-o.gap>need+Math.max(0,o.v-car.v)*5+car.v*.5
 })
 const go=()=>{car.signal=(to>0)===(dir>0)?1:2;car.shift=car.lane-to;car.lane=to;car.wait=out?.3:1.1;car.nextChange=s.time+(out?7:1)}
 // Nobody steers across while somebody is just coming past.
 if(seen.some(o=>!o.same&&o.v<-.5&&Math.abs(o.gap-3)<o.l+l+7))return
 if(out){
  if(space(4))return go()
  // Somebody comes and there is no gap ahead: fall back behind the car beside.
  const beside=seen.filter(o=>o.same&&o.near(own)&&o.gap>-12&&o.gap<45)
  if(beside.length&&seen.some(o=>!o.same&&o.gap>0&&o.gap<(car.v-o.v)*6+40))car.wish=Math.max(0,Math.min(car.wish,...beside.map(o=>o.v-5)))
  return
 }
 if(Math.abs(car.edge||0)>.3)return
 // Somebody passing the other way is no obstacle: they go back to their side by themselves.
 const row=seen.filter(o=>o.near(own)&&o.gap>0&&o.v>-.5&&!o.passing).sort((a,b)=>a.gap-b.gap),slow=row[0]?.gap<20+car.v*2.5&&row[0].v<car.wish-2&&row[0]
 // A queue before a crossing is not passed, only a wreck.
 if(!slow||!slow.wreck&&crossing(i,60))return
 // Past the whole row, if there is no gap between its cars
 let last=slow;for(const o of row)if(o.gap-last.gap<o.l+last.l+2*l+26+car.v*.6)last=o
 const extra=last.gap+last.l+l+15,time=Math.max(extra/(car.wish-slow.v),Math.sqrt(extra))+2,far=extra+slow.v*time
 // Around something that stands, a solid line does not count.
 if(slow.v>.5&&!car.call)for(let j=0;j*spacing<far;j+=4)if(solid(i+j*dir,car.road?q=>point(car,q):at))return
 if(seen.some(o=>!o.same&&o!==slow&&o.gap>-10&&(o.v<-.5||o.near(to))&&o.gap<far+Math.max(-o.v,o.wish||0)*time+(car.call?0:40))||!space(0))return
 go()
}
// Every car of the traffic drives on for `d` seconds.
export function drive(s,d){
 const me=driver(s)
 for(const car of s.traffic){
  if(car.pace&&!car.free){
   rejoin(s,car,me)
   const dir=way(car),was=car.v,mine=size(car),seen=[]
   for(const o of me?[...s.traffic,me]:s.traffic){
    if(o===car||!together(o,car))continue
    const q=o===me?me:size(o),same=way(o)===dir
    seen.push({gap:(o.m-car.m)*dir,v:o.v*way(o)*dir,wish:o.wish,passing:!!o.pace&&!o.free&&o.lane===lane*way(o),l:q.l,w:o.free?1.7:q.w,x:across(o),same,wreck:!!o.free,call:o.call&&!o.free,
     near:x=>Math.abs(x-o.lane)<2.4||Math.abs(x-across(o))<(o.shift?3.2:2.4)})
   }
   if(car.keen){
    // Intelligent Driver Model: ease up to the wished speed, brake early and softly for whoever is ahead.
    car.wish=wish(car)*(car.lane===lane*dir?1.12:1);const ask=approach(s,car,me);car.wish=Math.min(car.wish,ask.wish);if(!car.turning)change(s,car,seen)
    // Somebody in the wrong lane comes closer, or a siren: to the edge of the road, with light and horn.
    const own=car.lane===-lane*dir,wrong=own&&seen.find(o=>!o.same&&o.gap>-6&&Math.abs(o.x-car.lane)<2.4&&o.gap<(was-o.v)*7+20)
    const siren=own&&!car.call&&seen.some(o=>o.call&&(o.same?o.gap<0&&o.gap>-90:o.gap>0&&o.gap<90))
    const to=wrong||siren?-edge*dir:0,step=Math.min(1.7,was*.4)*d
    car.edge=(car.edge||0)+clamp(to-(car.edge||0),-step,step)
    if(to)car.wish=Math.min(car.wish,wrong?8:car.wish*.6)
    if(wrong&&wrong.v<-1&&wrong.gap>0&&wrong.gap<(was-wrong.v)*4)car.alarm=s.time+.7
    let a=was<car.wish?2.2*(1-(was/car.wish)**4):Math.max(-2.4,(car.wish-was)*1.5)
    for(const o of seen){
     if(o.gap<=0||!(o.same?o.near(car.lane)||car.shift&&o.near(car.lane+car.shift):Math.abs(o.x-across(car))<o.w+mine.w+.1))continue
     // A driver behind somebody standing leaves room to pull out.
     const gap=Math.max(.3,o.gap-o.l-mine.l-.2),still=Math.abs(o.v)<.5&&!car.shift?8.5:2
     const want=still+Math.max(0,was*1.3+was*(was-o.v)/4.7)
     a=Math.min(a,2.2*(1-Math.min(1,was/Math.max(.1,car.wish))**4-(want/gap)**2))
    }
    if(ask.stop!==undefined){const want=.5+was*.9+was*was/4.7;a=Math.min(a,2.2*(1-(want/ask.stop)**2))}
    // On the way round a corner: nobody right in front
    for(const o of me?[...s.traffic,me]:s.traffic){
     if(o===car||!(car.turning||o.turning&&o.v>.3))continue
     const x=o.x-car.x,z=o.z-car.z,f=x*Math.sin(car.yaw)+z*Math.cos(car.yaw)
     if(f>0&&f<mine.l+4+was&&Math.abs(x*Math.cos(car.yaw)-z*Math.sin(car.yaw))<2.1)a=Math.min(a,-6)
    }
    car.v=Math.max(0,was+clamp(a,-8,2.2)*d)
   }else{
    let pace=car.pace
    for(const o of seen)if(o.gap>0&&o.near(car.lane))pace=Math.min(pace,o.v+(o.gap-3-o.l-mine.l-o.v)*.6)
    car.v=Math.max(0,clamp(pace,was-8*d,was+2*d))
   }
   const pull=(car.v-was)/d
   car.pull=(car.pull||0)+(pull-(car.pull||0))*Math.min(1,5*d);car.nod=-.0045*car.pull
   car.braking=car.pull<-1.2||car.v<.1
   if(car.shift){
    if((car.wait-=d)<=0){
     // Even at walking pace a car works its way out from behind an obstacle.
     const step=Math.min(Math.abs(car.shift),d*Math.min(1.7,.35+Math.abs(car.shift)*.9,.35+(5.3-Math.abs(car.shift))*1.2,Math.max(.25,car.v*.45)))
     car.turn=-Math.sign(car.shift)*Math.atan(step/d/Math.max(1,car.v));car.shift-=Math.sign(car.shift)*step
     if(Math.abs(car.shift)<.005)car.shift=car.turn=car.signal=0
    }
   }
  }
  if(car.free){car.turning=null;car.shift=car.turn=car.signal=car.nod=car.edge=0;slideCar(s,car,d)}
  else if(!round1(car,d)){car.m+=car.v*way(car)*d;position(car)}
 }
}
// One more car on each side, up to six, then an empty road.
export function density(s){
 const n=(s.traffic.filter(c=>way(c)>0).length+1)%7
 if(!n){s.traffic=[];return}
 for(const dir of [1,-1]){
  const car={dir,m:s.index*spacing+(dir>0?105+(n-1)*115:170+(n-1)*125),lane:-lane*dir,pace:n%3?13:16,keen:[.86,.98,.92,.8,1.03,.9][dir>0?n-1:6-n],look:n-1+(dir>0?0:6)}
  recast(car,s.traffic);car.v=wish(car);position(car);s.traffic.push(car)
 }
}
