import assert from 'node:assert/strict'
import {initial,command,step,length} from './physics.mjs'
import {city,course,signals,phase,closest} from './course.mjs'
import {roadUsers} from './road-users.js'
import {colombo} from './colombo.js'
import * as T from 'three'
import {createCanvas} from '@napi-rs/canvas'

assert.ok(city,'Run with --colombo')
assert.ok(length>7000&&length<8000)
const car=()=>Object.assign(initial(),{seated:true,belt:true,ready:true,gear:'D',park:false})
const s=car()
for(const n of [45,60,0,12,30]){
 command(s,'Traffic');assert.equal(s.traffic.length,n)
}
// Exercise all 60 vehicles in the near-detail batches together.
const actors=new T.Group(),draw=roadUsers(actors),dense=car()
command(dense,'Traffic');command(dense,'Traffic')
assert.equal(dense.traffic.length,60)
step(dense,{})
for(const v of dense.traffic){v.x=dense.x;v.z=dense.z}
draw(dense,false)
for(const mesh of actors.children){
 assert.ok(mesh.count<=mesh.instanceMatrix.count)
 assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite))
}
command(s,'Pilot');step(s,{steer:.5});assert.ok(!s.pilot)
Object.assign(s,{x:-218,z:1760,index:closest(-218,1760)})
step(s,{})
assert.ok(s.offRoute&&command(s,'Pilot'))
for(const rain of [false,true]){
 const s=car()
 s.rain=rain
 if(rain)s.traffic=[]
 assert.equal(command(s,'Pilot'),undefined)
 let prev=0,stops=0,crossings=0
 for(let i=0;i<120000;i++){
  step(s,{})
  assert.ok(!s.impact&&s.pilot)
  if(s.roadM<prev-100)break
  for(const light of signals){
   if(s.v<.05&&light.m>s.roadM&&light.m-s.roadM<10)stops++
   if(prev<light.m&&light.m<=s.roadM){
    crossings++
    assert.ok(phase(light,s.time)<22,'Red signal at '+light.m)
   }
  }
  prev=s.roadM
 }
 assert.ok(stops&&crossings===signals.length&&s.roadM<5&&!s.best)
 console.log('Waterfront loop passed',{rain,crossings,seconds:Math.round(s.time)})
}
// Check the centre and edges of both lanes at driver height, including the station footbridge.
const scene=new T.Group()
const update=colombo(scene,{paving:new T.Texture(),box(){},instance(){},lamp(){},ribbon(){},random:()=>.5,canvasMap(w,h,f){
 f(createCanvas(w,h).getContext('2d'));return new T.Texture()
}})
for(const eco of [true,false]){
 update({x:50,z:785,time:3,dusk:true,night:false,rain:false},eco)
 assert.ok(scene.children.some(o=>o.isInstancedMesh&&o.castShadow&&o.count>0))
}
const meshes=scene.children.filter(o=>o.material?.vertexColors),ray=new T.Raycaster()
ray.far=2.5
for(const p of course)for(const j of [0,3.2,-3.2]){
 ray.set(new T.Vector3(p.x+j*p.nx,1.4,p.z+j*p.nz),new T.Vector3(-p.nz,0,p.nx))
 assert.equal(ray.intersectObjects(meshes).length,0)
}
console.log('Route clear of building walls')
