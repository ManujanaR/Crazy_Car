import assert from 'node:assert/strict'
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
ok('Hybrid');ok('Mode');ok('Save1');ok('M2');ok('M1')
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
assert.ok(Math.abs(t100-3.5)<.15&&Math.abs(t200-10.9)<.25)
console.log('Standing start (s)',t100.toFixed(2),t200.toFixed(2))
straight()
s.hybrid=1;run(300,{gas:true});assert.ok(!s.ice&&s.charge<86)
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
