// Rivers, lakes and waterfalls beside the road. They are found afterwards along the finished road, so they never change its course.
// Every feature: {kind, i: point of the road, x, z, level: height of the water}. Rivers cross under a bridge, the others keep their distance.
export const waters=[]
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const hash=n=>{n=Math.imul(n^(n>>>15),2246822519);n=Math.imul(n^(n>>>13),3266489917);return ((n^(n>>>16))>>>0)/4294967296}
// Points of road known on both sides before a place is chosen, and the least distance between two of them
export const LOOK=170
const apart=300
export const BRIDGE=13,HALF=9
const reach=560
const turns=['river','lake','river','lake','fall']
let last=-130
export function dryOut(){waters.length=0;last=-130}
// Centre line of a river at `x`: at right angles to the bridge there, further away it winds across the country.
const line=(r,x)=>{const d=x-r.x,far=smooth(35,150,Math.abs(d));return r.z-d*r.lean*(1-far)-Math.sign(d)*35*r.lean*far+far*(26*Math.sin(d/95+r.turn)+11*Math.sin(d/41+r.turn*2))}
// Metres from the middle of the river, and which way it runs there
function stream(r,x,z){const c=line(r,x),lean=(line(r,x+3)-line(r,x-3))/6;return {d:(z-c)/Math.hypot(1,lean),lean,c}}
const shore=(q,x,z)=>{const a=Math.atan2(x-q.x,z-q.z);return Math.hypot(x-q.x,z-q.z)-q.r*(1+.16*Math.sin(3*a+q.turn)+.09*Math.sin(5*a+q.turn*3))}
// The frame of a waterfall: v towards the road, u across
const own=(q,x,z)=>{const dx=x-q.x,dz=z-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);return {u:dx*c-dz*s,v:dx*s+dz*c}}
export const fallSize=[20.8,26.7]
// Heights measured on the scan from back to front: at its left edge, in the middle below the cliff, and at its right edge
const rows=[-12,-8,-4,0,4,8,12,16,21],profile=[[16,15.5,14.6,11,6.8,4.3,2.4,1.6,1.4],[14.3,4,.5,.1,.5,.8,1,1.3,1.5],[17.5,17.5,16.8,12.5,9.5,7.4,4.2,3,2.2]]
const column=(k,v)=>{let i=0;while(i<7&&v>rows[i+1])i++;const t=clamp((v-rows[i])/(rows[i+1]-rows[i]));return profile[k][i]+(profile[k][i+1]-profile[k][i])*t}
const sides=(u,v)=>{const l=column(0,v);return l+(column(2,v)-l)*clamp(u/41.6+.5)}
// Chooses what lies at road point `k`, once the road is known LOOK points further.
export function settle(points,k,first,laybys,seed){
 const i=k+first;if(k<LOOK||i-last<apart)return
 // They take turns. What finds no room for a while lets another one go first.
 const p=points[k],roll=hash(i*31+seed*7),kind=p.hill>.5?'fall':i-last<apart+700?turns[((waters.at(-1)?.turnOf??-1)+1)%turns.length]:roll<.5?'river':'lake'
 if(kind==='fall'&&waters.at(-1)?.kind==='fall'&&i-last<1600)return
 for(const l of laybys)if(Math.abs(l.i-i)<(kind==='river'?66:95))return
 const wild=(q,hill)=>q.town+q.desert+q.coast<.01&&(hill||q.hill<.01)
 const span=(n,test)=>{for(let j=-n;j<=n;j++)if(!test(points[k+j],Math.abs(j)))return false;return true},turn=hash(i+seed)*6.28
 if(kind==='river'){
  // A level, straight piece of forest road for the bridge, and no other bend near the river
  if(Math.abs(p.nz)>.5||!span(BRIDGE+3,q=>q.k<.0035&&Math.abs(q.grade)<.02&&!q.dirt)||!span(75,q=>wild(q)))return
  const r={kind,i,x:p.x,z:p.z,lean:-p.nz/p.nx,turn,level:p.y-5.2,strand:p.strand}
  if(!span(LOOK,(q,j)=>j<=BRIDGE||q.town+q.coast>.5||Math.abs(stream(r,q.x,q.z).d)>27+Math.max(0,j-BRIDGE)*.3))return
  r.half=BRIDGE;for(let j=-BRIDGE;j<=BRIDGE;j++)points[k+j].bridge=true
  waters.push(r)
 }else{
  const side=hash(i+seed*3)<.5?-1:1,lake=kind==='lake',r=lake?28+hash(i+seed*5)*20:0,out=lake?r*1.2+27:66
  if(!span(60,q=>wild(q,!lake))||p.dirt)return
  const q={kind,i,x:p.x+side*out*p.nx,z:p.z+side*out*p.nz,r,turn,strand:p.strand,level:p.y-2.2,yaw:Math.atan2(-side*p.nx,-side*p.nz)}
  if(!span(LOOK,o=>Math.hypot(o.x-q.x,o.z-q.z)>(lake?r*1.25+24:56)))return
  if(!lake)q.level=p.y-.6
  waters.push(q)
 }
 waters.at(-1).turnOf=((waters.at(-2)?.turnOf??-1)+1)%turns.length;last=i
}
// A turn at a crossing: water beside the road not taken goes, water beside the new one comes.
export const splitWaters=i=>{const old=waters.filter(q=>q.i>i);for(const q of old)waters.splice(waters.indexOf(q),1);last=Math.min(last,i);return old}
export const joinWaters=list=>{waters.push(...list);for(const q of list)last=Math.max(last,q.i)}
const near=(x,z)=>waters.filter(q=>Math.abs(q.z-z)<(q.kind==='river'?110:130)&&Math.abs(q.x-x)<(q.kind==='river'?reach+60:130))
// The ground with everything the water has shaped: beds, banks, and the mountain behind a waterfall
export function carve(x,z,h){
 for(const q of near(x,z)){
  if(q.kind==='fall'){
   // Meadow in front, cliff, high ground behind. Under the scan the ground stays below it.
   const {u,v}=own(q,x,z),e=Math.hypot(Math.max(0,Math.abs(u)-fallSize[0]),Math.max(0,Math.abs(v)-fallSize[1])),inset=Math.min(fallSize[0]-Math.abs(u),fallSize[1]-Math.abs(v))
   const shape=sides(u,v)
   if(inset>0){const m=smooth(20,11,Math.abs(u));h=q.level+shape+(column(1,v)-shape)*m-.25-(v<-9?1:0)*smooth(0,6,inset)}
   else h+=(q.level+shape-h)*(1-smooth(0,30,e))
   continue
  }
  const river=q.kind==='river',u=river?Math.abs(stream(q,x,z).d)-HALF:shore(q,x,z),fade=river?1-smooth(reach-70,reach,Math.abs(x-q.x)):1
  if(u>60||!fade)continue
  const cap=q.level+(u<0?-.1-Math.min(river?1.9:2.6,-u*(river?.3:.2)):river?.12+u*.42+(u/26)**3*4:.2+u*.05+(Math.max(0,u-14)/16)**2*3)
  let y=Math.min(h,cap)
  // Low ground beside the water is raised to a bank, so the water never floats.
  if(u>0)y=Math.max(y,q.level+.12+Math.min(u,8)*.09-Math.max(0,u-20)*.6)
  h+=(y-h)*fade
 }
 return h
}
// The water at a place: its height, or undefined on dry land. `edge` widens the area to include the banks.
// `all` counts the scan of a waterfall too.
export function waterAt(x,z,edge=0,all=false){
 for(const q of near(x,z)){
  if(q.kind==='river'){if(Math.abs(x-q.x)<reach-60&&Math.abs(stream(q,x,z).d)<HALF+edge)return q.level}
  else if(q.kind==='lake'){if(shore(q,x,z)<edge)return q.level}
  else if(all){const {u,v}=own(q,x,z);if(Math.abs(u)<fallSize[0]+edge&&Math.abs(v)<fallSize[1]+edge)return q.level}
 }
}
// Gravel and wet earth along the water, 0 to 1
export function bank(x,z){
 let most=0
 for(const q of near(x,z)){if(q.kind==='fall')continue;const u=q.kind==='river'?Math.abs(stream(q,x,z).d)-HALF:shore(q,x,z);most=Math.max(most,1-smooth(1.5,q.kind==='river'?9:6,u))}
 return most
}
// Nearest running water for the ear: a river beside one, the foot of a waterfall
export function audible(x,z){
 const out={}
 for(const q of near(x,z)){
  if(q.kind==='river')out.river={x,z:line(q,x)}
  else if(q.kind==='fall')out.fall={x:q.x,z:q.z}
 }
 return out
}
export {line,shore}
// Puddles lie where they always lie: [metres to the left of the middle, half width, half length] at every sixth road point or so.
export function puddle(i){
 const a=hash(i*7+3);if(i%5||a<.35)return
 return [(a<.68?-1:1)*(1.3+3.4*hash(i*11)),.7+1*hash(i*13),1.3+2.6*hash(i*17)]
}
