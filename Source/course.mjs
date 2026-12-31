// An endless road, grown from a seed as it is needed. Points are kept, so the road behind can be driven again.
// It never turns more than about 75° from its first heading, so it always advances and cannot cross itself. Hairpins swing from one side to the other.
// shortcut: every point stays in memory, about 3 MB per 50 km. Drop old ones if drives of many hundred km matter.
import {order,stops} from './stops.mjs'
import {dryOut,joinWaters,LOOK,settle,splitWaters} from './waters.mjs'
export const spacing=2.2,first=-160
// Where the scene is drawn around. The physics keeps exact positions, the graphics card needs small ones.
export const origin={x:0,z:0}
export const laybys=[]
// Crossroads, and circles of ground {x,z,r} that changed with a choice and must be drawn again.
export const crossings=[],changes=[]
// Crossings sit where a drawn piece of road begins. Side roads leave at SIDE and are real roads for REACH points.
export const RUN=60,SIDE=1.25,REACH=270,STUB=40
const most=1.15
// Shortest and longest stretch of every place, in points. A hill is a climb of this length, a flat top and the way down.
const places={forest:[700,2200],town:[500,1100],desert:[900,2300],coast:[800,2000],hill:[700,1250]}
// Places change into each other over about 500 m.
const change=230
let points=[],seed,random,x,z,yaw,part,y,grade,area,was,since,until,base,bag,sea,shore,next,lane,due,strand,strands,rough,visit,own
// `home`: the road starts at the player's house instead of the first stop.
export function begin(n=1,home=false){
 if(n===seed&&home===own)return
 seed=n;own=home;random=n>>>0;points=[];dryOut();laybys.length=crossings.length=changes.length=0;origin.x=origin.z=0
 x=0;z=-40+first*spacing;yaw=y=grade=base=0;part={left:370,k:0,grade:0}
 area=was='forest';since=first;until=620;bag=[];next=lane=null;due=230;strand=strands=0;rough={from:0,to:0,next:150};visit=order.slice(1)
 laybys.push({i:18,x:0,y:0,z:-40+18*spacing,yaw:0,stop:home?'home':order[0]});if(home)visit.unshift(order[0]);else visit.push(order[0])
}
function between(a,b){
 random=random+0x6d2b79f5>>>0
 let t=Math.imul(random^random>>>15,1|random);t=t+Math.imul(t^t>>>7,61|t)^t
 return a+(b-a)*((t^t>>>14)>>>0)/4294967296
}
// Bends ease in and out over 30% of their length.
const ease=t=>{const a=Math.min(1,t/.3,(1-t)/.3);return a*a*(3-2*a)}
// Level off first, then stay flat beside the parking area. The stops take turns. A hilltop has no room for the deep ones, they wait for the next place.
function rest(){
 const stop=visit.find(k=>area!=='top'||stops[k].deep<50);visit=[...visit.filter(k=>k!==stop),stop]
 const c=Math.cos(yaw)*80*spacing,s=Math.sin(yaw)*80*spacing
 laybys.push({i:points.length+first+80,x:x+s,z:z+c,yaw,stop})
 return {left:120,k:0,grade:0}
}
// Every place comes up once in random order before the draw starts again, and never twice in a row.
// After a crossing the road leads to the place on its signpost.
function draw(){
 if(next){const place=next;next=null;bag=bag.filter(k=>k!==place);return place}
 if(!bag.length)bag=Object.keys(places)
 const here=['climb','top','descent'].includes(area)?'hill':area
 const choice=bag.filter(k=>k!==here),place=choice[Math.floor(between(0,choice.length))]??Object.keys(places).find(k=>k!==here)
 bag=bag.filter(k=>k!==place)
 return place
}
// The three roads of a crossing drift apart, each inside its own range of headings, until they are far from each other.
const state=()=>({x,z,yaw,part,y,grade,area,was,since,until,base,bag,sea,shore,next,lane,due,strand,rough,visit})
function restore(o){({x,z,yaw,part,y,grade,area,was,since,until,base,bag,sea,shore,next,lane,due,strand,rough,visit}=o)}
function cross(){
 const n=points.length,i=n+first,start=state(),road=points,others=Object.keys(places).filter(k=>k!==area)
 for(let j=others.length-1;j>0;j--){const k=Math.floor(between(0,j+1));[others[j],others[k]]=[others[k],others[j]]}
 // Places that have not come up yet go first.
 others.sort((a,b)=>bag.includes(b)-bag.includes(a))
 const c={i,x,y,z,arms:[],to:others[0]}
 const leave=(turn,to,lo,hi)=>{yaw=turn;next=to;lane={lo,hi,z:c.z+650};strand=++strands;part={left:50,k:0,grade:0}}
 for(const side of [1,-1]){
  const to=others[side>0?1:2]
  points=road.slice();leave(side*SIDE,to,side>0?.7:-SIDE,side>0?SIDE:-.7)
  while(points.length<n+REACH)grow()
  // Slow for the turn itself.
  points[n].k=points[n].bend=1/17
  c.arms.push({yaw:side*SIDE,to,points:points.slice(n),end:state(),laybys:[],later:[]});restore(start)
 }
 points=road;leave(0,others[0],-.35,.35);crossings.push(c)
}
// Drive on along a side road: it becomes the route, and the rest of the old route a side road.
export function take(c,arm){
 const n=c.i-first,now=points[n],split=(list)=>{const k=list.findIndex(l=>l.i>c.i);return k<0?[]:list.splice(k)}
 const old={yaw:Math.atan2(-now.nz,now.nx),to:c.to,points:points.slice(n),end:state(),laybys:split(laybys),later:split(crossings),waters:splitWaters(c.i)}
 for(const q of old.waters)changes.push({x:q.x,z:q.z,r:q.kind==='river'?620:200})
 for(const a of [old,arm])changes.push({...ends(a),r:400})
 points=points.slice(0,n).concat(arm.points);restore(arm.end);laybys.push(...arm.laybys);crossings.push(...arm.later);joinWaters(arm.waters||[])
 c.to=arm.to;c.arms[c.arms.indexOf(arm)]=old
}
const ends=a=>{const p=a.points[Math.min(REACH,a.points.length)-1];return {x:p.x,z:p.z}}
// Once the crossing is far behind, only closed stubs stay of the roads not taken.
export function close(c){
 c.closed=true
 for(const a of c.arms){for(let i=STUB;i<Math.min(REACH,a.points.length);i+=60)changes.push({x:a.points[i].x,z:a.points[i].z,r:350});a.points.length=STUB}
}
export const crossing=(i,reach=60)=>crossings.find(c=>Math.abs(c.i-i)<=reach)
// Rounded corner between two neighbouring roads of a crossing: circle around (x,z) that the edges follow.
// u and v are the directions of the two roads, reach how far along them the corner extends. a road's edge at w lies ROUND-w from the centre.
export const ROUND=20
const corner=(a,b)=>{
 const h=(b-a)/2,m=(a+b)/2,l=ROUND/Math.sin(h)
 return {x:Math.sin(m)*l,z:Math.cos(m)*l,u:[Math.sin(a),Math.cos(a)],v:[Math.sin(b),Math.cos(b)],reach:ROUND/Math.tan(h)}
}
export const corners=[corner(-SIDE,0),corner(0,SIDE),corner(SIDE,Math.PI),corner(-Math.PI,-SIDE)]
export function rounding(c,px,pz){
 const dx=px-c.x,dz=pz-c.z
 for(const q of corners){
  const a=dx*q.u[0]+dz*q.u[1],b=dx*q.v[0]+dz*q.v[1],ex=dx-q.x,ez=dz-q.z,away=Math.hypot(ex,ez)
  // On the corner's side of both roads, and not beyond the ends of the curve
  if(a<q.reach&&b<q.reach&&ex*q.x+ez*q.z<0&&(dx*q.u[1]-dz*q.u[0])*(q.x*q.u[1]-q.z*q.u[0])>0&&(dx*q.v[1]-dz*q.v[0])*(q.x*q.v[1]-q.z*q.v[0])>0)
   return {d:Math.max(0,ROUND-away),nx:ex/away,nz:ez/away}
 }
}
function plan(){
 const i=points.length+first
 // Past the wide part of a crossing the road is free again and heads for its place.
 if(lane&&z>lane.z){lane=null;until=i;due=i+Math.round(between(350,1000))}
 // Now and then the asphalt ends for 250 to 700 m: dirt in the forest, sand in the desert.
 const calm=!lane&&until<Infinity&&i-since>change&&i>rough.to+60
 if(calm&&i>rough.next&&(area==='forest'||area==='desert')){
  const size=Math.round(between(115,320))
  if(until-i>size+90&&i-laybys.at(-1).i>70)rough={from:i+15,to:i+15+size,next:i+size+Math.round(between(80,450))}
 }
 // A crossing needs a level, straight approach heading along the z axis, and ends a drawn piece of road.
 if(!lane&&until===Infinity){
  if(Math.abs(yaw)>.001)return turn(0,between(90,170),0)
  if(grade||part.k||points.length%RUN){const left=(RUN-points.length%RUN)%RUN;return {left:left<50?left+RUN:left,k:0,grade:0}}
  cross();return part
 }
 if(calm&&i>rough.to+60&&i>due&&['forest','town','desert'].includes(area)&&i-laybys.at(-1).i>120){until=Infinity;return {left:20,k:0,grade:0}}
 if(lane);else if(area==='descent'?y<base+14||i>until:i>until){
  was=area;since=i
  if(area==='climb'){area='top';until=i;return rest()}
  if(area==='top'){area='descent';until=i+2200}
  else{
   const next=draw();area=next==='hill'?'climb':next;base=y
   until=i+Math.round(between(...places[next]))
   if(area==='coast'){sea=y-7.5;shore=between(0,1)<.5?-1:1}
  }
 }
 const hill=area==='climb'?1:area==='descent'?-1:0
 if(!lane&&!hill&&area!=='town'&&calm&&i>rough.to+60&&until-i>130&&i-laybys.at(-1).i>700)return rest()
 // Off the hills the road stays near one height: rolling in the forest, almost level in town and by the sea.
 const roll=area==='forest'?.03:area==='desert'?.018:.006
 const slope=hill?hill*between(.05,.082):between(-roll,roll)-Math.max(-.02,Math.min(.02,(y-base)/(area==='coast'?120:1200)))
 const pause={town:[25,60],desert:[60,190]}[area]??(hill?[30,75]:[20,110])
 if(part.k&&between(0,1)<({town:.85,desert:.7}[area]??(hill?.8:.45)))return {left:Math.round(between(...pause)),k:0,grade:slope}
 const hairpin=hill&&between(0,1)<(hill>0?.7:.4)
 let aim=hairpin?(yaw>0?-1:1)*between(1.15,1.3):area==='town'?[-1,0,1].filter(t=>Math.abs(t*1.12-yaw)>.5)[Math.floor(between(0,1.999))]*1.12+between(-.08,.08)
  :area==='desert'?between(-.85,.85):area==='coast'?between(-.55,.55):between(-most,most)
 if(lane)aim=between(lane.lo,lane.hi)
 else if(Math.abs(aim-yaw)<.25)aim=yaw+(yaw>0?-.6:.6)
 const kind=between(0,1),tight=hairpin&&Math.abs(aim-yaw)>1.6
 const radius=tight?between(25,32):area==='town'?between(26,38):area==='desert'?between(260,650):area==='coast'?between(90,320):kind<.25?between(hill?55:42,80):kind<.65?between(80,170):hill?between(100,220):between(170,420)
 // Hairpins are flatter than the road between them.
 return turn(aim,radius,tight?slope*.45:slope)
}
function turn(aim,radius,grade){
 const size=Math.max(14,Math.round(Math.abs(aim-yaw)*radius/.7/spacing))
 let sum=0;for(let j=0;j<size;j++)sum+=ease((j+.5)/size)
 return {left:size,size,k:(aim-yaw)/sum/spacing,grade}
}
// How much of each place there is at this point. Forest is what remains.
function surroundings(){
 const t=Math.min(1,(points.length+first-since)/change),now=t*t*(3-2*t)
 const part=name=>(area===name)*now+(was===name)*(1-now),hill=['climb','top','descent'].includes(area)
 const coast=part('coast')
 const i=points.length+first,bare=fade(0,10,Math.min(i-rough.from,rough.to-i))
 return {area:hill?'hill':area,dirt:bare,town:part('town'),desert:part('desert'),coast,sea:coast?sea:undefined,shore,
  hill:hill?area==='climb'?now:1:part('descent'),
  // The mountainside fades in from the foot of the hill.
  side:(area==='climb'?.4:area==='descent'?-.4:0)*Math.min(1,Math.max(0,(y-base)/50))}
}
function grow(){
 if(!part.left)part=plan()
 const k=part.k&&part.k*ease((part.size-part.left+.5)/part.size)
 const l=laybys.at(-1);if(points.length+first===l.i)l.y=y
 points.push({x,y,z,grade,nx:Math.cos(yaw),nz:-Math.sin(yaw),k:Math.abs(k),bend:Math.abs(part.k),strand,...surroundings()})
 const mid=yaw+k*spacing/2,before=grade
 grade+=Math.max(-.0022,Math.min(.0022,part.grade-grade))
 x+=Math.sin(mid)*spacing;z+=Math.cos(mid)*spacing;yaw+=k*spacing;y+=(before+grade)/2*spacing;part.left--
 if(!lane)settle(points,points.length-1-LOOK,first,laybys,seed)
}
export function at(i){
 const n=Math.max(0,i-first)
 while(points.length<=n)grow()
 return points[n]
}
// What lies around a place: distance to the road centre and height of the road there, then smoothly mixed between
// all stretches nearby: ground height, share of each place, and how far out to sea it is.
export const spot={d:0,y:0,field:0,hill:0,town:0,desert:0,coast:0,out:0,sea:undefined,yaw:0}
const sample=[]
const fade=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export function survey(px,pz){
 while(z<pz+560)grow()
 let a=0,b=points.length-1
 while(a<b){const m=a+b>>1;if(points[m].z<pz)a=m+1;else b=m}
 let best=Infinity,near=a,road=points,sum=0,height=0,hill=0,town=0,desert=0,coast=0,out=0
 // Every tenth point counts, the same ones whichever road is the route. All roads advance in z, so only nearby points matter.
 sample.length=0;a-=a%10
 for(const way of [-1,1])for(let i=way<0?a:a+10;i>=0&&i<points.length;i+=way*10){
  const p=points[i],dz=(p.z-pz)**2;if(dz>best*9)break
  const d=(p.x-px)**2+dz;sample.push(p,d);if(d<best){best=d;near=i}
 }
 let round
 for(const c of crossings){
  if(pz<c.z-700||pz>c.z+1100||Math.abs(c.x-px)>1200)continue
  for(const arm of c.arms)for(let i=0;i<arm.points.length&&i<REACH;i+=10){
   const p=arm.points[i],d=(p.x-px)**2+(p.z-pz)**2;sample.push(p,d);if(d<best){best=d;near=i;road=arm.points}
  }
  round??=rounding(c,px,pz)
 }
 for(let i=0;i<sample.length;i+=2){
  const p=sample[i],d=sample[i+1];if(d>best*9)continue
  const w=1/(d*d*d+1)
  let h=p.y
  // Each stretch of hill road lies on a mountainside, falling away below it and rising above.
  if(p.side)h+=p.side*150*Math.tanh((pz-p.z)/150)
  // Beside the sea the ground drops to the beach on one side and rises inland.
  if(p.coast){
   const u=(px-p.x)*p.shore
   h+=p.coast*(u>0?-13*fade(12,50,u)-9*fade(50,220,u):9*fade(25,200,-u));out+=w*p.coast*fade(4,30,u)
  }
  sum+=w;height+=w*h;hill+=w*p.hill;town+=w*p.town;desert+=w*p.desert;coast+=w*p.coast
 }
 spot.field=height/sum;spot.hill=hill/sum;spot.town=town/sum;spot.desert=desert/sum;spot.coast=coast/sum;spot.out=out/sum
 const c=road[near];spot.sea=c.sea;spot.yaw=Math.atan2(-c.nz,c.nx)
 for(let i=Math.max(0,near-8);i<Math.min(road.length-1,near+8);i++){
  const p=road[i],q=road[i+1],sx=q.x-p.x,sz=q.z-p.z
  const t=Math.min(1,Math.max(0,((px-p.x)*sx+(pz-p.z)*sz)/(sx*sx+sz*sz))),d=(p.x+sx*t-px)**2+(p.z+sz*t-pz)**2
  if(d<=best){best=d;spot.y=p.y+(q.y-p.y)*t}
 }
 spot.d=Math.sqrt(best);if(round)spot.d=Math.min(spot.d,round.d)
 return spot
}
export const distance=(px,pz)=>survey(px,pz).d
// Parking areas have their own frame: z along the road, x to its left.
export const layby=i=>laybys.find(l=>Math.abs(l.i-i)<45)
export function local(l,px,pz){
 const c=Math.cos(l.yaw),s=Math.sin(l.yaw),dx=px-l.x,dz=pz-l.z
 return {x:dx*c-dz*s,z:dx*s+dz*c}
}
export function world(l,px,pz){
 const c=Math.cos(l.yaw),s=Math.sin(l.yaw)
 return {x:l.x+px*c+pz*s,z:l.z-px*s+pz*c}
}
begin()
