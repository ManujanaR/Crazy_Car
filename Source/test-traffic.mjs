// Cars from both sides: long drives in which nobody of the traffic touches anybody, and only the driver can cause a crash.
// `node test-traffic.mjs [part]` runs one part, without a number all of them at the same time.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {at,begin,crossings,spacing} from './course.mjs'
import {colour,LINE,signals} from './junction.mjs'
import {command,initial,step} from './physics.mjs'
import {solid} from './rules.mjs'
import {way} from './traffic.mjs'
import {ready,size,vehicles} from './vehicles.mjs'
signals.on=true
const parts=[]
const start=(seed,more={},cars=6)=>{
 begin(seed);const s=initial(),i=40,p=at(i);Object.assign(s,{seated:true,belt:true,ready:true,gear:'D',park:false,index:i,x:p.x-2.65*p.nx,y:p.y,z:p.z-2.65*p.nz,yaw:Math.atan2(-p.nz,p.nx),...more})
 for(let n=0;n<cars;n++)command(s,'Traffic');return s
}
const corners=c=>{const q=size(c),a=Math.sin(c.yaw),b=Math.cos(c.yaw);return [-1,-.5,0,.5,1].map(k=>[c.x+a*k*(q.l-q.w),c.z+b*k*(q.l-q.w),q.w])}
const touch=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)<12&&corners(a).some(([x,z,r])=>corners(b).some(([u,v,q])=>Math.hypot(x-u,z-v)<r+q-.15))
// Steers the driver by the Driving Assistant or leaves the car parked in its lane.
// `node test-traffic.mjs soak 100 160` drives on many other roads.
const [soak,low,high]=process.argv.slice(2),many=soak==='soak'
const runs=many?Array.from({length:high-low},(_,k)=>[+low+k,1,(+low+k)%3===0?1:0,[45,70,95,130][(+low+k)%4]]):[[3,0,0,45],[4,0,1],[5,1,0,60],[6,1,1],[7,1,0,130],[8,1,0,95]]
for(const [seed,mixed,parked,target] of runs)parts.push(()=>{
 let dice=seed;Math.random=()=>(dice=dice*16807%2147483647)/2147483647
 if(mixed)ready.push(...Object.keys(vehicles).slice(1))
 const s=start(seed);assert.equal(s.traffic.length,12);assert.equal(s.traffic.filter(c=>way(c)<0).length,6)
 if(parked)Object.assign(s,{gear:'P',park:true});else{s.target=target;command(s,'Pilot');assert.ok(s.pilot)}
 let passes=0,wrong=0,moved=0,met=0,stuck=0,own=0;const pairs=new Set(),kinds=new Set(),trouble=[],secs=200
 for(let i=0;i<120*secs;i++){
  const was=s.traffic.map(c=>[c.v,c.lane,c.m,(c.m-s.roadM)*way(c)]),plan=s.planned;step(s,{})
  if(s.collision||s.impact)trouble.push(`the driver is touched at ${(i/120).toFixed(1)}`)
  if(!parked&&s.planned>0&&plan<0){own++;if(solid(s.index)&&s.nearTraffic&&s.traffic.every(c=>c.v>1))trouble.push('the assistant passes on a solid line')}
  s.traffic.forEach((c,j)=>{
   const [v,l,m,ahead]=was[j],jump=Math.abs(c.m-m)>5
   if(!jump&&c.lane!==l&&c.lane===2.65*way(c)){passes++;if(solid(Math.floor(c.m/spacing))&&!c.call&&!s.traffic.some(o=>o.v<1&&Math.abs(o.m-c.m)<60)&&!(s.v<1&&Math.abs(s.roadM-c.m)<60))wrong++}
   if(!jump&&way(c)<0&&ahead<0&&(c.m-s.roadM)*way(c)>=0)met++
   if(!jump&&(v-c.v)*120>8.1)trouble.push('brakes too hard')
   if(!jump)moved+=Math.abs(c.m-m);if(c.v<.3)stuck+=1/120;kinds.add(c.model)
  })
  if(s.traffic.some(c=>Math.abs(c.m-s.roadM)>2200))trouble.push('a car is lost far away')
  if(i%10===0)for(let a=0;a<12;a++)for(let b=a+1;b<12;b++){const p=s.traffic[a],q=s.traffic[b];if(!p.free&&touch(p,q)&&!pairs.has(a*12+b)){pairs.add(a*12+b);trouble.push(`${p.model||'m5'} ${way(p)} and ${q.model||'m5'} ${way(q)} touch at ${(i/120).toFixed(1)} s, lanes ${p.lane+(p.shift||0)} ${q.lane+(q.shift||0)}`)}}
 }
 console.log(JSON.stringify({seed,parked,target,passes,own,met,km:+(moved/1000).toFixed(1),stuck:Math.round(stuck),drove:Math.round(s.trip||0)}))
 assert.deepEqual(trouble,[]);assert.equal(wrong,0,'passes on a solid line');assert.ok(met>8&&moved>12*secs*7,'traffic flows')
 if(mixed)assert.ok(kinds.size>6)
})
// Beside a crossing for five minutes, with signs and with traffic lights: everybody gets through, nobody touches, nobody drives on red.
const watch=(seed,on)=>{
 let dice=seed;Math.random=()=>(dice=dice*16807%2147483647)/2147483647;ready.push(...Object.keys(vehicles).slice(1))
 const s=start(seed);at(3000);const c=crossings[0],p=at(c.i-36);c.lights=on
 Object.assign(s,{index:c.i-36,x:p.x-15*p.nx,z:p.z-15*p.nz,y:p.y,gear:'P',park:true,v:0})
 const trouble=new Set(),waits=new Map();let turned=0,through=0,red=0,longest=0
 for(let i=0;i<120*300;i++){
  const was=s.traffic.map(c=>[!!c.turning,Math.hypot(c.x,c.z),c.x,c.z]);step(s,{})
  s.traffic.forEach((q,j)=>{
   const a=Math.hypot(was[j][2]-c.x,was[j][3]-c.z),b=Math.hypot(q.x-c.x,q.z-c.z),l=size(q).l
   if(Math.hypot(q.x-was[j][2],q.z-was[j][3])>3)return
   if(q.turning&&!was[j][0])turned++
   if(!q.turning&&a>5&&b<=5)through++
   // Over the line with the front, on red
   if(on&&a-l>LINE-1&&b-l<=LINE-1&&!q.call&&!was[j][0]){const side=Math.abs(Math.sin(q.yaw))>.5;if(colour(c,s.time,side)==='red')red++}
   if(q.v<.3&&b<90){const w=(waits.get(q)||0)+1/120;waits.set(q,w);longest=Math.max(longest,w)}else waits.set(q,0)
  })
  if(i%10===0)for(let a=0;a<12;a++)for(let b=a+1;b<12;b++){const p=s.traffic[a],q=s.traffic[b];if(touch(p,q))trouble.add(`${p.model} ${way(p)}${p.turning?'T':''} and ${q.model} ${way(q)}${q.turning?'T':''}`+(process.env.WHY?` ${(i/120).toFixed()} ${Math.hypot(p.x-c.x,p.z-c.z).toFixed()} ${Math.hypot(q.x-c.x,q.z-c.z).toFixed()} v${p.v.toFixed()} ${q.v.toFixed()}`:''))}
 }
 ready.length=0;const report={seed,on,turned,through,red,longest:Math.round(longest)};console.log(JSON.stringify(report));return {...report,trouble:[...trouble]}
}
if(many&&process.env.WATCH)parts.length=0
for(const [seed,on] of many?runs.flatMap(([n])=>[[n,true],[n,false]]):[[3,true],[4,false],[6,true]])if(!many||process.env.WATCH)parts.push(()=>{const r=watch(seed,on);assert.deepEqual(r.trouble,[]);assert.ok(r.turned>5&&r.through>5&&!r.red&&r.longest<110,'flows: '+JSON.stringify(r))})
// The driver on the wrong side: cars that come closer warn, go to the edge and slow down.
parts.push(()=>{
 const s=start(4,{},0);let i=60;while([...Array(50)].some((_,j)=>solid(i+j*4)))i+=5
 const p=at(i),yaw=Math.atan2(-p.nz,p.nx);Object.assign(s,{index:i,x:p.x+2.65*p.nx,z:p.z+2.65*p.nz,yaw,v:0,gear:'P',park:true})
 s.traffic=[{dir:-1,m:(i+130)*spacing,lane:2.65,v:20,pace:16,keen:.8}];const c=s.traffic[0];let slow=99,edge=0,alarm=false
 for(let n=0;n<120*30;n++){step(s,{});assert.ok(!s.collision&&!s.impact);edge=Math.max(edge,c.edge||0);if(Math.abs(c.m-s.roadM)<8)slow=Math.min(slow,c.v)}
 assert.ok(edge>2.2&&slow<9&&c.m<s.roadM-20,JSON.stringify({edge,slow,m:c.m-s.roadM}))
 // Coming closer at speed they also flash and sound the horn, and a head-on crash counts both speeds.
 const crash=v=>{Object.assign(s,{index:i,x:p.x-2.65*p.nx,z:p.z-2.65*p.nz,yaw,v:0,lateral:0,yawRate:0,gear:'N',park:false,laneAssist:false,mode:2});command(s,'Repair');Object.assign(s,{gear:'N',park:false,v:15});s.traffic=[{dir:-1,m:(i+20)*spacing,lane:-2.65,v}];for(let n=0;n<480&&!s.damage.count;n++)step(s,{});assert.ok(s.damage.count&&s.traffic[0].free,'crash');return s.damage.report.force}
 const standing=crash(0),both=crash(15);assert.ok(both>standing*1.5,`${standing} ${both}`)
 Object.assign(s,{gear:'N',v:0,lateral:0,yawRate:0,x:p.x+2.65*p.nx,z:p.z+2.65*p.nz,yaw,index:i});command(s,'Repair');Object.assign(s,{gear:'N',park:false,v:12});s.traffic=[{dir:-1,m:(i+62)*spacing,lane:2.65,v:20,pace:16,keen:.8}]
 for(let n=0;n<120*6;n++){step(s,{});alarm||=s.traffic[0].alarm>s.time}assert.ok(alarm,'flashes and sounds the horn')
 console.log('Wrong side and head-on',{standing,both})
})
// The Driving Assistant passes a slow car on a free road and comes back. With somebody coming closer it waits until they are past.
parts.push(()=>{
 const s=start(4,{},0);let i=60;while([...Array(100)].some((_,j)=>solid(i+j*4)||at(i+j*4).town>.5))i+=5
 const pass=more=>{
  const p=at(i);Object.assign(s,{index:i,x:p.x-2.65*p.nx,z:p.z-2.65*p.nz,yaw:Math.atan2(-p.nz,p.nx),v:22,lateral:0,yawRate:0,gear:'D',park:false,target:100,signal:0});if(s.pilot)command(s,'Pilot');s.traffic=[{m:(i+30)*spacing,lane:-2.65,v:11},...more];command(s,'Pilot')
  let out=0,back=0,met=0;for(let n=0;n<120*40&&!back;n++){step(s,{});assert.ok(!s.collision&&!s.impact&&s.pilot);if(!out&&s.planned>0)out=n/120;if(out&&s.planned<0&&s.cross<-1.5)back=n/120;if(more[0]&&!met&&s.traffic[1].m<s.roadM)met=n/120}
  return {out,back,met}
 }
 const free=pass([]),waits=pass([{dir:-1,m:(i+190)*spacing,lane:2.65,v:22}])
 console.log('Driving Assistant passes',{free,waits});assert.ok(free.out&&free.back&&waits.met&&waits.out>waits.met,'waits for the car that comes')
})
if(many)for(const part of parts)try{part();ready.length=0}catch(error){ready.length=0;console.log('FAILED',error.message.slice(0,500))}
else if(soak)parts[soak-1]()
else{
 const codes=await Promise.all(parts.map((_,k)=>new Promise(done=>spawn(process.execPath,[fileURLToPath(import.meta.url),k+1],{stdio:'inherit'}).on('exit',done))))
 assert.ok(codes.every(c=>c===0));console.log('Traffic: both ways, passing, wrong side and head-on')
}
