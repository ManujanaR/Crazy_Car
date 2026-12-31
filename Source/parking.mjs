import {layby,local,world} from './course.mjs'
// Marked bays against the wall of a parking area, in its own frame, and paths for the rear axle to follow.
export const bays=[22,25.4,28.8,32.2].map(z=>({x:-16.3,z}))
const rear=1.556,radius=5.8,spacing=.4
const axle=s=>({x:s.x-Math.sin(s.yaw)*rear,z:s.z-Math.cos(s.yaw)*rear})
// Remember the last 50 m driven forwards, for the Reversing Assistant.
export function remember(s){
 if(s.task?.dir<0)return
 const p=axle(s),last=s.trail.at(-1)
 if(last&&Math.hypot(p.x-last.x,p.z-last.z)<spacing)return
 if(s.v<-.05)s.trail=[]
 else if(s.v>.05||!last){s.trail.push(p);if(s.trail.length>125)s.trail.shift()}
}
export function plan(s,k){
 if(k==='Backup')return s.trail.length<8?null:{path:s.trail.slice().reverse(),dir:-1}
 const area=layby(s.index)
 if(!area||area.stop==='home')return null
 const car={...local(area,s.x,s.z),yaw:s.yaw-area.yaw},a=axle(car),x=bays[0].x+rear+1.44+radius
 if(Math.abs(Math.sin(car.yaw))>.5||Math.cos(car.yaw)<0||car.x>9||car.x<-14)return null
 const bay=bays.find(b=>b.z-radius-a.z>9+Math.abs(x-a.x)*1.7&&b.z-a.z<80)
 if(!bay)return null
 const z=bay.z-radius,n=80,reach=z-a.z,path=[]
 for(let i=0;i<=n;i++){
  const t=i/n,ease=t*t*(3-2*t)
  path.push({x:a.x+Math.tan(car.yaw)*reach*t*(1-t)**2+(x-a.x)*ease,z:a.z+reach*t})
 }
 for(let i=1;i<=24;i++){
  const q=i/24*Math.PI/2
  path.push({x:x-radius+radius*Math.cos(q),z:z+radius*Math.sin(q)})
 }
 for(let d=.3;d<=1.45;d+=.3)path.push({x:x-radius-d,z:bay.z})
 return {path:path.map(p=>world(area,p.x,p.z)),dir:1}
}
// Pedals and steering for one step of a parking task. Returns null when it has arrived.
export function follow(s){
 const {path,dir}=s.task,p=axle(s)
 let i=s.task.i||0
 const away=q=>Math.hypot(q.x-p.x,q.z-p.z)
 while(i<path.length-1&&away(path[i+1])<=away(path[i]))i++
 s.task.i=i
 const end=path.at(-1),before=path.at(-4),span=Math.hypot(end.x-before.x,end.z-before.z)
 const tx=(end.x-before.x)/span,tz=(end.z-before.z)/span
 const left=i<path.length-4?away(end):(end.x-p.x)*tx+(end.z-p.z)*tz
 if(left<.06)return null
 let j=i
 while(j<path.length-1&&away(path[j])<2.1)j++
 const aim={...path[j]},extra=Math.max(0,2.1-away(aim))
 if(j===path.length-1){aim.x+=tx*extra;aim.z+=tz*extra}
 const dx=aim.x-p.x,dz=aim.z-p.z,side=dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw)
 const angle=Math.atan(3.006*2*side/Math.max(1,dx*dx+dz*dz))
 const u=s.v*dir,target=Math.min(1.7+(dir>0?Math.max(0,Math.min(3.3,(left-14)*.15)):0),.25+left*.7),error=target-u
 return {steer:Math.max(-1,Math.min(1,angle/.54)),gas:error>.15?Math.min(.3,error*.12):0,brake:error<-.12?Math.min(.5,-error*.6):0}
}
