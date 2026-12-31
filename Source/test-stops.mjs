import {audible,line,waterAt,waters} from './waters.mjs'
// The stops beside the road, their walls, and walking inside buildings: node Source/test-stops.mjs
import {overlap,within} from './plots.mjs'
import {around,beside,gait,keepOut,moves,names,places,spline,stroll,touched} from './eyes.mjs'
import assert from 'node:assert/strict'
import {command,initial,step} from './physics.mjs'
import {at,begin,distance,first,laybys,local,world} from './course.mjs'
import {footing,inPit,railed,terrainY} from './ground.mjs'
import {driveway,order,porch,rooms,solids,stops,town,tunnel} from './stops.mjs'
import {cell,floorplan,stand,walk} from './inside.mjs'

// Every stop comes up, in every world, with level ground under it and nothing on the road.
let shut=0,all=0
for(const seed of [1,2,3,7]){
 begin(seed);at(26000);const seen=new Set(laybys.map(l=>l.stop));assert.deepEqual([...seen].sort(),[...order].sort())
 for(const l of laybys.slice(0,-1)){
  const {at:[x,,z],turn,boxes,deep}=stops[l.stop];all++
  const p=at(l.i);if(p.hill===1)assert.ok(deep<50,'no deep stop on a hilltop')
  let clear=true
  for(const q of solids(boxes,x,z,turn)){
   assert.ok(q.x<-9&&q.x>-deep,l.stop)
   for(const [u,v] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
    const c=Math.cos(q.yaw),n=Math.sin(q.yaw),X=q.x+u*q.w*c+v*q.l*n,Z=q.z-u*q.w*n+v*q.l*c,r=world(l,X,Z)
    assert.ok(X<-8.5&&X>-deep&&Z>-56&&Z<66&&inPit(r.x,r.z),l.stop+' '+X+' '+Z)
    if(distance(r.x,r.z)<10)clear=false
    else if(l.y!==undefined)assert.ok(Math.abs(terrainY(r.x,r.z)-l.y)<.2,l.stop+' ground '+(terrainY(r.x,r.z)-l.y))
   }
  }
  if(!clear)shut++
 }
}
// Now and then the road comes back over the place of a deep stop. Then only its parking lane is drawn.
console.log('Stops',all,'without their building',shut);assert.ok(shut<all*.05,'stops without a building '+shut+' of '+all)
// One can drive in and out again, through the car wash too, and the walls are solid.
begin(1);at(16000)
for(const name of order){
 const l=laybys.find(l=>l.stop===name),{at:[x,,z],turn,boxes}=stops[name],c=world(l,x,z),walls=solids(boxes,c.x,c.z,l.yaw+turn)
 if(name==='carwash'){const t=world(l,tunnel.x,tunnel.z);walls.push(...solids([[-tunnel.w-.12,0,.1,tunnel.l],[tunnel.w+.12,0,.1,tunnel.l]],t.x,t.z,l.yaw))}
 for(const lane of name==='carwash'?[tunnel.x]:name==='redstation'?[-10.5,-20]:[-9.6]){
  const p=world(l,lane,-45),s=initial();Object.assign(s,{seated:true,belt:true,ready:true,gear:'N',park:false,x:p.x,z:p.z,yaw:l.yaw,index:l.i-20,v:5,solids:walls,traffic:[]})
  let stopped='';for(let i=0;i<3000&&local(l,s.x,s.z).z<3;i++){s.v=5;step(s,{});if(s.stop)stopped=s.stop;assert.ok(!s.impact,name+' lane '+lane+' at '+JSON.stringify(local(l,s.x,s.z)))}
  assert.ok(Math.abs(local(l,s.x,s.z).x-lane)<.3);assert.equal(stopped,name)
 }
 // Straight at the first wall
 const w=walls[0],q=local(l,w.x,w.z),front=solids(boxes.slice(0,1),x,z,turn)[0],s=initial(),out=Math.abs(Math.sin(turn))>.5?front.l:front.w,p=world(l,Math.min(-8,q.x+out+4),q.z)
 Object.assign(s,{seated:true,belt:true,ready:true,gear:'N',park:false,x:p.x,z:p.z,yaw:l.yaw-Math.PI/2,index:l.i+Math.round(q.z/2.2),v:8,solids:walls,traffic:[]})
 let hit=0;for(let i=0;i<360;i++){step(s,{});hit=Math.max(hit,s.impact)}
 assert.ok(hit>0,name+' is solid')
}
for(const [k,{plot,boxes}] of Object.entries(town))for(const [x,z,w,l] of boxes)assert.ok(Math.abs(x)+w<=plot[0]/2+.2&&Math.abs(z)+l<=plot[1]/2+.7,k+' fits its plot')
// A room of 4 × 4 m with a step of 30 cm and a wall behind it
const quad=(a,b,c,d)=>({pos:new Float32Array([...a,...b,...c,...d]),index:[0,1,2,0,2,3]}),room=floorplan([quad([0,0,0],[4,0,0],[4,0,2],[0,0,2]),quad([0,.3,2],[4,.3,2],[4,.3,4],[0,.3,4]),quad([0,0,3.5],[4,0,3.5],[4,2.5,3.5],[0,2.5,3.5])])
const me={x:2,z:.5,y:0};for(let i=0;i<100;i++)walk(room,me,0,.05)
assert.ok(Math.abs(me.y-.3)<.06&&me.z>2.9&&me.z<3.5-cell/2,'up the step and to the wall '+JSON.stringify(me))
for(let i=0;i<200;i++)walk(room,me,.05,.02);assert.ok(me.x>3.5&&me.x<4.21,'along the wall, not out of the room '+me.x)
assert.equal(stand(room,9,9,0),undefined)
for(const [k,r] of Object.entries(rooms))assert.ok((k in stops||k in town)&&r.title&&r.at.length===2,k)
console.log('Stops, their walls and walking inside passed')

// Plots: buildings that touch count as apart, crossing ones do not, also when turned.
{
 const a={x:0,z:0,w:5,l:3,yaw:0}
 assert(overlap(a,{x:6,z:0,w:2,l:2,yaw:0})&&!overlap(a,{x:7.1,z:0,w:2,l:2,yaw:0})&&!overlap(a,{x:0,z:9,w:5,l:3,yaw:0}),'straight plots')
 assert(overlap(a,{x:7,z:0,w:2,l:2,yaw:Math.PI/4})&&!overlap(a,{x:7.2,z:4.7,w:2,l:2,yaw:Math.PI/4}),'turned plots')
 // On foot: walls, trees and cars stop somebody or are walked round, and nobody ends up inside one.
 const wall={x:0,z:6,w:4,l:1,yaw:.3},tree={x:-1,z:2,r:.3,w:0,l:0,yaw:0},own={x:0,z:-4,w:.99,l:2.52,yaw:.7},all=[wall,tree,own],flat=()=>0
 for(let k=0;k<40;k++){const at={x:0,y:0,z:0},a=k*.157;for(let i=0;i<300;i++){stroll(at,Math.sin(a)*.05,Math.cos(a)*.05,all,flat);assert(!within(wall,at.x,at.z,.2)&&!within(own,at.x,at.z,.2)&&Math.hypot(at.x+1,at.z-2)>.55,'walked into something '+k)}assert(Math.hypot(at.x,at.z)>3,'stuck '+k)}
 const steep={x:0,y:0,z:0};for(let i=0;i<100;i++)stroll(steep,0,.05,[],(x,z)=>z>1?undefined:0);assert(steep.z<=1,'stays out of deep water')
 const inCar={x:.1,z:-4};assert(keepOut(inCar,all)&&!within(own,inCar.x,inCar.z,.2),'a car that comes closer pushes aside')
 // The way round the car never leads through it, and every place in the car has a way back to the driver's seat.
 for(const [a] of Object.values(beside))for(const [b] of Object.values(beside))for(let t=0;t<=1.001;t+=.05){const p=around({x:a[0],z:a[1]},{x:b[0],z:b[1]},Math.min(1,t));assert(!within({x:0,z:0,w:.99,l:2.52,yaw:0},p.x,p.z,.2),'through the car')}
 for(const k in places)assert(k in names,k);assert(touched({x:.4,y:.9,z:-.3})==='Driver'&&touched({x:0,y:1,z:.58})==='Display'&&touched({x:0,y:.6,z:-1})==='Rear'&&touched({x:-.4,y:.9,z:-.3})==='Passenger')
 console.log('plots and walking outside ok')
}
{
 // Water beside the road: it never floods the road, the bridge carries the car between solid rails, and deep water stops the engine.
 const kinds=new Set()
 for(let seed=1;seed<=12;seed++){
  begin(seed);at(5000)
  for(const q of waters)kinds.add(q.kind)
  for(let i=first;i<4800;i+=4){const p=at(i);if(!p.bridge)for(const w of [-8,0,8]){const x=p.x+w*p.nx,z=p.z+w*p.nz;assert.equal(waterAt(x,z),undefined,`flood ${seed} ${i}`);assert.ok(terrainY(x,z)>p.y-1.2,`hole ${seed} ${i}`)}}
 }
 assert.deepEqual([...kinds].sort(),['fall','lake','river'])
 begin(1);at(1500);const r=waters.find(q=>q.kind==='river'),p=at(r.i),s=initial();s.solids=[]
 assert.ok(railed(p,1)&&railed(p,-1));assert.ok(waterAt(r.x,r.z)<p.y-4&&terrainY(r.x,r.z)<r.level-1)
 Object.assign(s,{index:r.i-10,x:at(r.i-10).x,z:at(r.i-10).z,yaw:Math.atan2(-p.nz,p.nx),v:12,gear:'N',park:false,ready:true,laneAssist:false,fragile:false})
 for(let i=0;i<500;i++){step(s,{});assert.ok(Math.abs(s.y-at(s.index).y)<.3&&!s.water)}
 // Beside the bridge the river is too deep to stand in, and the car drowns there.
 const x=r.x+40*p.nx,z=line(r,x);assert.equal(footing(x,z),undefined);assert.ok(footing(r.x,r.z)>r.level)
 Object.assign(s,{x,z,v:4,ready:true,gear:'D'});step(s,{});assert.ok(s.water>.45&&!s.ready&&/engine/.test(s.damage.news.at(-1)));for(let i=0;i<1200;i++)step(s,{gas:1});assert.ok(Math.abs(s.v)<.5&&s.gear==='P')
 assert.equal(command(s,'Road'),undefined);step(s,{});assert.ok(!s.water&&!s.offRoute);s.seated=s.belt=true;assert.equal(command(s,'Start',true),undefined)
 // The ear hears the river from the bridge.
 assert.ok(audible(r.x,r.z).river)
}
console.log('water ok')
// Home stands only at the start of its own road, the fuel station comes next, and the same seed without it is the road as before.
{
 begin(5);at(9000);const before=laybys.map(l=>[l.i,l.stop]);assert.ok(before.every(l=>l[1]!=='home'))
 begin(5,true);at(9000);assert.deepEqual(laybys.map(l=>l.i),before.map(l=>l[0]));assert.deepEqual(laybys.slice(0,2).map(l=>l.stop),['home',order[0]]);assert.ok(laybys.slice(1).every(l=>l.stop!=='home'))
 // From the driveway to the road and, coming home, from the lane back in front of the garage, without touching anything
 const l=laybys[0],{at:[x,,z],turn,boxes}=stops.home,c=world(l,x,z),walls=solids(boxes,c.x,c.z,l.yaw+turn),drive=(from,to,yaw)=>{const p=world(l,from,driveway.z),s=initial();Object.assign(s,{seated:true,belt:true,ready:true,gear:'N',park:false,x:p.x,z:p.z,yaw,index:10,solids:walls});for(let i=0;i<2400&&Math.abs(local(l,s.x,s.z).x-to)>.2;i++){s.v=3;step(s,{});assert.ok(!s.impact,'hits at '+local(l,s.x,s.z).x)}assert.ok(Math.abs(local(l,s.x,s.z).x-to)<=.2);return s}
 assert.equal(drive(driveway.x,-4,Math.PI/2).stop,'');assert.equal(drive(-4,driveway.x,-Math.PI/2).stop,'home')
 const door=world(l,porch.x,porch.z);assert.ok(footing(door.x,door.z)!==undefined);assert.ok(!walls.some(q=>within(q,door.x,door.z,.32)),'the front door is free')
 begin()
}
console.log('home ok')
// Getting in and out: the head goes under the roof, never jumps, and starts and ends where the eyes were.
for(const [name,{keys}] of Object.entries(moves)){
 const out=[1.85,1.68,.5],seat=places.Driver[0],[a,b]=name==='in'?[out,seat]:[seat,out],way=[[0,a],...keys.map(([t,p])=>[t,p]),[1,b]];let last=a
 assert.deepEqual(spline(way,0),a);assert.ok(spline(way,1).every((v,i)=>Math.abs(v-b[i])<1e-9))
 for(let t=0;t<=1;t+=.01){const p=spline(way,t);if(p[0]<1.08&&p[0]>.5)assert.ok(p[1]<1.29,name+' head at the roof '+p);if(p[0]>.62)assert.ok(p[2]>-.12,name+' through the pillar '+p);assert.ok(Math.hypot(...p.map((v,i)=>v-last[i]))<.06,name+' jumps at '+t);last=p}
}
// Two steps for 1.44 m, a head that moves less than 2.5 cm, and stillness while standing
{const w=gait();let n=0,top=0;for(let i=0;i<48;i++){const q=w(.03,1/60);n+=q.foot;top=Math.max(top,Math.abs(q.y))}assert.equal(n,2);assert.ok(top>.008&&top<.025);let q;for(let i=0;i<120;i++)q=w(0,1/60);assert.ok(Math.abs(q.y)<1e-4&&!q.foot);assert.equal(w(0,0).y,0);assert.ok(Number.isFinite(w(.03,1/60).y))}
console.log('movements ok')
// Snow on the windows: heating needs about a minute, half a minute with defrost, and a switched-off car cools down.
{const {thaw}=await import('./weather.mjs'),after=(s,time,w=0)=>{for(let i=0;i<time*10;i++)w=thaw(w,s,.1);return w}
assert.ok(after({ready:true},20)<.35&&after({ready:true},75)===1&&after({ready:true,defrost:true},30)===1&&after({ready:false},130,1)===0,'windows')}
