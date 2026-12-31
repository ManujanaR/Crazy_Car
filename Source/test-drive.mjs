import assert from 'node:assert/strict'
import {restore,save} from './storage.mjs'
import {setup,settings,field,presets} from './powertrain.mjs'
import {hear,levels,surroundings} from './sound.js'
import {initial,command,step,tick,doors,shut,lit,rail} from './physics.mjs'
import {railed} from './ground.mjs'
import {broken,spread,suffer,whole} from './damage.mjs'
import {climate,clock,coat,kinds,look,sunAt,wiping} from './weather.mjs'
import {at,begin,changes,crossings,distance,first,laybys,local,SIDE,spacing,spot,survey,take} from './course.mjs'
import {roadUsers} from './road-users.js'
import {Group} from 'three'
import {limit} from './rules.mjs'
import {flashing,parkedAs,ready,recast,size,vehicles} from './vehicles.mjs'
import {bays} from './parking.mjs'
import {understand,answer,vocabulary,phrases} from './voice.mjs'

// Rain wets a car, snow settles on a parked one and blows off a fast one, and rain rinses the dust away.
{
 const o={},w={...initial(),snowfall:0,rainfall:0,sand:0,snow:0,wet:0},pass=(n,v,loose)=>{for(let i=0;i<n*10;i++)coat(o,w,v,.1,loose);return o.film}
 begin(1);w.rainfall=.8;assert.ok(pass(10,10).wet>.95);w.rainfall=0;assert.ok(pass(120,20).wet<.05)
 w.snowfall=.85;assert.ok(pass(120,0).snow>.9);assert.ok(pass(60,30).snow<.35);w.snowfall=0
 assert.ok(pass(120,20,.9).dust>.5);w.rainfall=.8;assert.ok(pass(40,10).dust<.1)
}
const s=initial()
const run=(n,input={})=>{for(let i=0;i<n;i++)step(s,input)}
const ok=(k,brake=false)=>assert.equal(command(s,k,brake),undefined,k)
const blocked=(k,brake=false)=>assert.ok(command(s,k,brake),k)
assert.ok(Object.values(levels(s,true)).every(([gain])=>gain===0))
blocked('Start',true)
s.seated=true
blocked('Start',true)
ok('Belt')
ok('BackLeftCool');ok('BackRightWarm')
assert.deepEqual(s.rearTemp,[20,22])
assert.equal(s.temp,21);assert.equal(s.passengerTemp,21)
ok('MirrorLeft');ok('MirrorSide')
for(let i=0;i<12;i++)ok('MirrorUp')
assert.deepEqual(s.mirrors,[[-.035,0],[0,.28]])
blocked('Start')
for(const panel of doors){
 ok(panel);run(110);assert.equal(s.opening[panel],1)
 blocked('Start',true);ok(panel);blocked('Start',true);run(110)
}
assert.ok(shut(s))
ok('Start',true);blocked('D',true)
run(206,{brake:true});assert.ok(s.ready&&!s.ice)
ok('Hood');blocked('D',true);ok('Hood');run(110)
blocked('D');ok('D',true);blocked('Park');ok('Park',true)
ok('WindowFrontLeft');ok('WindowRearRight')
run(200,{gas:true})
assert.deepEqual(s.glass,[1,0,0,1])
// Switches lower, stop and raise the glass.
{
 const w=initial();command(w,'WindowRearLeftDown');for(let i=0;i<60;i++)step(w,{})
 command(w,'WindowRearLeftStop');const at=w.glass[2];assert.ok(at>.2&&at<.5)
 for(let i=0;i<60;i++)step(w,{});assert.equal(w.glass[2],at)
 command(w,'WindowRearLeftUp');for(let i=0;i<200;i++)step(w,{});assert.deepEqual(w.glass,[0,0,0,0])
}
assert.ok(s.ice&&s.v>8&&s.spin>0)
assert.ok(levels(s,true).high[0]>0)
assert.ok(levels(s,true).road[0]>0)
blocked('R',true);blocked('P');blocked('FrontLeft');blocked('Start',true)
ok('Up');assert.equal(s.gear,'M');ok('Down');ok('D')
run(230,{brake:true});assert.equal(s.v,0)
ok('R',true);run(120,{gas:true,steer:1});assert.ok(s.v<0&&s.yawRate<0)
blocked('D',true);run(180,{brake:true});ok('P')
ok('Hybrid');ok('Mode');ok('Save1');blocked('M2');command(s,'M2',false,true);ok('M1')
assert.equal(s.hybrid,1);assert.equal(s.mode,1)
s.rain=true;assert.ok(lit(s))
ok('Start');assert.ok(!s.ready&&s.park)
function straight(){
 Object.assign(s,initial(),{seated:true,belt:true,ready:true,gear:'D',park:false,x:0,yaw:0})
}
straight()
let t100,t200
for(let i=1;i<1600;i++){
 step(s,{gas:true})
 if(s.v*3.6>=100)t100??=i*tick
 if(s.v*3.6>=200){t200=i*tick;break}
}
console.log('Standing start (s)',t100.toFixed(2),t200.toFixed(2))
assert.ok(Math.abs(t100-3.5)<.15&&Math.abs(t200-10.9)<.25)
straight()
s.hybrid=1;run(300,{gas:.8});assert.ok(!s.ice&&s.charge<86)
const electric=levels(s,true)
assert.ok(electric.road[0]>0)
for(const k of ['idle','low','mid','high','coast'])assert.equal(electric[k][0],0)
const pre=s.charge;run(70,{brake:true});assert.ok(s.charge>pre)
straight()
s.x=-14;s.z=30;s.index=32;s.yaw=-Math.PI/2;s.v=18;run(60)
assert.ok(s.impact>0&&s.v<1&&s.x>-20)
straight()
s.x=-14;s.yaw=0.14
while(s.z<60&&s.time<15){step(s,{gas:true});assert.equal(s.impact,0)}
assert.ok(Math.abs(s.x)<2&&s.z>=60)
// Endless roads: even steps, always advancing, never touching themselves, with parking areas on straights.
const routes=new Set()
for(const seed of [2,3,4,5]){
 begin(seed)
 const n=Math.round(50000/spacing),found=new Set()
 for(let i=first;i<n;i++){
  const a=at(i),b=at(i+1),d=Math.hypot(b.x-a.x,b.z-a.z)
  assert.ok(Math.abs(d-spacing)<.001&&b.z-a.z>.5&&a.nx*b.nx+a.nz*b.nz>.99&&a.k<1/24)
  assert.ok(Math.abs(a.grade)<.084&&Math.abs(b.grade-a.grade)<.0023&&Math.abs(b.y-a.y-(a.grade+b.grade)/2*spacing)<1e-6&&a.y>-120&&a.y<420,'gentle slopes')
  if(i%7===0){
   found.add(limit(i))
   assert.ok(distance(a.x,a.z)<.01)
   if(!crossings.some(c=>i>c.i-20&&i<c.i+40))for(const side of [-20,20])assert.ok(distance(a.x+side*a.nx,a.z+side*a.nz)>19.5,'the road keeps clear of itself')
  }
 }
 assert.ok(found.size>3&&laybys.length>8,laybys.length)
 // Places come in random order with random lengths, never twice in a row, and change gradually.
 const route=[];let from=first
 for(let i=first+1;i<n;i++){
  const a=at(i-1),b=at(i)
  for(const k of ['town','desert','coast','hill'])assert.ok(Math.abs(b[k]-a[k])<.02&&b[k]>=0&&b[k]<=1,k)
  assert.ok(b.town+b.desert+b.coast<1.0001)
  if(a.area!==b.area){route.push([a.area,(i-from)*spacing/1000]);from=i}
 }
 console.log('Route',seed,route.slice(0,9).map(([k,l])=>k+' '+l.toFixed(1)).join(', '))
 routes.add(route.map(r=>r[0]).join());assert.ok(new Set(route.map(r=>r[0])).size===5&&route.slice(1).every(([,l])=>l>1&&l<9))
 for(const l of laybys)for(let j=-28;j<=31;j++)assert.ok(at(l.i+j).k===0&&Math.abs(at(l.i+j).grade)<.001&&Math.abs(l.y-at(l.i+j).y)<.1&&Math.abs(local(l,at(l.i+j).x,at(l.i+j).z).x)<.001)
}
assert.equal(routes.size,4)
begin(2);const again=at(9000).x;begin(3);at(1);begin(2);assert.equal(at(9000).x,again);begin()
straight()
for(let i=0;i<24000&&s.trip<2500;i++){
 const p=at(s.index+5),angle=Math.atan2(p.x-s.x,p.z-s.z)-s.yaw
 step(s,{steer:Math.min(1,Math.max(-1,Math.sin(angle)*3.6)),gas:s.v<14})
 assert.equal(s.impact,0)
}
assert.ok(s.trip>=2500&&s.tripTime>140)
console.log('Startup, interlocks, reverse, windows, profiles, battery, collision, parking exit and endless road passed')
// The road behind can be driven back to its closed end.
straight();Object.assign(s,{yaw:Math.PI,x:2.65,v:20});for(let i=0;i<4000;i++)step(s,{gas:s.v<20?.3:0})
assert.ok(s.index>first&&s.index<first+9&&Math.abs(s.v)<1)
// The car's body, not its centre, stops at the drawn guardrail.
for(let i=40;i<220;i++)at(i).rails={'1':true,'-1':true}
for(const yaw of [.12,.6,1.4]){
 straight();Object.assign(s,{z:120,yaw,v:15,index:73})
 let widest=0,touched=false
 for(let i=0;i<720;i++){
  step(s,{gas:.3});touched||=s.impact>0
  const p=at(s.index),facing=Math.abs(Math.sin(s.yaw)*p.nx+Math.cos(s.yaw)*p.nz)
  widest=Math.max(widest,Math.abs(s.cross)+2.5*facing+.98*Math.sqrt(Math.max(0,1-facing**2)))
 }
 if(yaw<.5)assert.ok(s.v>8,'a glancing hit slides along the rail')
 assert.ok(touched&&widest<rail+.35,`rail ${yaw}: ${widest.toFixed(2)}`)
}
{
 const scene=new Group(),draw=roadUsers(scene)
 straight();ok('Traffic');s.traffic[0].m=20;step(s,{});draw(s,false)
 assert.ok(scene.children.some(m=>m.count>0),'traffic is drawn')
 ok('Traffic');s.traffic=[];draw(s,false);assert.ok(scene.children.every(m=>!m.count))
}
straight()

straight()
for(let hybrid=0;hybrid<5;hybrid++)for(let program=0;program<6;program++){
 for(let dsc=0;dsc<3;dsc++)for(let drive=0;drive<=dsc;drive++)for(let mode=0;mode<3;mode++){
  for(let response=0;response<3;response++)for(let suspension=0;suspension<3;suspension++)for(let regen=0;regen<3;regen++){
   for(let steering=0;steering<2;steering++)for(let brakes=0;brakes<2;brakes++)for(let sound=0;sound<2;sound++){
     straight()
     Object.assign(s,{hybrid,program,dsc,drive,mode,response,suspension,regen,steering,brakes,sound,gear:program>=3?'M':'D'})
     run(3,{gas:.7,steer:.1})
     assert.ok(s.v>0&&s.charge<=100&&Number.isFinite(s.yawRate))
     if(drive===2)assert.equal(s.frontForce,0)
     if(hybrid>=3)assert.ok(s.ice&&s.electricShare>0)
   }
  }
 }
}
straight()
for(const k in settings){
 if(k==='Drive')continue
 for(let i=0;i<settings[k].length;i++){
  const old=s[field(k)];ok(k);assert.notEqual(s[field(k)],old)
 }
}
blocked('Drive');ok('DSC');ok('Drive');assert.equal(s.drive,1)
ok('DSC');ok('Drive');assert.equal(s.drive,2)
ok('DSC');assert.equal(s.drive,0)
straight()
s.hybrid=1;run(12,{gas:1});assert.ok(s.ice)
s.charge=0;run(10,{gas:.5});assert.ok(s.ice&&!s.electricShare)
s.charge=80;ok('Up');run(1);assert.ok(s.ice)
ok('D');s.v=40;run(1);assert.ok(s.ice)
straight()
s.charge=62;ok('Hybrid');ok('Hybrid');run(800,{gas:.75})
assert.ok(Math.abs(s.charge-62)<.1&&s.fuel<47)
straight()
s.hybrid=4;s.heat=119;run(5,{gas:1});assert.ok(!s.electricShare)
s.v=250/3.6;s.ratio=7;run(20,{gas:1});assert.ok(s.v<=250/3.6)
const shifts=[]
for(let program=0;program<6;program++){
 straight();s.program=program
 if(program<3){
  while(s.ratio===1&&s.time<8)step(s,{gas:.7})
 }else ok('Up')
 shifts.push(s.shift)
}
assert.equal(new Set(shifts).size,6)
straight();s.v=30;s.ratio=3;blocked('Down')
assert.deepEqual(s.presets,presets)
ok('M1');assert.deepEqual(setup(s),presets[0])
blocked('M2');assert.deepEqual(setup(s),presets[0])
command(s,'M2',false,true);assert.deepEqual(setup(s),presets[1])
ok('Steering');ok('Save2')
let stored
globalThis.localStorage={setItem(k,v){stored=v},getItem(){return stored}}
assert.ok(save(s))
const saved=setup(s)
stored='{"best":99}';save(s);assert.equal(JSON.parse(stored).best,99,'old lap records are kept')
straight();restore(s);assert.deepEqual(s.presets[1],saved)
stored='{"presets":[{"drive":42}]}';restore(s);assert.deepEqual(s.presets[0],presets[0])
straight()
blocked('Boost');s.v=45;blocked('Boost')
s.v=22;s.ratio=5;ok('Boost')
assert.ok(s.boost&&s.program===5&&s.ratio===2)
run(24,{gas:1});run(1)
assert.ok(!s.boost&&s.gear==='D'&&s.program===0)
ok('Boost');run(1,{brake:true});assert.ok(!s.boost)
ok('Boost');ok('Boost');assert.ok(!s.boost)
const pedals={brake:true,gas:true}
for(const fail of [{warm:9999},{drive:2,dsc:2},{ratio:2},{heat:110},{charge:1},{cooldown:4}]){
 straight();command(s,'M2',false,true);Object.assign(s,fail)
 run(40,pedals);assert.equal(s.launch,0)
}
straight();command(s,'M2',false,true);run(120,pedals)
assert.ok(s.launch===1&&Math.abs(s.rpm-3100)<5&&!s.v)
run(1,{brake:true});assert.equal(s.launch,0)
run(100,pedals);run(1450,{gas:1})
assert.ok(Math.abs(s.times[100]-3.5)<.15&&Math.abs(s.times[200]-10.9)<.25&&s.cooldown>0)
assert.ok(s.times.quarter>s.times[200])
console.log('Launch Control (s)',s.times)
for(const setup of [{},{hybrid:1},{program:4,dsc:2}]){
 straight();Object.assign(s,setup);run(120,pedals);assert.equal(s.launch,1);run(1450,{gas:1})
 assert.ok(Math.abs(s.times[100]-3.5)<.15&&Math.abs(s.times[200]-10.9)<.25,JSON.stringify(setup))
}
// Sound follows the engine to its redline, and the outside and electric notes play only where they belong.
straight();Object.assign(s,{ice:true,rpm:7200,gas:1})
assert.ok(Math.abs(levels(s,true).high[1]*3070-7200)<1&&!levels(s,true).exhaust_high[0]&&levels(s,false).exhaust_high[0]>0)
assert.equal(levels(s,true).electric[0],0)
Object.assign(s,{ice:false,v:15});assert.ok(levels(s,true).electric[0]>0)
straight()
// Rear steering, top speed and the optional Driver's Package.
for(let v=0;v<80;v+=4)for(const steer of [-1,1]){straight();s.v=v;run(60,{steer});assert.ok(Math.abs(s.rearAngle)<=.0262)}
for(const [fitted,limit] of [[false,250],[true,305]]){
 straight();Object.assign(s,{package:fitted,v:(limit-8)/3.6,ratio:8})
 for(let i=0;i<900;i++){s.x=s.z=s.yaw=0;run(1,{gas:1})}
 assert.ok(Math.abs(s.v*3.6-limit)<1,limit)
}
// Charging, locking and folding.
straight();Object.assign(s,{gear:'P',park:true,charge:50});blocked('Plug');ok('Flap');ok('Plug');blocked('Flap');blocked('D',true)
run(120);assert.ok(Math.abs(s.charge-50-7.4*60/669)<.02);ok('Plug');ok('Flap');ok('D',true);blocked('Flap')
Object.assign(s,initial());ok('Lock');blocked('FrontLeft');blocked('Flap');ok('Lock');ok('FrontLeft');blocked('Lock')
straight();ok('SeatHeat');assert.equal(s.seatHeat,1);ok('SeatVent');assert.ok(!s.seatHeat&&s.seatVent);ok('WheelHeat');assert.ok(s.wheelHeat)
// Parks itself from the start straight, then retraces its path out, seated or by phone.
for(const seated of [true,false]){
 Object.assign(s,initial(),{seated,belt:seated,ready:seated,trail:[]});ok('AutoPark')
 for(let i=0;i<12000&&s.task;i++){run(1);assert.ok(!s.impact)}
 const bay=bays.map(b=>({x:b.x,z:b.z+laybys[0].z})).find(b=>Math.abs(b.z-s.z)<.3)
 assert.ok(bay&&!s.task&&Math.abs(s.x-bay.x)<.5&&Math.abs(s.yaw+Math.PI/2)<.06&&s.gear==='P'&&s.park&&s.ready===seated)
 ok('Backup');for(let i=0;i<12000&&s.task;i++){run(1);assert.ok(!s.impact)}
 assert.ok(!s.task&&s.z<0&&s.gear==='P')
}
// The same works beside a later stretch that points another way.
{
 at(9000);const l=laybys.find(l=>Math.abs(l.yaw)>.3),p=at(l.i-18);straight();Object.assign(s,{index:l.i-18,x:p.x,z:p.z,yaw:l.yaw});assert.ok(Math.abs(l.yaw)>.1)
 ok('AutoPark');for(let i=0;i<12000&&s.task;i++){run(1);assert.ok(!s.impact)}
 const q=local(l,s.x,s.z);assert.ok(bays.some(b=>Math.abs(b.z-q.z)<.3)&&Math.abs(q.x+16.3)<.5&&s.limit===30)
}
straight();ok('AutoPark');run(200);run(1,{brake:true});assert.ok(!s.task)
straight();s.x=5;s.yaw=1.5;blocked('AutoPark');blocked('Backup')
// Lane departure steers back without a signal, but not past the driver's own indicator.
for(const signal of [0,1]){
 straight();Object.assign(s,{v:28,yaw:.05,x:3,z:80,index:55,signal});let warned=false,widest=0
 for(let i=0;i<300;i++){run(1,{gas:.2});warned||=!!s.departure;widest=Math.max(widest,s.cross)}
 assert.equal(warned,!signal);if(!signal)assert.ok(widest<6)
}
// Hills: gravity speeds the car up downhill, slows it uphill, and every way of standing still holds.
{
 let i=700;while(at(i).grade<.055||at(i).k||at(i+60).k||at(i).side<.3)i++
 const put=(turn=0,more={})=>{const p=at(i);straight();Object.assign(s,{index:i,x:p.x,z:p.z,yaw:Math.atan2(-p.nz,p.nx)+turn,...more})}
 const sprint=turn=>{put(turn);let n=0;while(s.v<14&&n<2000){step(s,{gas:.6});n++}return n}
 const up=sprint(0),down=sprint(Math.PI);assert.ok(up>down*1.15,`${up} ${down}`)
 put(0,{gear:'N'});run(120);assert.ok(s.v<-.3);put(Math.PI,{gear:'N'});run(120);assert.ok(s.v>.3)
 for(const turn of [0,Math.PI]){put(turn,{gear:'P',park:true});run(240);assert.equal(s.v,0);put(turn,{v:8});run(400,{brake:1});assert.equal(s.v,0)}
 put(0,{charge:0,fuel:0});run(120);assert.ok(s.v>=0,'does not roll back in Drive')
 put();run(60,{gas:.5});assert.ok(s.slope>.05&&Math.abs(s.bank)<.01&&s.y>at(i).y);run(1500,{gas:1});assert.ok(!Object.keys(s.personal).length,'a hill run is not a record')
}
// Crossroads: level, never near another road, and the wheel decides which way the route goes on.
{
 for(const seed of [2,3,4,5]){
  begin(seed);at(12000);assert.ok(crossings.length>2,crossings.length)
  for(const c of crossings){
   assert.equal(new Set([c.to,...c.arms.map(a=>a.to),at(c.i).area]).size,4,'three other places to choose from')
   for(let j=-40;j<45;j++)assert.ok(Math.abs(at(c.i+j).grade)<1e-9&&Math.abs(at(c.i+j).x-c.x)<1e-6)
   for(const arm of c.arms)for(let j=60;j<270;j+=9)for(let k=0;k<400;k+=4){const p=arm.points[j],q=at(c.i+k);assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>45)}
  }
 }
 const reach=(more={})=>{begin(1);begin(4);at(2000);const c=crossings[0];straight();Object.assign(s,{index:c.i-30,x:c.x-2.65,z:c.z-66,y:c.y,v:11,...more});return c}
 // Drives along the middle of a lane of whichever road heads the wanted way.
 const drive=(c,yaw,meters)=>{
  let far=0
  for(let n=0;n<9000&&far<meters;n++){
   const dx=s.x-c.x,dz=s.z-c.z,along=dx*Math.sin(yaw)+dz*Math.cos(yaw),cross=dx*Math.cos(yaw)-dz*Math.sin(yaw)
   // Aim at the lane 9 m ahead, once the turn has begun
   const turn=s.z>c.z-17||yaw===0,aim=turn?yaw+Math.atan2(-(cross+2.65),9):Math.atan2(c.x-2.65-s.x,9)
   run(1,{steer:Math.max(-1,Math.min(1,2.6*Math.sin(aim-s.yaw))),gas:s.v<(turn&&yaw?7:11)?.4:0,brake:s.v>8&&yaw&&s.z>c.z-60?.4:0});assert.equal(s.impact,0,`hit the rail at ${along} ${cross}`);far=along
  }
  assert.ok(far>=meters)
 }
 for(const [turn,k] of [[SIDE,0],[-SIDE,1],[0,2]]){
  const c=reach(),to=k<2?c.arms[k].to:c.to,ground=[[60,30],[-80,40],[15,90],[200,120]].map(([x,z])=>{survey(c.x+x,c.z+z);return [spot.d,spot.field]})
  drive(c,turn,70)
  assert.equal(c.to,to);assert.ok(s.index>c.i+25&&Math.abs(s.cross+2.65)<1.2,`${s.index-c.i} ${s.cross}`)
  // Choosing a road does not change the ground beside it.
  for(const [n,[x,z]] of [[60,30],[-80,40],[15,90],[200,120]].entries()){survey(c.x+x,c.z+z);assert.ok(Math.abs(spot.d-ground[n][0])<1e-6&&Math.abs(spot.field-ground[n][1])<.02)}
  let i=c.i+1;while(at(i).area===at(c.i).area)i++;assert.equal(at(i).area,to,'leads to the place on the signpost')
 }
 // Turning back at the crossing opens the first road again.
 {const c=reach(),old=at(c.i+40),to=c.to;drive(c,SIDE,40);assert.notEqual(at(c.i+40),old);const a=c.arms.find(a=>a.yaw===0);take(c,a);assert.equal(at(c.i+40),old);assert.equal(c.to,to)}
 // Going straight on leaves the side roads as short stubs with a barrier.
 {
  const c=reach();s.pilot=false;ok('Pilot');for(let n=0;n<12000&&!c.closed;n++){run(1);assert.equal(s.impact,0)}
  assert.ok(c.closed&&s.pilot&&changes.length&&c.arms.every(a=>a.points.length===40),'the assistant drives straight on')
  const a=c.arms[0],p=a.points[25];straight();Object.assign(s,{index:c.i+8,x:p.x,z:p.z,yaw:a.yaw,v:15});run(900,{gas:.2})
  assert.ok(Math.abs(s.v)<1&&Math.hypot(s.x-c.x,s.z-c.z)<84&&Math.hypot(s.x-c.x,s.z-c.z)>70,'the stub is closed')
 }
 // Traffic already past the crossing stays on its road.
 {const c=reach();s.traffic=[{m:(c.i+12)*spacing,lane:-2.65,pace:13,v:13}];drive(c,-SIDE,60);const t=s.traffic[0];const old=c.arms.find(a=>a.yaw===0);assert.ok(t.road&&t.z>c.z+40&&Math.min(...old.points.map(p=>Math.hypot(p.x-t.x,p.z-t.z)))<3.2)}
 begin()
}
// Crashes: damage follows speed, angle, place and obstacle, and comes only from the driver.
{
 // Into an obstacle ahead on an open meadow. `off` shifts it to the left of the car's path.
 begin(1);begin(4);at(6000);const open=(()=>{let i=700;while(!(at(i).desert===1&&at(i+60).desert===1&&!crossings.some(c=>Math.abs(c.i-i)<220)&&!laybys.some(l=>Math.abs(l.i-i)<220)))i++;return i+30})()
 const into=(v,{off=0,turn=0,kind='tree',r=.4,secs=2,more={},side}={})=>{
  straight();const p=at(open),yaw=.4+turn;Object.assign(s,{index:open,x:p.x+70*p.nx,z:p.z+70*p.nz,yaw,v:v/3.6,gear:'N',...more})
  if(side){s.lateral=s.v*side;s.v=0}
  const way=side?[Math.cos(yaw)*side,-Math.sin(yaw)*side]:[Math.sin(yaw),Math.cos(yaw)],gap=side?1.6:3.4,x=s.x+way[0]*gap+off*(side?Math.sin(yaw):Math.cos(yaw)),z=s.z+way[1]*gap+off*(side?Math.cos(yaw):-Math.sin(yaw))
  s.solids=[{x,z,r:kind==='house'?0:r,w:kind==='house'?4:0,l:kind==='house'?4:0,yaw,kind}]
  if(kind==='house'){s.solids[0].x+=way[0]*4;s.solids[0].z+=way[1]*4}
  const kin=v=>v.v**2+v.lateral**2+2.25*v.yawRate**2,e=kin(s);run(secs*120);assert.ok(kin(s)<=e+.01&&Number.isFinite(s.x+s.v+s.yaw),'a crash adds no energy');return s.damage
 }
 let last=-1;for(const v of [3,15,30,45,60]){const D=into(v,{kind:'house'});assert.ok(D.front>last,`${v} ${D.front}`);last=D.front;console.log('House at',v,'km/h:',broken(s).join(', ')||'nothing',D.out?'· driver out':D.faint?'· driver faint':D.daze>.2?'· dazed':'',D.dead?'· car dead':'')}
 let D=into(3,{kind:'house'});assert.deepEqual(broken(s),[]);D=into(56,{kind:'house'});assert.ok(D.front>.4&&D.front<.62&&D.bags.front&&D.off&&s.signal===3&&!s.ready&&s.gear==='P','56 km/h barrier test '+D.front)
 // The corner that is hit breaks, not the other one.
 D=into(40,{off:.75});assert.ok(D.lamps[0]&&!D.lamps[1]&&D.wheels[0].bend>D.wheels[1].bend&&!D.wheels[3].bend);const spun=s.yaw;D=into(40,{off:-.75});assert.ok(D.lamps[1]&&!D.lamps[0]&&D.wheels[1].bend>D.wheels[0].bend)
 D=into(35,{side:1,off:.2});assert.ok(D.left>.08&&!D.right&&D.glass.some(Boolean)&&!D.front,broken(s).join());D=into(35,{side:-1,off:-1.4});assert.ok(D.right>.08&&!D.left&&D.wheels[3].bend>.1&&!D.wheels[1].bend,broken(s).join()+JSON.stringify(D.wheels))
 D=into(-30,{});assert.ok(D.count===0||D.rear>0)
 straight();{const p=at(open);Object.assign(s,{index:open,x:p.x+70*p.nx,z:p.z+70*p.nz,yaw:0,v:-8,gear:'N'});s.solids=[{x:s.x,z:s.z-3.4,r:.4,w:0,l:0,yaw:0,kind:'tree'}];run(60);assert.ok(s.damage.rear>.1&&!s.damage.front&&!s.damage.leak)}
 // Rocks burst tyres sooner than trees bend them, soft obstacles hurt less.
 D=into(22,{off:.8,kind:'rock',r:.6});assert.ok(D.wheels[0].flat&&!D.wheels[1].flat,broken(s).join());assert.ok(into(40,{kind:'cactus'}).front<into(40).front*.75)
 // A hundred crashes, a hundred results
 const seen=new Set();for(let n=0;n<100;n++){const D=into(12+n*.7,{off:((n*37)%19-9)/10,kind:['tree','rock','house','pole','cactus'][n%5],secs:.6});seen.add(JSON.stringify([D.front,D.left,D.right,D.wheels,D.lamps]))}
 assert.equal(seen.size,100)
 // The driver: awake at 25, faint at 45, out at 75. Without a belt sooner. Outside the car nobody faints.
 D=into(25,{kind:'house'});assert.ok(!D.faint&&!D.out);D=into(42,{kind:'house',secs:.5});assert.ok(D.faint>1&&!D.out);run(1200);assert.ok(!s.damage.faint&&s.damage.daze<.01);D=into(75,{kind:'house'});assert.ok(D.out&&D.dead);blocked('Start',true)
 D=into(25,{kind:'house',secs:.5,more:{belt:false}});assert.ok(D.faint>0);D=into(75,{kind:'house',more:{seated:false}});assert.ok(!D.out)
 // Rolling over: only after sliding fast sideways over loose ground or into a rock; it always ends at rest, on the ground, and Repair puts the car back.
 {const slide=(v,more={},kind)=>{into(0,{off:60,secs:0,more:{lateral:v,laneAssist:false,dsc:2,...more}});if(kind)into(v*3.6,{side:1,off:.1,kind,r:.6,secs:0,more});let most=0;for(let i=0;i<2400;i++){run(1);const f=s.damage.flip;if(f){most=Math.max(most,Math.abs(f.turn));assert.ok(f.h>.3&&f.h<4&&Number.isFinite(f.turn+s.x),'the car stays on the ground '+f.h)}}
   assert.ok(!s.damage.flip||s.damage.flip.rest,'it comes to rest');return most}
  assert.equal(slide(8),0);const ends=[10.5,12,14,17,20,25].map(v=>{const most=slide(v);console.log('Sideways at',v,'m/s: turned',Math.round(most*57),'degrees,',s.damage.flip?Math.round(s.damage.flip.turn*57%360)+' at rest':'back on its wheels',broken(s).join(', '));return most});assert.ok(ends.at(-1)>1.4&&s.damage.roof.some(Boolean)&&s.damage.bags.left)
  s.damage.flip||=null;if(s.damage.over)blocked('Start',true);assert.ok(slide(22,{},'rock')>.3);assert.equal(slide(25,{fragile:false}),0);ok('Repair');assert.deepEqual(s.damage,whole())
  // Hard corners and full braking on the road never tip the car.
  for(const v of [20,40,60]){straight();Object.assign(s,{v,dsc:2,laneAssist:false});for(let i=0;i<400;i++){run(1,{steer:i%160<80?1:-1,brake:i>200?1:0});if(s.surface!=='asphalt')break;assert.ok(!s.damage.flip)}}
  into(75,{kind:'house'})}
 // Repair, and the switch that turns damage off
 ok('Repair');assert.deepEqual(broken(s),[]);assert.deepEqual(s.damage,whole());assert.ok(s.gear==='P');into(60,{kind:'house',more:{fragile:false}});assert.deepEqual(broken(s),[])
 // A flat tyre wears down to the rim.
 straight();s.damage.wheels[1].flat=true;for(let i=0;i<4800;i++){s.v=20;suffer(s,{},0,tick)}assert.equal(s.damage.wheels[1].rag,1);s.v=s.lateral=0
 // After a medium crash the car still drives, and pulls to the side of its flat tyre.
 const drift=wheel=>{straight();Object.assign(s,{v:20,x:-2.65,laneAssist:false});if(wheel>=0){s.damage.wheels[wheel].flat=true;into.settle?.();const D=s.damage;D.run={...D.run,gripF:.83,drag:.5,pull:.5*[.86,-.85][wheel]/2.25}}run(240,{gas:.5});return s.x+2.65};assert.ok(drift(0)>drift(-1)+.1&&drift(1)<drift(-1)-.1)
 D=into(30,{off:.7,kind:'tree'});const damaged=JSON.stringify(D.wheels);s.solids=[];if(!s.ready){Object.assign(s,{gear:'P',park:true});s.signal=0;ok('Start',true);run(260,{brake:1});assert.ok(s.ready)}
 Object.assign(s,{gear:'D',park:false});run(600,{gas:.6});assert.ok(s.v>3&&JSON.stringify(s.damage.wheels)===damaged,'a damaged car still drives '+s.v)
 // A leaking radiator overheats the engine, then it stops. The battery still drives if it is alive.
 straight();s.damage.leak=.6;s.hybrid=3;let hot=0;for(let i=0;i<40000&&!s.damage.engine;i++){s.x=0;s.z=0;s.index=18;s.v=20;s.charge=60;step(s,{gas:.7});hot=i}assert.ok(s.damage.engine&&hot>2400,`${hot}`);run(2);assert.ok(!s.ice&&s.ready)
 // Oil and coolant: they leak only when their part broke, make puddles, and an engine without oil stops.
 D=into(30,{kind:'house'});assert.ok(D.leak&&!D.oil&&!D.smolder&&D.spills.every(p=>p.kind==='coolant'));D=into(45,{kind:'house',secs:20});assert.ok(D.oil&&!D.fire&&D.spills.some(p=>p.kind==='oil'&&p.r>.2)&&D.oilLevel<1&&D.coolant<1)
 straight();s.damage.oil=1;s.hybrid=3;let dry=0;for(;dry<40000&&!s.damage.engine;dry++){s.x=0;s.z=dry*.1;s.index=18;s.v=12;step(s,{gas:.5})}assert.ok(s.damage.oilLevel<.2&&dry>6000&&s.damage.spills.length>50&&s.damage.spills.length<=90,`${dry}`)
 // Fire: not in a hard crash, only in a very hard one. It grows, burns out, and Repair undoes it.
 D=into(65,{kind:'house',secs:4});assert.ok(D.smolder&&!D.fire);run(4800);assert.ok(D.fire>.2&&D.fire<.6&&spread(D)===0,'small at first '+D.fire);run(12000);assert.ok(D.fire>.9&&D.dead&&spread(D)>0&&spread(D)<.7,'reaches the cabin after minutes '+D.burn);run(32000);assert.ok(D.fire===0&&D.burn===1&&D.glass.every(Boolean)&&D.wheels.every(w=>w.flat||w.off));ok('Repair');assert.deepEqual(s.damage,whole())
 // A wheel breaks off only when it is hit very hard itself.
 assert.ok(into(40,{off:.8}).wheels.every(w=>!w.off));D=into(80,{off:.8});assert.deepEqual(D.wheels.map(w=>w.off),[true,false,false,false]);assert.ok(broken(s).includes('Lost wheel front left')&&D.run.drag>1)
 // Another car: it takes its share, slides away and stays. Driving clean in dense traffic breaks nothing.
 straight();Object.assign(s,{v:20,x:-2.65,laneAssist:false,mode:2,gear:'N'});s.traffic=[{m:70,v:0,lane:-2.65}];s.z=0;run(600);assert.ok(s.damage.front>.05&&s.traffic[0].free&&s.traffic[0].dent.end===-1&&s.traffic[0].m>71&&s.v<12,JSON.stringify([s.damage.front,s.traffic[0].m,s.v]))
 straight();Object.assign(s,{x:-2.65,v:0,gear:'N'});s.traffic=[{m:20,v:16,pace:16,lane:-2.65}];run(1200);assert.equal(s.damage.count,0,'nobody drives into a standing car')
 straight();Object.assign(s,{x:-2.65,v:25});s.traffic=[{m:4,v:25,pace:30,lane:-2.65}];run(500,{brake:1});assert.equal(s.damage.count,0,'nor into a braking one')
 begin();straight();for(let i=0;i<6;i++)ok('Traffic');s.x=-2.65;ok('Pilot');for(let i=0;i<36000;i++)step(s,{});assert.ok(s.trip>4000);assert.deepEqual(broken(s),[]);assert.equal(s.damage.count,0)
 // A small car flies away, a fire truck hardly moves and does more harm.
 const into2=model=>{straight();Object.assign(s,{v:20,x:-2.65,z:0,laneAssist:false,mode:2,gear:'N'});s.damage=whole();s.traffic=[{m:70,v:0,lane:-2.65,model}];run(600);return [s.damage.front,s.traffic[0].m-70]}
 {const [soft,far]=into2('accent'),[hard,near]=into2('firetruck');assert.ok(hard>soft*1.2&&far>near*3&&near>0,JSON.stringify({soft,far,hard,near}));s.damage=whole()}
 // Nobody gets a vehicle that has not arrived; only emergency vehicles on a call flash, one side at a time.
 {const c={model:'jeep'};recast(c);assert.equal(c.model,'jeep');assert.equal(parkedAs({look:3}),undefined)
  ready.push('ambulance','jeep');for(let i=0;i<60;i++){recast(c,[{model:'ambulance'}]);assert.ok(['m5','jeep'].includes(c.model)&&!c.call)}ready.length=0
  const seen=new Set();for(let t=0;t<2;t+=.02){const f=flashing({model:'police',call:true},t);seen.add(f.side+':'+f.color)}assert.equal(seen.size,4);assert.equal(flashing({model:'police'},0),undefined);assert.equal(flashing({model:'jeep',call:true},0),undefined)}
 begin();straight()
 // Racing over a rough meadow bursts a tyre in the end, driving gently does not.
 const meadow=v=>{straight();for(let i=0;i<4800&&!s.damage.wheels.some(w=>w.flat);i++){s.v=v;s.damage.wheels.length;s.x=i*.2;s.z=3e3+i*.21;suffer(s,{},.9,tick)}return s.damage.wheels.filter(w=>w.flat).length};assert.equal(meadow(15),0);assert.equal(meadow(35),1)
}
// Fuel and battery close to BMW's figures: about 10.3 l and 25 kWh per 100 km in mixed driving, a 60 l tank.
{
 const cruise=(kmh,more)=>{straight();Object.assign(s,{fan:2,...more});const f=s.fuel,c=s.charge;let m=0;for(let i=0;i<14400;i++){s.x=0;s.z=0;s.index=18;s.yaw=s.lateral=s.yawRate=0;s.y=0;step(s,{gas:Math.min(1,Math.max(0,.2+(kmh/3.6-s.v)*.3))});if(i<2400){s.fuel=f;s.charge=c;m=0}else m+=s.v*tick}return [(f-s.fuel)/m*1e5,(c-s.charge)*.186/m*1e5]}
 const petrol=[50,100,130].map(v=>cruise(v,{charge:0})[0]),electric=[50,100,130].map(v=>cruise(v,{hybrid:1})[1]);console.log('l/100 km at 50, 100, 130:',petrol.map(v=>v.toFixed(1)).join(', '),' kWh/100 km:',electric.map(v=>v.toFixed(1)).join(', '))
 assert.ok(petrol[1]>7&&petrol[1]<11.5&&petrol[2]>petrol[1]&&electric[1]>17&&electric[1]<27&&electric[2]>electric[1])
 assert.ok(cruise(100,{hybrid:1,snow:1,outside:0})[1]>electric[1]*1.2);assert.ok(cruise(100,{hybrid:1,sky:{wind:1,clouds:0,rain:0,snow:0},temp:28})[1]!==electric[1])
 straight();s.fuel=.0001;s.charge=0;s.v=20;run(240,{gas:1});assert.ok(!s.ice&&s.fuel===0);const v=s.v;run(600,{gas:1});assert.ok(s.v<v,'no energy, no drive');run(3000,{brake:1});ok('P',true);ok('Start');blocked('Start',true);ok('Refuel');assert.equal(s.fuel,60);ok('Start',true)
}
// Time and weather: the light follows the hour, nothing jumps, and the weather suits the place.
{
 const day=new Date(2026,2,20,9,30);straight();climate(s,1/60,day);assert.ok(Math.abs(s.hour-9.5)<.001&&clock(s)==='09:30')
 for(const [k,test] of [['Morning',()=>s.sunAt.x>.3&&s.daylight>.9&&!s.night],['Afternoon',()=>s.sunAt.y>.5&&s.sunAt.x<0],['Evening',()=>s.dusk&&s.sunAt.x<-.8],['Night',()=>s.night&&!s.daylight]]){ok(k);climate(s,0,day);assert.ok(test()&&!s.realTime,k+JSON.stringify(s.sunAt))}
 ok('RealTime');climate(s,0,day);assert.equal(clock(s),'09:30')
 for(const month of [0,3,6,9]){let up=0;for(let m=0;m<1440;m++)up+=sunAt(m/60,month*30.4+15).y>0;assert.ok(up>600&&up<850,'day length '+up/60)}
 // Light changes smoothly over a whole day in every weather.
 for(const kind in kinds){let old;s.sky={...kinds[kind]};s.rainfall=s.sky.rain;s.snowfall=s.sky.snow;s.flash=0
  for(let m=0;m<=1440;m++){s.sunAt=sunAt(m/60%24,80);s.daylight=1;const l=look(s);for(const v of Object.values(l).flat())assert.ok(Number.isFinite(v)&&v>=0);if(old)for(const k in l)[l[k]].flat().forEach((v,j)=>assert.ok(Math.abs(v-[old[k]].flat()[j])<.09,kind+k));old=l}}
 // Two hours of automatic weather
 let seen=new Set(),last,n=0;straight();const random=()=>(n=(n*16807+11)%2147483647)/2147483647;n=5
 for(let k=0;k<72000;k++){s.time+=.1;climate(s,.1,day,random);seen.add(s.weather);const now=[...Object.values(s.sky),s.wet,s.snow];if(last)now.forEach((v,j)=>assert.ok(v>=0&&v<=1&&Math.abs(v-last[j])<.012,'weather jumps'));last=now}
 assert.equal(seen.size,6,[...seen].join())
 // Buttons work within seconds. Snow falls in the forest, rain at the coast, sand in the desert.
 begin(1);begin(4);at(12000);const spot=k=>{let i=0;while(!(at(i)[k]>.99))i++;return i}
 const wait=(k,i,secs=45)=>{straight();s.index=i;ok(k);for(let n=0;n<secs*10;n++){s.time+=.1;climate(s,.1,day)}}
 wait('Snow',0);assert.ok(s.snowfall>.8&&s.snow>.9&&!s.rain&&!s.autoWeather);wait('Snow',spot('coast'));assert.ok(s.rain&&s.snowfall<.01&&s.snow<.01);wait('Snow',spot('desert'));assert.ok(s.sand>.8&&!s.rain&&!s.snow)
 wait('Rain',0);assert.ok(s.rain&&s.wet>.9&&lit(s)&&wiping(s)===2);ok('Clear');{let dry=0;for(let n=0;n<200;n++){s.time+=.1;climate(s,.1,day);if(s.rainfall<.05){dry+=.1;if(Math.abs(dry-4)>.2)assert.equal(wiping(s)>0,dry<4,'wipers clear the glass, then stop '+dry)}}assert.ok(dry>8)}for(let n=0;n<2200;n++){s.time+=.1;climate(s,.1,day)}assert.ok(!s.rain&&s.wet<.05&&!wiping(s))
 wait('Storm',0,60);assert.equal(wiping(s),3);let flashes=0,claps=0;for(let n=0;n<6000;n++){s.time+=.1;climate(s,.1,day);flashes+=s.flash>.59;claps+=s.clap}assert.ok(flashes>15&&claps>10)
 // Braking distances: dry, wet, snow
 const stop=more=>{straight();Object.assign(s,{v:25,...more});let m=0;while(s.v>0){step(s,{brake:1});m+=s.v/120}return m},dry=stop(),wet=stop({wet:1}),white=stop({snow:1})
 assert.ok(wet>dry*1.2&&white>wet*1.3&&white<dry*3,[dry,wet,white].join());console.log('Braking from 90 km/h (m): dry',dry.toFixed(0),'wet',wet.toFixed(0),'snow',white.toFixed(0))
 // Every kind of weather can be heard, a dry calm day cannot.
 {
  // The recorded V8 has no gap from idle to the limiter, and its pieces are never stretched to more than about half a step beyond their note.
  for(let rpm=700;rpm<=7200;rpm+=50)for(const inside of [true,false]){straight();Object.assign(s,{ready:true,ice:true,rpm,gas:1});const l=levels(s,inside,true),on=Object.entries(l).filter(([k,v])=>k.startsWith('v8_')&&v[0]>.02);assert.ok(on.length&&on.length<3&&on.every(([,v])=>v[1]>=.59&&v[1]<1.75),rpm+JSON.stringify(on))}
  // Louder close by, on the right ear when it is on the right, higher while it approaches
  const ear={x:0,z:0,yaw:0},right=hear(ear,{x:-6,z:0}),far=hear(ear,{x:-60,z:0});assert.ok(right.pan>.5&&hear(ear,{x:6,z:0}).pan<-.5&&right.gain>far.gain*5&&hear({...ear,yaw:Math.PI},{x:-6,z:0}).pan<-.5)
  assert.ok(hear(ear,{x:0,z:50,vz:-20}).rate>1.05&&hear(ear,{x:0,z:50,vz:20}).rate<.95)
  {straight();const day={...s,index:0,daylight:1,rainfall:0,snowfall:0,snow:0},night={...day,daylight:0};assert.ok(surroundings(day).forest>.3&&surroundings(night).forest===0)}
  const heard=(more,inside=true)=>{straight();Object.assign(s,{v:20,...more});const l=levels(s,inside);for(const [g,r] of Object.values(l))assert.ok(Number.isFinite(g)&&g>=0&&r>0);return ['rain','drum','wind','blade','spray','sand','crunch'].filter(k=>l[k][0]>.05).join()}
  const calm={clouds:0,rain:0,snow:0,wind:.1},storm={...calm,wind:1}
  assert.equal(heard({sky:calm}),'');assert.equal(heard({sky:storm,rainfall:1,wet:1}),'rain,drum,wind,spray');assert.equal(heard({sky:storm,rainfall:1,wet:1},false),'rain,wind,spray')
  assert.equal(heard({sky:calm,snow:1}),'crunch');assert.equal(heard({sky:storm,sand:1}),'wind,sand')
 }
 // A gust moves a fast car a little, not out of its lane at once.
 straight();s.v=40;s.gust=1;run(120,{gas:.5});assert.ok(s.x>.02&&s.x<2.5,`${s.x}`)
 begin()
}
// Off the asphalt: loose ground, open ground beside the road, solid things and the way back.
{
 const place=(i,cross=-2.65,turn=0,more={})=>{const p=at(i);straight();Object.assign(s,{index:i,x:p.x+cross*p.nx,z:p.z+cross*p.nz,y:p.y,yaw:Math.atan2(-p.nz,p.nx)+turn,...more});return p}
 const find=(from,ok)=>{let i=from;while(!ok(at(i),i))i++;return i}
 begin(1);begin(4);at(12000)
 const flat=(k,j=0)=>p=>p[k]>.99&&!p.dirt&&Math.abs(p.grade)<.02&&!railed(p,1)&&!railed(p,-1)
 const dirt=find(0,p=>p.dirt===1&&p.desert<.1),sandy=find(0,p=>p.dirt===1&&p.desert>.9),forest=find(-40,p=>!p.dirt&&p.area==='forest')
 // Loose ground takes longer to speed up and to stop on, and the assistant slows down for it.
 const stop=i=>{place(i,0,0,{v:20});let m=0;while(s.v>0){step(s,{brake:1});m+=s.v/120}return m}
 const on={asphalt:stop(forest),dirt:stop(dirt+2),sandy:stop(sandy+2)};assert.ok(on.dirt>on.asphalt*1.25&&on.sandy>on.dirt,JSON.stringify(on))
 place(dirt-60,-2.65,0,{v:28,target:105});ok('Pilot');let fast=0;for(let n=0;n<1500;n++){run(1);if(at(s.index).dirt>.6)fast=Math.max(fast,s.v)}
 assert.ok(s.index>dirt&&fast>12&&fast<21.5,`${fast}`);assert.ok(s.pilot);assert.equal(limit(dirt+30)<=80,true)
 // Straight off the road and on over the meadow, without a jump in height. The wheels follow the drawn ground.
 const desert=find(700,p=>flat('desert')(p)),i=desert+20
 for(const [n,way] of [[i,1],[i,-1],[forest,1]]){
  place(n,way*4,way*.5,{v:12});let y=s.y
  for(let k=0;k<700;k++){run(1,{gas:.35});assert.ok(Math.abs(s.y-y)<.06,`step of ${s.y-y}`);y=s.y;assert.equal(s.impact,0)}
  assert.ok(s.offRoute&&s.surface!=='asphalt'&&s.jolt.some(v=>v),s.surface);blocked('Pilot')
  ok('Road');run(1);assert.ok(!s.offRoute&&Math.abs(s.cross+2.65)<.1&&Math.abs(s.v)<.1,`${s.offRoute} ${s.cross} ${s.v}`);blocked('Road')
  assert.ok(Math.cos(s.yaw-Math.atan2(-at(s.index).nz,at(s.index).nx))>.99)
 }
 // Nobody is standing where the car comes back.
 place(i,30);run(1);{const p=at(s.index);s.traffic=[{x:p.x-2.65*p.nx,z:p.z-2.65*p.nz}]}ok('Road');assert.ok(Math.hypot(s.x-s.traffic[0].x,s.z-s.traffic[0].z)>9)
 // Trees, rocks and houses stop the car from any side.
 for(const q of [{r:.4,w:0,l:0,yaw:0},{r:0,w:5,l:4,yaw:.7}])for(const turn of [0,1.5,3,4.4]){
  const p=place(i,40,turn,{v:16}),x=s.x+22*Math.sin(s.yaw),z=s.z+22*Math.cos(s.yaw);s.solids=[{x,z,...q}]
  let hit=false,least=1e9;for(let k=0;k<400;k++){run(1,{gas:.3});hit||=s.impact>.5;least=Math.min(least,Math.hypot(s.x-x,s.z-z))}
  assert.ok(hit&&least>q.r+q.l+.7,`${least}`)
 }
 // A guardrail holds from both sides.
 {const p=place(i,13,-Math.PI/2,{v:9});for(let k=-40;k<60;k++)at(i+k).rails={'1':true,'-1':true};let least=99;for(let k=0;k<300;k++){run(1,{gas:.4});least=Math.min(least,s.cross)}assert.ok(least>9.5,`${least}`)}
 // Full throttle digs in, gentle throttle climbs out.
 place(i+70,40);run(1);assert.equal(s.surface,'sand');s.dsc=2;run(1800,{gas:1});assert.ok(s.dig>.6&&s.v<1.5,`dig ${s.dig} at ${s.v}`);run(2400,{gas:.3});assert.ok(s.dig<.1&&s.v>1,`${s.dig} ${s.v}`)
 // With DSC even full throttle gets away.
 place(i+30,40);run(960,{gas:1});assert.ok(s.v>12&&s.dig<.1,`${s.v} ${s.dig}`)
 // The sea keeps the car on the beach.
 const c=at(find(0,(p,i)=>p.coast===1&&at(i+80).coast===1)+40);straight();Object.assign(s,{x:c.x+c.shore*30,z:c.z,yaw:c.shore*Math.PI/2,v:14,index:0});while(at(s.index)!==c)s.index++
 let low=99;for(let k=0;k<2400;k++){run(1,{gas:.5});low=Math.min(low,s.y-c.sea)}assert.ok(low>-1.6&&low<.5,`${low}`)
 begin()
}
// Evasion clears an obstacle that braking alone would hit.
straight();Object.assign(s,{v:30,x:-2.65,z:0});s.traffic=[{m:98,v:0,lane:-2.65}]
{
 let acting=false,evaded=false
 for(let i=0;i<500;i++){acting||=s.emergency;run(1,{steer:acting&&s.x<1.2&&s.z<98?1:acting&&s.yaw>.02?-1:0});evaded||=s.evading;assert.ok(!s.collision)}
 assert.ok(evaded)
}
straight()
for(const [text,want] of [['Open the trunk',['Trunk']],['close the trunk',[]],['Set the temperature to 23 degrees',['Warm','Warm']],['heat my seat',['SeatHeat']],
 ['drive electric',['Hybrid']],['turn the lights off',['Lights','Lights']],['sport mode',['Mode']],['park the car',['AutoPark']],['make it rain',['Rain']],['make it snow',['Snow']],['start a storm',['Storm']],['repair the car',['Repair']],['refuel the car',['Refuel']],['sunny weather please',['Clear']],['make it night',['Night']],['back to real time',['RealTime']],['banana',null],['unlock the car',[]],['open the windows',doors.slice(0,4).map(k=>'Window'+k)]])
 assert.deepEqual(understand(text,s),want,text)
for(const [text,want] of [['open the glovebox',['Glove']],['close the glove compartment',[]],['close the sunroof blind',['Blind']],['move my seat back',['DriverReach-','DriverReach-']],
 ['move the passenger seat forward a little bit',['PassengerReach+']],['raise my seat',['DriverHeight+','DriverHeight+']],['recline the passenger seat',['PassengerBack+','PassengerBack+']],['more lumbar support',['DriverLumbar+','DriverLumbar+']],
 ['fold the rear seats',['Fold']],['reset my seat',['SeatReset']],['open my window',['WindowFrontLeft']],['open the rear windows',['WindowRearLeft','WindowRearRight']],['open the passenger door',['FrontRight']],
 ['fasten my seat belt',[]],['heat the passenger seat',['RightHeat']],['defrost the windshield',['Max']],['turn on the fog light',['Fog']],['turn on the hazard lights',['Hazard']]]){
 assert.deepEqual(understand(text,s),want,text)
 for(const word of text.split(' '))assert.ok(vocabulary.includes(word),'the recogniser must know '+word)
}
for(const text of phrases.slice(2))if(text!=='a little bit'){
 assert.ok(understand(text,s)||answer(text,s),text)
 for(const word of text.split(' '))assert.ok(vocabulary.includes(word),word)
}
for(const [text,want] of [['turn on the reading lights',['Reading']],['turn off the interior light',[]],['turn on the left reading light',['ReadingLeft']],['turn on the passenger reading light',['ReadingRight']],['make it colder',['Cool','Cool']],['make it warmer',['Warm','Warm']],['i am tired',['Cool','Cool','FanUp']],['turn off the air conditioning',Array(s.fan).fill('FanDown')],['show me the map',['OpenMap']],['show me the sport displays',['OpenTelemetry']]])assert.deepEqual(understand(text,s),want,text)
assert.match(answer('is my tire pressure still ok',s),/2\.3 bar/);assert.match(answer('what is my remaining range',s),/percent/)
assert.match(answer('how much battery is left',s),/percent/);assert.equal(answer('open the trunk',s),null)
// Seats stop at their limits, return exactly to zero and move at motor speed.
for(let i=0;i<9;i++)ok('DriverReach+');assert.equal(s.seats.Driver.Reach,1);assert.equal(s.seats.Passenger.Reach,0);assert.equal(s.pose.Driver.Reach,0)
run(120);assert.ok(s.pose.Driver.Reach>.3&&s.pose.Driver.Reach<.5);for(let i=0;i<5;i++)ok('DriverReach-');assert.equal(s.seats.Driver.Reach,0)
ok('ReadingLeft');assert.deepEqual(s.reading,[true,false]);ok('Reading');assert.deepEqual(s.reading,[false,false]);ok('Reading');assert.deepEqual(s.reading,[true,true]);ok('ReadingRight');assert.deepEqual(s.reading,[true,false]);ok('ReadingLeft')
ok('DriverLumbar-');assert.equal(s.seats.Driver.Lumbar,0);ok('Glove');run(120);assert.equal(s.gloveOpen,1);ok('SeatReset');ok('Glove')
console.log('Launch setups, redline sound, 305 km/h, charging, locking, parking, lane, evasion and voice passed')
straight();Object.assign(s,{gear:'M'});command(s,'M2',false,true);run(120,pedals);run(1450,{gas:1})
assert.ok(save(s));straight();restore(s);assert.ok(s.personal.quarter>11)
for(const assisted of [false,true]){
 straight();Object.assign(s,{v:15,drive:2,dsc:2})
 run(100,{gas:1,steer:.8})
 assert.ok(s.drifting&&s.driftDistance>2&&s.score>0&&s.slip>0)
 if(assisted)ok('Cruise')
 s.lateral=0;s.yawRate=0;run(1)
 assert.equal(s.driftBest>0,!assisted)
}
for(const input of [{gas:.1},{brake:.1},{steer:.05}]){
 straight();ok('Pilot');run(120);assert.ok(s.pilot)
 run(1,input);assert.ok(!s.pilot&&!s.cruise&&!s.guidance)
}
straight();ok('Pilot');blocked('Track');command(s,'Track',false,true)
assert.equal(s.mode,2);assert.ok(!s.pilot);blocked('Cruise');blocked('Guidance');blocked('Pilot')
ok('Mode');assert.equal(s.mode,0)
ok('Mode');blocked('Pilot');ok('Cruise')
straight();s.v=20;s.x=-2.65
s.traffic=[{m:25,v:0,lane:-2.65}];run(1)
assert.ok(s.warning&&s.emergency&&s.brake)
run(500);assert.equal(s.v,0);assert.ok(s.z<20)
s.v=4;s.traffic[0].m=s.roadM+4.4;run(1);assert.ok(s.collision&&s.impact&&s.traffic[0].free)
straight();s.v=20;s.x=-2.65
s.traffic=[{m:55,v:0,lane:-2.65},{m:25,v:0,lane:2.65}]
ok('Pilot');run(1800)
assert.ok(s.planned<0&&s.v===0&&s.z<51&&!s.impact)
let previousGap=0
for(let gap=0;gap<3;gap++){
 straight();s.gap=gap;s.x=-2.65;s.traffic=[{m:62,lane:-2.65,v:12}]
 ok('Cruise');run(2100)
 const distance=s.traffic[0].m-s.roadM
 assert.ok(Math.abs(s.v-12)<.3&&distance>previousGap+4)
 previousGap=distance
}
straight();s.ready=false;ok('Cold');assert.equal(s.warm,0)
s.ready=true;ok('Pilot')
for(let i=0;i<80000&&s.warm<10000;i++)step(s,{})
assert.equal(s.warm,10000)
s.v=s.lateral=0;ok('P');ok('Start');assert.equal(s.warm,0)
for(const [rain,target,n] of [[false,105,0],[false,105,6],[true,160,6],[true,30,6]]){
 straight();s.x=-14;s.yaw=.24;s.rain=rain;s.target=target
 assert.equal(s.traffic.length,0)
 for(let i=0;i<n;i++)ok('Traffic')
 ok('Pilot')
 for(let i=0;i<72000&&s.trip<4000;i++){
  step(s,{})
  assert.ok(!s.impact&&s.pilot)
  if(s.trip>200)assert.ok(Math.abs(s.cross)<6)
  // Traffic keeps to the road around the car however far it goes.
  assert.ok(s.traffic.every(c=>Math.abs(c.m-s.roadM)<1600))
 }
 assert.ok(s.trip>=4000&&!s.driftBest)
 if(n){ok('Traffic');assert.equal(s.traffic.length,0)}
 console.log('Driving Assistant 4 km (s)',s.tripTime.toFixed(2),{rain,target,n})
}
