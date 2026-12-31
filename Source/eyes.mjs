import {within} from './plots.mjs'

// One pair of eyes: seated somewhere in the car, or standing outside. Points are in the car's own space, +x left, +z ahead.
// [eye, point looked at, opening angle, needs Park]
export const places={
 Driver:[[.388,1.237,-.235],[.13,.589,1.18],54],
 Wheel:[[.398,1.14,-.046],[.395,.954,.368],48],
 Door:[[.23,1.092,-.22],[.735,.897,.22],46],
 Console:[[.263,1.156,-.12],[.014,.769,.209],36],
 Display:[[.17,1.193,-.13],[.081,1.01,.562],42],
 Glovebox:[[-.2,.98,.06],[-.46,.71,.66],52,true],
 Passenger:[[-.389,1.246,-.204],[-.187,.967,.65],76,true],
 Rear:[[0,1.195,-1.004],[0,.83,.41],68,true]
}
export const names={Driver:'Driver’s seat',Wheel:'Steering wheel',Door:'Driver’s door',Console:'Centre console',Display:'Screens',Glovebox:'Glovebox',Passenger:'Passenger seat',Rear:'Back seat'}
// The place that belongs to a touched point of the cabin
export function touched({x,y,z}){
 if(y>1.28)return
 if(z<-.62)return 'Rear'
 if(z>.95)return
 if(z<.3&&y<1.25&&x>.18&&x<.68)return 'Driver'
 if(z<.3&&x<-.18&&x>-.68)return 'Passenger'
 if(x>.66)return 'Door'
 if(z>.45&&y>.9&&x>-.45)return 'Display'
 if(x>.2&&z<.55)return 'Wheel'
 if(Math.abs(x)<=.25)return 'Console'
 if(x<-.25&&y<.9)return 'Glovebox'
}
export const tall=1.68
const wide=.32
// The nearest free place for somebody standing at `at`: pushed out of cars and houses (rectangles) and trees (circles).
export function keepOut(at,solids,r=wide){
 for(let n=0;n<4;n++){
  let moved=false
  for(const q of solids){
   const dx=at.x-q.x,dz=at.z-q.z,c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0),x=dx*c-dz*s,z=dx*s+dz*c,w=q.w||0,l=q.l||0,pad=(q.r||0)+r
   const ex=x-Math.max(-w,Math.min(w,x)),ez=z-Math.max(-l,Math.min(l,z)),d=Math.hypot(ex,ez)
   if(d>=pad-1e-6)continue
   let px,pz
   if(d>1e-6){px=ex/d*(pad-d);pz=ez/d*(pad-d)}
   // Deep inside: out through the nearest side
   else if(w+pad-Math.abs(x)<l+pad-Math.abs(z)){px=(x<0?-1:1)*(w+pad)-x;pz=0}else{px=0;pz=(z<0?-1:1)*(l+pad)-z}
   at.x+=px*c+pz*s;at.z+=pz*c-px*s;moved=true
  }
  if(!moved)return true
 }
 return !solids.some(q=>within({...q,w:(q.w||0)+(q.r||0),l:(q.l||0)+(q.r||0),yaw:q.yaw||0},at.x,at.z,0))
}
// One step on foot. `ground` gives the height of a place, or undefined where nobody can stand (deep water).
export function stroll(at,dx,dz,solids,ground){
 for(const [u,v] of [[dx,dz],[dx,0],[0,dz]]){
  const to={x:at.x+u,z:at.z+v}
  if(!u&&!v||!keepOut(to,solids))continue
  const y=ground(to.x,to.z),far=Math.hypot(to.x-at.x,to.z-at.z)
  // Too steep to climb or to go down
  if(y===undefined||Math.abs(y-at.y)>.12+far*1.3)continue
  Object.assign(at,to,{y});return true
 }
 return false
}
// The way round the car to a place beside it: on a ring at arm's length, never through the car.
const ring=(a,w=1.75,l=3.25)=>{const x=Math.sin(a),z=Math.cos(a),k=Math.min(w/Math.max(1e-6,Math.abs(x)),l/Math.max(1e-6,Math.abs(z)));return {x:x*k,z:z*k}}
export function around(from,to,t){
 const a=Math.atan2(from.x,from.z),b=Math.atan2(to.x,to.z),turn=Math.atan2(Math.sin(b-a),Math.cos(b-a)),size=p=>{const q=ring(Math.atan2(p.x,p.z));return Math.max(1,Math.hypot(p.x,p.z)/Math.hypot(q.x,q.z))}
 const q=ring(a+turn*t),k=size(from)+(size(to)-size(from))*t
 return {x:q.x*k,z:q.z*k}
}
// Where to stand for a part of the car, and which point of it to look at
export const beside={
 FrontLeft:[[1.85,.5],[.75,1,.05]],FrontRight:[[-1.85,.5],[-.75,1,.05]],RearLeft:[[1.85,-.95],[.75,1,-.75]],RearRight:[[-1.85,-.95],[-.75,1,-.75]],
 Hood:[[.35,3.35],[0,.8,1.5]],Trunk:[[.3,-3.4],[0,.85,-2]],front:[[.9,3.7],[0,.6,1.9]],rear:[[.9,-3.8],[0,.6,-2]],left:[[2.5,.2],[.9,.6,0]],right:[[-2.5,.2],[-.9,.6,0]]
}
// A smooth way through [[time, [numbers]], …]: starts and ends at rest, and never stops in between.
export function spline(keys,t){
 let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++
 const slope=(n,j)=>n<=0||n>=keys.length-1?0:(keys[n+1][1][j]-keys[n-1][1][j])/(keys[n+1][0]-keys[n-1][0])
 const [t0,a]=keys[i],[t1,b]=keys[i+1],h=t1-t0,k=Math.max(0,Math.min(1,(t-t0)/h)),k2=k*k,k3=k2*k
 return a.map((v,j)=>v*(2*k3-3*k2+1)+h*slope(i,j)*(k3-2*k2+k)+b[j]*(3*k2-2*k3)+h*slope(i+1,j)*(k3-k2))
}
// How a body gets into the driver's seat and out again: [share of the time, eyes, direction of view], in the space of the car.
export const moves={
 // Turn to the seat, duck under the roof, sit down sideways, look at the feet while they swing in, look ahead.
 in:{time:3.4,keys:[[.2,[1.52,1.6,.3],[-.75,-.62,-.22]],[.42,[1.12,1.24,.17],[-.88,-.42,-.05]],[.6,[.7,1.15,.02],[-.3,-.45,.8]],[.76,[.5,1.17,-.13],[.3,-.7,.65]],[.9,[.41,1.23,-.22],[-.05,-.3,.95]]]},
 // Look at the sill, feet out, lean forward under the roof, stand up.
 out:{time:3.2,keys:[[.18,[.45,1.2,-.17],[.55,-.6,.6]],[.4,[.7,1.15,.03],[.8,-.62,.35]],[.58,[1.04,1.14,.2],[.85,-.5,.3]],[.8,[1.56,1.52,.46],[.8,-.2,.1]]]}
}
// Walking: the head sinks a little at every step and sways over the standing leg.
export function gait(){
 let phase=0,level=0
 return (moved,dt)=>{
  // A picture without time, or a jump to another place, is not a step.
  if(!dt)return {x:0,y:0,roll:0,foot:false}
  if(moved>.6)moved=0
  const before=Math.floor(phase);level+=(Math.min(1.3,moved/dt/1.8)-level)*(1-Math.exp(-dt*7));phase+=moved/.72
  return {y:-.017*level*Math.cos(2*Math.PI*phase),x:.012*level*Math.sin(Math.PI*phase),roll:.004*level*Math.sin(Math.PI*phase),foot:Math.floor(phase)>before}
 }
}
