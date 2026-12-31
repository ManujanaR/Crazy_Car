import {at,spacing} from './course.mjs'
import {recast,size} from './vehicles.mjs'
// Crashes and what they break. Positions on the car: a = metres forward of its middle, b = metres to its left.
// Crush, airbag and blackout limits are estimates in the range of crash research, BMW does not publish its own.
const {abs,hypot,max,min,sign,exp,sin,cos}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mass=2.52,turning=2.25 // t with driver, and yaw inertia per unit of mass
export const wheelAt=[[1.61,.86],[1.61,-.85],[-1.4,.84],[-1.4,-.83]],corners=['front left','front right','rear left','rear right']
// How much of the crash the car itself takes, how wide the obstacle is, and between which heights it touches.
const things={
 tree:{hard:1,wide:.35,band:[0,2]},rock:{hard:1,wide:.6,band:[0,.8]},house:{hard:1,wide:1.8,band:[0,2]},wall:{hard:1,wide:1.8,band:[0,.95]},
 guardrail:{hard:.5,wide:1.2,band:[.35,.85]},fence:{hard:.45,wide:1.2,band:[.1,1]},barrier:{hard:.5,wide:1.6,band:[.35,1]},cactus:{hard:.35,wide:.4,band:[0,2]},pole:{hard:.8,wide:.25,band:[0,2]},car:{hard:.5,wide:1.5,band:[.25,1.05]}
}
export const whole=()=>({hits:[],count:0,front:0,rear:0,left:0,right:0,scratch:[0,0],wheels:wheelAt.map(()=>({bend:0,toe:0,flat:false,off:false,wear:0,rag:0})),
 lamps:[false,false,false,false],mirrors:[false,false],glass:[false,false,false,false],screens:[0,0],hood:false,trunk:false,
 leak:0,coolant:1,roof:[0,0],flip:null,over:false,oil:0,oilLevel:1,dry:0,slick:false,spills:[],smolder:0,fire:0,burn:0,engine:false,hv:false,bags:{},bagTime:0,off:false,dead:false,faint:0,out:false,daze:0,report:null,news:[],
 run:{toeF:0,toeR:0,gripF:1,gripR:1,drag:0,pull:0,shake:0}})
// What bent and flat wheels do to the driving
function settle(D){
 const w=D.wheels,axle=(i,j,k)=>(w[i][k]+w[j][k])/2,grip=(i,j)=>(1-(w[i].flat+w[j].flat)*.17-(w[i].off+w[j].off)*.2)*(1-min(.3,(w[i].bend+w[j].bend)*.12))
 D.run={toeF:axle(0,1,'toe'),toeR:axle(2,3,'toe')*.5,gripF:grip(0,1),gripR:grip(2,3),drag:0,pull:0,shake:0}
 for(const [i,{flat,bend,off}] of w.entries()){const f=flat*.5+min(1.2,bend)*.45+off*1.1;D.run.drag+=f;D.run.pull+=f*wheelAt[i][1]/turning;D.run.shake+=off?.6:flat*.5+min(1,bend)}
}
function tell(s,text){s.damage.news.push(text)}
function puncture(s,i){const w=s.damage.wheels[i];if(!w.flat){w.flat=true;tell(s,'Tyre punctured · '+corners[i])}}
// An impulse between the car and an obstacle. (nx,nz) points from the obstacle to the car.
export function strike(s,nx,nz,a,b,what,other){
 const si=sin(s.yaw),co=cos(s.yaw),nf=si*nx+co*nz,ns=co*nx-si*nz
 const of=other?si*other.vx+co*other.vz:0,ol=other?co*other.vx-si*other.vz:0
 const vf=s.v-s.yawRate*b-of,vl=s.lateral+s.yawRate*a-ol,vn=nf*vf+ns*vl
 if(vn>=0)return 0
 const hit=-vn,arm=ns*a-nf*b,slide=nf*a+ns*b,vt=nf*vl-ns*vf,thing=things[what]
 const more=other?mass/other.mass*(1+other.arm**2/other.turning):0,bounce=.06+.22*exp(-hit/2)
 const J=(1+bounce)*hit/(1+arm*arm/turning+more),F=clamp(-vt/(1+slide*slide/turning+more),-.3*J,.3*J)
 const own=-(nf*s.v+ns*s.lateral),speed=hypot(s.v,s.lateral)
 s.v+=J*nf-F*ns;s.lateral+=J*ns+F*nf;s.yawRate=clamp(s.yawRate+(J*arm+F*slide)/turning,-7,7)
 if(hit<1&&abs(s.v)<.6)s.v=0
 if(!thing)return J
 s.impact=max(s.impact,min(1,hit/8))
 // Someone else driving into the car does no harm: damage comes only from the driver's own speed.
 if(s.fragile&&own>.3)harm(s,{a,b,nf,ns,what,speed,vt,J:hypot(J,F),force:hit*Math.sqrt((1-bounce*bounce)/(1+arm*arm/turning+more)*thing.hard)})
 return J
}
function harm(s,{a,b,nf,ns,what,speed,vt,J,force}){
 const D=s.damage,{wide,band}=things[what],side=abs(ns)>abs(nf),left=b>0?0:1
 if(side&&abs(vt)>1.5)D.scratch[left]=min(1,D.scratch[left]+min(.2,J*.05)+abs(vt)*.0004)
 D.scrape=max(D.scrape||0,min(1,abs(vt)/12))
 if(force<1.3)return
 const zone=side?left?'right':'left':nf<0?'front':'rear',most={front:.85,rear:.7,left:.36,right:.36}[zone]
 const depth=min(most-D[zone],(force-1.3)*(side?.028:.03)*(wide<.5?1.3:1)),seed=(abs(sin(a*12.9+b*78.2+force*37.7+D.count*4.1))*43758.5)%1
 D[zone]+=depth;D.count++
 const hit={x:b,z:a,nx:ns,nz:nf,depth,wide,band,seed,force};D.hits.push(hit);if(D.hits.length>12)D.hits.shift()
 // The mark reaches parts that stand near the pushed-in spot.
 const pa=a+nf*depth,pb=b+ns*depth,near=(z,x)=>{const u=z-pa,v=x-pb,n=u*nf+v*ns,t=max(0,abs(u*ns-v*nf)-wide*.5);return hypot(n,t)}
 wheelAt.forEach(([z,x],i)=>{
  const w=D.wheels[i],c=clamp(1-near(z,x)/.8)
  if(c>.05&&force>3.5){
   const bend=c*(force-3.5)*.075,before=w.bend;w.bend=min(1.6,w.bend+bend);w.toe=clamp(w.toe+(seed>.5?1:-1)*bend*.09,-.14,.14)
   if(before<.12&&w.bend>=.12)tell(s,'Wheel bent · '+corners[i])
  }
  if(c>.24&&c*force>(wide<1?4.2:9)&&!w.off){w.off=true;tell(s,'Wheel broken off · '+corners[i])}
  if(c>(what==='rock'?.12:.22)&&force>(what==='rock'?3.2:7))puncture(s,i)
 })
 ;[[2.3,.68],[2.3,-.68],[-2.35,.7],[-2.35,-.7]].forEach(([z,x],i)=>{if(force>2.6&&near(z,x)<.5&&!D.lamps[i]){D.lamps[i]=true;tell(s,(i<2?'Headlight':'Tail light')+' broken · '+corners[i].split(' ')[1])}})
 if(band[1]>=1&&side&&force>1.6&&near(.55,b>0?1:-1)<.75)D.mirrors[left]=true
 if(side)[[.2,left],[-.7,left+2]].forEach(([z,i])=>{if(depth>.07&&band[1]>=.95&&near(z,b)<.8&&!D.glass[i]){D.glass[i]=true;s.glass[i]=s.windows[i]=1;tell(s,'Side window shattered')}})
 const crack=(i,v)=>{if(v>D.screens[i]){if(!D.screens[i])tell(s,(i?'Rear window':'Windscreen')+' cracked');D.screens[i]=v;D.crackSeed=seed}}
 if(D.front>.26||J>10)crack(0,min(1,D.front*1.3+J*.02));if(D.rear>.22)crack(1,min(1,D.rear*2))
 D.hood||=D.front>.2;D.trunk||=D.rear>.17
 if(zone==='front'&&D.front>.13&&abs(b)<.85){if(!D.leak)tell(s,'Radiator leaking');D.leak=min(1,D.leak+.2+depth*1.6)}
 // The oil sump is plastic and hangs low in front, the oil cooler sits behind the bumper.
 if(zone==='front'&&(D.front>.31&&abs(b)<.75||what==='rock'&&force>6.5)){if(!D.oil)tell(s,'Oil leaking');D.oil=min(1,D.oil+.2+depth*1.4)}
 // Leaking fluids on hot turbos: fire needs a very hard front crash.
 if(zone==='front'&&force>14&&(D.leak||D.oil)&&!D.fire&&!D.smolder)D.smolder=12
 // Airbags: belts tighten, then fuel and high voltage are cut
 const ahead=J*max(0,-nf),across=J*abs(ns)
 if(ahead>6.4&&!D.bags.front||side&&across>4.4&&!D.bags[zone]){
  if(ahead>6.4)D.bags.front=true;if(side)D.bags[zone]=true
  D.bagTime=s.time;D.off=D.hv=true;s.ready=s.ice=false;s.boot=0;s.signal=3;s.locked=false;s.launch=0;s.task=null;s.pilot=s.cruise=s.guidance=false
  tell(s,'Airbags · engine and high voltage off')
 }
 if(D.front>.5)D.engine=true
 if(force>16||D.front>.56){D.dead=true;D.engine=true;s.ready=false}
 // The driver: worse from the side, and much worse without a belt
 if(s.seated){
  const load=J*(s.belt?1:1.7)*(side?1.25:1)
  D.daze=max(D.daze,clamp((load-4)/6))
  if(load>9)D.faint=max(D.faint,2+(load-9)*.7)
  if(load>16.5)D.out=true
 }
 // A low rock holds the wheels of a car that slides into it sideways, and lifts one side of a fast one.
 if(what==='rock'){const over=side?J*abs(ns):force>13&&abs(b)>.4?force*.5:0;if(over>4)trip(s,-sign(b)*over)}
 const old=D.report&&s.time-D.report.last<4?D.report:{speed,what,change:0,force:0,start:s.time}
 if(force>old.force)old.what=what
 D.report={...old,last:s.time,change:max(old.change,J),force:max(old.force,force),g:max(old.g||0,J*J/2/(depth+.1)/9.81)}
 settle(D)
}
// --- Rolling over. Seen from behind, the car is a stiff body that falls, hits the road with its corners and tips on: per unit of mass,
// `sway` is its roll inertia and `corner` holds the points that can touch (left of the middle, above the centre of gravity). ---
const heavy=.53,sway=.45,corner=[[.86,-.53],[.97,.1],[.9,.45],[.58,.92]].flatMap(([x,y])=>[[x,y],[-x,y]])
// Something stops the wheels while the car slides sideways, so the top keeps going. By these sizes it goes over from about 6.6 m/s.
function trip(s,speed){
 const D=s.damage;if(D.flip||!s.fragile)return
 D.flip={turn:0,w:speed*heavy/(heavy**2+.86**2+sway),h:heavy,vy:0,still:0,rest:false,hard:0}
}
export function tumble(s,d){
 const D=s.damage,f=D.flip
 s.ax=s.ay=0;s.warning=false
 if(f.rest){s.v=s.lateral=s.yawRate=0;return}
 f.vy-=9.81*d;f.h+=f.vy*d;f.turn+=f.w*d
 const co=cos(f.turn),si=sin(f.turn);let sink=0,push=0
 for(let k=0;k<3;k++)for(const [i,[x,y0]] of corner.entries()){
  const roof=y0>.4,y=y0-(roof?D.roof[i%2]:0),rx=x*co-y*si,ry=x*si+y*co,low=f.h+ry
  if(low>0)continue
  if(!k)sink=max(sink,-low)
  const down=f.vy+f.w*rx;if(down>=0)continue
  const jn=-(down<-.6?1.08:1)*down/(1+rx*rx/sway),jt=clamp(-(s.lateral-f.w*ry)/(1+ry*ry/sway),-.55*jn,.55*jn)
  f.vy+=jn;s.lateral+=jt;f.w+=(rx*jn-ry*jt)/sway;push+=jn
  // Bending metal and torn-up soil eat most of the turning.
  if(y0>0)f.w*=1-min(.5,jn*.11)
  if(y0>0&&jn>.5)land(s,i%2,roof,jn,y0>.9)
 }
 f.h+=sink*.5
 const drag=min(1,push*.5/(abs(s.v)+1e-6));s.v*=1-drag;s.yawRate*=1-min(1,push*.5)
 s.impact=max(s.impact,min(1,push/4))
 f.still=abs(f.w)<.3&&abs(f.vy)<.25&&hypot(s.v,s.lateral)<.5?f.still+d:0
 if(f.still<.4)return
 s.v=s.lateral=s.yawRate=0
 if(co>.9)D.flip=null
 else{f.rest=D.over=true;tell(s,co<-.6?'The car lies on its roof · Repair':'The car lies on its side · Repair')}
}
// The side and the roof hit the ground.
function land(s,side,roof,force,top){
 const D=s.damage,first=!D.flip.hard;D.flip.hard=max(D.flip.hard,force)
 D.scratch[side]=min(1,D.scratch[side]+.25);D.scrape=1
 if(!D.mirrors[side])D.mirrors[side]=true
 if(first){
  tell(s,'Car rolled over · side airbags');D.bags.left=D.bags.right=true;D.bagTime=s.time
  D.off=D.hv=true;s.ready=s.ice=false;s.boot=0;s.signal=3;s.locked=false;s.launch=0;s.task=null;s.pilot=s.cruise=s.guidance=false
 }
 for(const i of [side,side+2])if(force>1&&!D.glass[i]){D.glass[i]=true;s.glass[i]=s.windows[i]=1;tell(s,'Side window shattered')}
 if(s.seated)D.daze=max(D.daze,clamp(force/(s.belt?9:5)))
 if(!roof||force<1.2)return
 const depth=min(.2-D.roof[side],force*.022);if(depth<.01)return
 D.roof[side]+=depth;D.count++
 const seed=(abs(sin(force*37.7+D.count*4.1))*43758.5)%1
 D.hits.push({top:true,x:(side?-1:1)*(top?.5:.72),z:-.2+(seed-.5)*.8,nx:0,nz:0,depth,wide:1.1,band:[1,2],seed,force:force*2});if(D.hits.length>12)D.hits.shift()
 for(const i of [0,1])if(D.roof[side]>.05){if(!D.screens[i])tell(s,(i?'Rear window':'Windscreen')+' cracked');D.screens[i]=max(D.screens[i],.6);D.crackSeed=seed}
}
// Names of everything that is broken
export function broken(s){
 const D=s.damage,o=[]
 for(const k of ['front','rear','left','right'])if(D[k]>.02)o.push((D[k]>(k==='front'||k==='rear'?.25:.12)?'Crushed ':'Dented ')+k+' '+Math.round(D[k]*100)+' cm')
 if(D.scratch.some(v=>v>.05))o.push('Scratched '+['left','right'].filter((_,i)=>D.scratch[i]>.05).join(' and ')+' side')
 D.wheels.forEach((w,i)=>{if(w.off)o.push('Lost wheel '+corners[i]);else if(w.flat)o.push('Flat tyre '+corners[i]);if(w.bend>=.12&&!w.off)o.push('Bent wheel '+corners[i])})
 D.lamps.forEach((v,i)=>{if(v)o.push((i<2?'Headlight ':'Tail light ')+corners[i].split(' ')[1])})
 D.mirrors.forEach((v,i)=>{if(v)o.push('Mirror '+['left','right'][i])})
 if(D.glass.some(Boolean))o.push('Side windows');D.screens.forEach((v,i)=>{if(v)o.push(i?'Rear window':'Windscreen')})
 if(D.roof.some(v=>v>.02))o.push('Dented roof '+Math.round(max(...D.roof)*100)+' cm')
 if(D.leak)o.push('Radiator');if(D.oil)o.push('Oil sump');if(D.burn>.02)o.push(spread(D)>.3?'Burnt out':'Burnt engine bay');if(D.engine)o.push('Engine');if(D.hv)o.push('High-voltage system')
 return o
}
export function damageCommand(s,k){
 const D=s.damage,still=hypot(s.v,s.lateral)<.3
 if(k==='Repair'){
  if(!still)return 'Stop the car first'
  D.glass.forEach((v,i)=>{if(v)s.windows[i]=s.glass[i]=0})
  if(D.off||D.dead){s.gear='P';s.park=true;s.signal=0}
  s.damage=whole();s.heat=min(s.heat,90);return
 }
 if(k==='Refuel'){
  if(!still||s.gear!=='P')return 'Stop and select Park first'
  if(s.ready||s.boot)return 'Switch off first'
  s.fuel=tank
 }
 if(k==='Start'&&!s.ready){
  if(D.over)return 'The car does not stand on its wheels · Repair'
  if(D.dead||D.engine&&D.hv)return 'The car is too damaged to start · Repair'
  if((s.fuel<=0||D.engine)&&(s.charge<.5||D.hv))return s.fuel>0?'The car cannot drive · Repair':'No fuel and no battery · Refuel or charge'
 }
}
export const tank=60
// Coolant and oil run out where the part broke, gather in puddles and leave a trail while the car moves.
function fluids(s,d){
 const D=s.damage
 for(const [kind,rate,level,a,time] of [['coolant',D.leak,'coolant',2-D.front,70],['oil',D.oil,'oilLevel',1.5-D.front*.4,80]]){
  if(!rate||D[level]<=0)continue
  const lost=min(D[level],rate*d/time*(s.ice?1:.5));D[level]-=lost
  const co=cos(s.yaw),si=sin(s.yaw),b=kind==='oil'?-.12:.2,x=s.x+a*si+b*co,z=s.z+a*co-b*si
  let p=D.spills.findLast(q=>q.kind===kind)
  const pool=(x,z)=>{const a=(x-s.x)*si+(z-s.z)*co,b=(x-s.x)*co-(z-s.z)*si;p={kind,x,z,sx:x,sz:z,n:0,y:s.y+a*s.slope+b*s.bank,slope:s.slope,bank:s.bank,yaw:s.yaw,area:0,r:0};D.spills.push(p);if(D.spills.length>90)D.spills.shift()}
  if(!p||hypot(p.sx-x,p.sz-z)>.35)pool(x,z)
  // A full puddle runs on as a narrow, winding stream: downhill, or slowly to the side where the road is flat.
  else if(p.r>=(p.n?.17:.4)&&p.n<26){
   const {sx,sz,n}=p,steep=hypot(s.slope,s.bank),way=(steep>.004?Math.atan2(-s.bank,-s.slope):1.9)+s.yaw+.75*sin(n*1.3+sx),far=n?.17:.36
   pool(p.x+sin(way)*far,p.z+cos(way)*far);Object.assign(p,{sx,sz,n:n+1})
  }
  p.area+=lost*(kind==='oil'?3.2:4);p.r=min(p.n?.2:1.25,.04+Math.sqrt(p.area/Math.PI))
 }
 D.slick=D.spills.some(p=>p.kind==='oil'&&p.r>.3&&hypot(p.x-s.x,p.z-s.z)<p.r+1.4)
 if(s.ice&&D.oilLevel<.2){D.dry+=d;if(D.dry>12&&!D.engine){D.engine=true;tell(s,'Engine seized · no oil')}}
}
// How far the fire has come from the engine bay into the cabin, 0 to 1
export const spread=D=>clamp((D.burn-.2)/.45)
// Smoke first, then small flames. After a good minute the engine bay burns, after two the cabin, and after about five all is burnt out. Rain holds it down.
function burning(s,d){
 const D=s.damage
 if(D.smolder>0){D.smolder-=d;if(D.smolder<=0){D.smolder=0;D.fire=.03;tell(s,'Fire under the hood · stop the car')}}
 if(!D.fire)return
 D.fire=D.burn<1?min(1-.5*min(1,s.rainfall),D.fire+d/75):max(0,D.fire-d/40);D.burn=min(1,D.burn+d*D.fire/210)
 if(D.burn>.12&&!D.dead){D.dead=D.engine=D.hv=true;s.ready=s.ice=false;tell(s,'The fire has destroyed the engine')}
 // Heat bursts the glass and the tyres, front to back.
 const far=spread(D);if(!far)return
 for(const [i,at] of [.12,.9].entries())if(far>at&&D.screens[i]<1){D.screens[i]=1;D.crackSeed??=.4}
 for(const [i,at] of [.3,.36,.6,.68].entries())if(far>at&&!D.glass[i]){D.glass[i]=true;s.glass[i]=s.windows[i]=1;if(!i)tell(s,'The fire has reached the cabin')}
 for(const [i,at] of [.08,.2,.8,.95].entries())if(far>at&&!D.wheels[i].off){const w=D.wheels[i];if(!w.flat){w.flat=true;D.popped=(D.popped||0)+1;tell(s,'Tyre burst in the fire · '+corners[i]);settle(D)}w.rag=min(1,w.rag+d*D.fire/45)}
}
// Runs every step: the dazed driver lets go, a cut-off car rolls out, and hard driving over rough ground wears the tyres.
export function suffer(s,input,rough,d){
 const D=s.damage
 D.scrape=max(0,(D.scrape||0)-d*6);D.daze=D.out?1:max(D.faint>0?1:0,D.daze-d*.3)
 if(D.faint>0||D.out){D.faint=max(0,D.faint-d);input={steer:0,gas:0,brake:0};s.pilot=s.cruise=s.guidance=false}
 if((D.off||D.dead||s.water>.45)&&!s.ready&&!s.boot&&s.gear!=='P'){
  s.v-=sign(s.v)*min(abs(s.v),1.2*d)
  if(hypot(s.v,s.lateral)<.3){s.gear='P';s.park=true;s.ratio=1}
 }
 if(D.engine)s.ice=false
 // The coolant keeps running out while the engine runs.
 if(D.leak&&s.ice)D.leak=min(1,D.leak*(1+d*.008))
 fluids(s,d);burning(s,d)
 if(D.leak&&s.ice&&s.heat>=121){D.engine=true;D.smolder||=4;tell(s,'Engine stopped · overheated')}
 const u=abs(s.v)
 // Loose ground piles up against wheels that slide sideways.
 D.furrow=rough>.3&&abs(s.lateral)>9.4&&!D.flip?(D.furrow||0)+d:0
 if(D.furrow>.15)trip(s,-s.lateral*.8)
 // A flat tyre falls apart within about 700 m and the bare rim is left.
 for(const w of D.wheels)if(w.flat&&!w.off)w.rag=min(1,w.rag+u*d/700)
 if(s.fragile&&rough>.6&&u>22)wheelAt.forEach(([a,b],i)=>{
  // Each tyre meets its own bumps.
  const x=s.x+a*sin(s.yaw)+b*cos(s.yaw),z=s.z+a*cos(s.yaw)-b*sin(s.yaw),w=D.wheels[i]
  w.wear+=(u-22)*max(0,sin(x*1.3+z*2.1)*sin(z*.37-x*.61))*d
  if(w.wear>22&&!w.flat){puncture(s,i);settle(D)}
 })
 return input
}
// --- Other cars. They keep to their lane until the driver hits one, then they slide, turn and stay where they stop ---
export function bump(s,car){
 if(abs(car.x-s.x)+abs(car.z-s.z)>12)return
 const c=cos(car.yaw),n=sin(car.yaw),theirs=size(car),turn=.28*(theirs.w**2+theirs.l**2)
 for(const at0 of [1.52,0,-1.52]){
  const at=at0>0?at0-s.damage.front:at0<0?at0+s.damage.rear:0,dx=s.x+at*sin(s.yaw)-car.x,dz=s.z+at*cos(s.yaw)-car.z
  const x=dx*c-dz*n,z=dx*n+dz*c,qx=clamp(x,-theirs.w,theirs.w),qz=clamp(z,-theirs.l,theirs.l),ex=x-qx,ez=z-qz,far=hypot(ex,ez),deep=.98-far
  if(deep<=0||far<.001)continue
  const nx=(ex*c+ez*n)/far,nz=(ez*c-ex*n)/far,own=-(nx*(sin(s.yaw)*s.v+cos(s.yaw)*s.lateral)+nz*(cos(s.yaw)*s.v-sin(s.yaw)*s.lateral))
  s.collision=true
  if(own<.3&&!car.free){car.m-=min(.1,deep)*(sign(dx*n+dz*c)||1)*(car.dir||1);car.v=min(car.v,max(0,abs(s.v)-1));continue}
  car.free??={vx:n*car.v,vz:c*car.v,w:0}
  const f=car.free,nf=sin(s.yaw)*nx+cos(s.yaw)*nz,ns=cos(s.yaw)*nx-sin(s.yaw)*nz
  // Arm of the push about the other car's middle
  const rx=qx*c+qz*n,rz=qz*c-qx*n,arm=rz*nx-rx*nz
  const was=s.damage.count,J=strike(s,nx,nz,at-.98*nf,-.98*ns,'car',{vx:f.vx,vz:f.vz,mass:theirs.mass,turning:turn,arm})
  s.x+=nx*deep*.4;s.z+=nz*deep*.4;car.x-=nx*deep*.6;car.z-=nz*deep*.6
  if(!J)continue
  const push=J*mass/theirs.mass;f.vx-=nx*push;f.vz-=nz*push;f.w=clamp(f.w-arm*push/turn,-6,6)
  if(push>1.5)car.dent={end:sign(qz)||1,depth:min(.7,(car.dent?.depth||0)+push*.035)}
 }
}
export function slideCar(s,car,d){
 const f=car.free,v=hypot(f.vx,f.vz),k=v?max(0,v-6.5*d)/v:0
 f.vx*=k;f.vz*=k;f.w*=exp(-2.2*d);if(v<.05)f.w=0
 car.x+=f.vx*d;car.z+=f.vz*d;car.yaw+=f.w*d
 let i=Math.floor(car.m/spacing),best=1e9
 for(let j=i-3;j<=i+3;j++){const p=at(max(0,j)),e=(car.x-p.x)**2+(car.z-p.z)**2;if(e<best){best=e;i=max(0,j)}}
 const p=at(i),cross=(car.x-p.x)*p.nx+(car.z-p.z)*p.nz,over=abs(cross)-7
 // The road edge holds a sliding wreck.
 if(over>0){const o=sign(cross);car.x-=o*over*p.nx;car.z-=o*over*p.nz;const out=(f.vx*p.nx+f.vz*p.nz)*o;if(out>0){f.vx-=1.2*out*o*p.nx;f.vz-=1.2*out*o*p.nz}}
 car.m=i*spacing-(car.x-p.x)*p.nz+(car.z-p.z)*p.nx;car.y=p.y+p.grade*(car.m-i*spacing);car.grade=p.grade*cos(car.yaw-Math.atan2(-p.nz,p.nx));car.v=0;car.braking=true
 car.lane=abs(cross)<5?sign(cross||1)*2.65:9
 // Out of sight the road is cleared.
 if(abs(car.m-s.roadM)>420){car.lane=-2.65*(car.dir||1);car.free=car.dent=null;car.v=car.pace||0;car.m=s.roadM+800;recast(car,s.traffic)}
}
