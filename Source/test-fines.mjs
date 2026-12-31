// What the rules notice, once each, and what they leave alone
import assert from 'node:assert/strict'
import {at,begin,crossings,SIDE,spacing} from './course.mjs'
import {camera,law,price} from './fines.mjs'
import {signals} from './junction.mjs'
import {initial} from './physics.mjs'
import {limit,solid} from './rules.mjs'
assert.deepEqual([5,10,22,70,90].map(price),[30,30,115,700,800])
begin(4);at(6000);signals.on=true
const s=initial();let i=60
// Puts the driver on the road at point `n`, `cross` metres left of its middle, and lets the rules look for `secs`.
const drive=(n,secs,kmh,more={},cross=-2.65,dir=1)=>{
 Object.assign(s,{seated:true,belt:true,night:false,signal:0,lights:1,traffic:[],v:kmh/3.6,lateral:0,offRoute:false,parked:false,task:null,...more});const before=s.law.list.length&&s.law.total
 let m=n*spacing;const list=[];for(let k=0;k<secs*60;k++){m+=s.v*dir/60;const j=Math.round(m/spacing),p=at(j);Object.assign(s,{index:j,roadM:m,x:p.x+cross*p.nx,z:p.z+cross*p.nz,cross,yaw:Math.atan2(-p.nz,p.nx)+(dir<0?Math.PI:0),limit:limit(j),time:s.time+1/60});law(s,1/60);list.push(...s.law.news.splice(0))}
 return list
}
const clear=q=>![...Array(140)].some((_,j)=>solid(q+j)||camera(q+j)||limit(q+j)!==limit(q)||crossings.some(c=>Math.abs(c.i-q-j)<60));while(!clear(i))i++
const L=limit(i)
assert.deepEqual(drive(i,8,L-2),[]);assert.deepEqual(drive(i,8,L+4),[],'a little too fast is free')
assert.deepEqual(drive(i,8,L+22),[`Too fast · ${L+22} in ${L} · 115 €`]);drive(i,1,20)
assert.match(drive(i,9,40,{belt:false})[0],/belt/);assert.match(drive(i,9,40,{night:true,lights:0})[0],/lights/);assert.deepEqual(drive(i,9,40,{night:true}),[])
assert.match(drive(i,9,40,{},2.65)[0],/Wrong side/);assert.deepEqual(drive(i,9,40,{},2.65,-1),[],'the way back is on the other side')
const slow=n=>({traffic:[{m:n*spacing+25,v:11,lane:-2.65}]});assert.deepEqual(drive(i,4,41,slow(i),2.65),[],'passing on a dashed line')
let b=i;while(![...Array(24)].every((_,j)=>solid(b+j)&&!crossings.some(c=>Math.abs(c.i-b-j)<60)))b++
drive(i,1,20);assert.match(drive(b,4,40,slow(b),2.65)[0],/solid/)
// Speed cameras flash, and stand far apart
let t=300;while(!camera(t)||limit(t)>100)t++
drive(i,1,20);s.law.flash=-9;assert.equal(drive(t-12,3,limit(t)+12).length,1);assert.ok(s.law.flash>0)
drive(i,1,20);s.law.flash=-9;assert.deepEqual(drive(t-12,3,limit(t)-1),[]);assert.equal(s.law.flash,-9)
// Crossings: red, stop sign, signal
const c=crossings[0];s.limit=200
const cross=(from,to,v,more={},signs=false)=>{c.lights=!signs;Object.assign(s,{traffic:[],signal:0,belt:true,night:false,index:c.i,cross:-2.65,limit:300,v,...more});s.law.seen=null
 const out=[];for(let d=-60;d<60;d+=v/60){const yaw=d<0?from:to,r=Math.abs(d);Object.assign(s,{x:c.x+Math.sin(yaw)*r,z:c.z+Math.cos(yaw)*r,yaw:d<0?from+Math.PI:to,time:s.time+(more.still?0:1/60)});if(more.wait&&Math.abs(d+30)<.2)s.v=0;else s.v=v;law(s,1/60);out.push(...s.law.news.splice(0))}return out}
const when=want=>{for(let n=0;n<42;n++){s.time=n;c.lights=true;const r=cross(Math.PI,0,12,{still:true});if((r[0]||'').startsWith('Red')===want)return n}assert.fail()}
assert.ok(when(true)>=0&&when(false)>=0)
assert.match(cross(SIDE,Math.PI,8,{signal:2},true)[0],/Stop sign/);assert.deepEqual(cross(SIDE,Math.PI,8,{signal:2,wait:true},true),[])
assert.match(cross(Math.PI,SIDE,8,{},true)[0],/signal/);assert.deepEqual(cross(Math.PI,SIDE,8,{signal:1},true),[]);assert.deepEqual(cross(Math.PI,-SIDE,8,{signal:2},true),[]);assert.deepEqual(cross(Math.PI,0,8,{},true),[])
s.law.on=false;assert.deepEqual(drive(i,8,L+50),[]);console.log('Fines: speed, cameras, side, line, belt, lights, red, stop and signal')
