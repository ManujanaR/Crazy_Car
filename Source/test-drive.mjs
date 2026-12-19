import assert from 'node:assert/strict'
import {restore,save} from './storage.mjs'
import {setup,settings,field,presets} from './powertrain.mjs'
import {levels} from './sound.js'
import {initial,command,step,course,tick,doors,shut,lit} from './physics.mjs'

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
ok('rain');assert.ok(lit(s))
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
s.x=8;s.yaw=Math.PI/2;s.v=18;run(24)
assert.ok(s.impact>0&&s.v<1&&s.x<11)
straight()
s.x=-14;s.yaw=initial().yaw
while(s.z<60&&s.time<15){step(s,{gas:true});assert.equal(s.impact,0)}
assert.ok(Math.abs(s.x)<2&&s.z>=60)
straight()
for(let i=0;i<24000&&!s.last;i++){
 const p=course[(s.index+5)%course.length],angle=Math.atan2(p.x-s.x,p.z-s.z)-s.yaw
 step(s,{steer:Math.min(1,Math.max(-1,Math.sin(angle)*3.6)),gas:s.v<14})
 assert.equal(s.impact,0)
}
assert.ok(s.last>140&&s.best===s.last)
console.log('Startup, interlocks, reverse, windows, profiles, battery, collision, pit exit and lap passed',s.last.toFixed(2))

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
assert.ok(Math.abs(s.charge-62)<.1&&s.fuel<78)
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
for(const fail of [{warm:9999},{drive:2,dsc:2},{drive:0,dsc:0},{program:4},{ratio:2},{heat:110},{charge:1},{cooldown:4}]){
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
s.traffic[0].m=s.roadM+3;run(1);assert.ok(s.collision&&s.impact)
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
straight();s.lap=90;s.gate=4;s.x=-2.65;s.z=59;s.index=20;s.v=15
s.traffic=[{m:77,lane:-2.65,v:15}];run(20)
assert.ok(s.last&&s.lastInvalid&&!s.best)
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
 let left=false,back=false
 for(let i=0;i<45000&&!s.last;i++){
  step(s,{})
  if(s.signal===1)left=true
  if(left&&s.signal===2)back=true
  assert.ok(!s.impact&&s.pilot)
  if(s.lap)assert.ok(Math.abs(s.cross)<6)
 }
 assert.ok(s.last&&s.lastInvalid&&!s.best&&!s.driftBest&&s.previous.length===4)
 assert.ok(Math.abs(s.previous.reduce((a,b)=>a+b)-s.last)<tick)
 if(n&&target>30)assert.ok(back)
 if(n){ok('Traffic');assert.equal(s.traffic.length,0)}
 console.log('Autopilot lap (s)',s.last.toFixed(2),{rain,target,n})
}
