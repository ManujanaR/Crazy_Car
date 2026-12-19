import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()))
const drive=process.argv.includes('--drive')
const file=fs.readFileSync(drive?'G90-drive.glb':'G90-review.glb')
const gltf=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
const car=gltf.scene
car.updateMatrixWorld()
assert.equal(gltf.animations.length,6)
if(drive&&process.argv.includes('--recordings')){
 const html=fs.readFileSync('Drive.html','utf8')
 const bank=JSON.parse(html.split('id="recordings">')[1].split('</script>')[0])
 for(const [name,frames] of [['startup',40800],['horn',6112]]){
  if(name==='horn'&&!bank.horn&&!fs.existsSync('Ambience/M5-horn.mp3'))continue
  const data=Buffer.from(bank[name],'base64')
  assert.equal(data.length,frames*4,name)
  const pcm=new Int16Array(data.buffer,data.byteOffset,data.length/2)
  assert.ok(pcm.some(x=>Math.abs(x)>1000),name)
  for(let ch=0;ch<2;ch++){
   const end=pcm[pcm.length-2+ch]
   if(name==='startup')assert.ok(Math.abs(end)<100)
   else assert.ok(Math.abs(end-pcm[2*2399+ch])<100,'Horn sustain seam')
  }
 }
}
if(drive){
 for(const name of ['Steering','Brake','Throttle','WheelFL','WheelFR','WheelRL','WheelRR','BrakeFL','BrakeFR'])assert.ok(car.getObjectByName(name),name)
 for(const door of ['FrontLeft','FrontRight','RearLeft','RearRight'])assert.equal(car.getObjectByName('Window'+door).parent.name,door)
}
let tex=new Set()
car.traverse(o=>{if(o.isMesh)for(const k of ['map','normalMap','roughnessMap'])if(o.material[k])tex.add(o.material[k].image)})
console.log('Textures',tex.size,'expected',gltf.parser.json.images.length)
assert.equal(tex.size,gltf.parser.json.images.length)
console.log(car.children.map(o=>o.name),new T.Box3().setFromObject(car,true).getSize(new T.Vector3()))
const v=(...x)=>new T.Vector3(...x)
function pick(p,d){
 const r=new T.Raycaster(v(...p),v(...d).normalize())
 let o=r.intersectObject(car).find(h=>!h.object.material.transparent)?.object
 while(o&&o.parent!==car)o=o.parent
 return o?.name
}
const rays=[[[0,3,1.7],[0,-1,0]],[[0,1,-4],[0,0,1]],[[3,.74,.14],[-1,0,0]],[[-3,.74,.14],[1,0,0]],[[3,.74,-.78],[-1,0,0]],[[-3,.74,-.78],[1,0,0]]]
assert.deepEqual(rays.map(pair=>pick(...pair)),['Hood','Trunk','FrontLeft','FrontRight','RearLeft','RearRight'])
for(const a of gltf.animations){
 const o=car.getObjectByName(a.name),s=a.tracks[0].createInterpolant()
 for(let t of [0,.5,1]){
 o.quaternion.fromArray(s.evaluate(t))
 assert.ok(Math.abs(o.quaternion.length()-1)<.0001)
 }
}
car.updateMatrixWorld()
console.log('Open',rays.map(pair=>pick(...pair)))
console.log('Inside',pick([.389,1.246,-.204],[-.2,-.3,.86]))

assert.equal(pick([0,2.12,2],[0,-1,0]),'Engine')
assert.equal(pick([2.4,.52,.14],[-1,0,0]),'Driver')
assert.equal(pick([-2.4,.52,.14],[1,0,0]),'Passenger')
if(drive){
 for(const a of gltf.animations)car.getObjectByName(a.name).quaternion.identity()
 car.updateMatrixWorld()
 const {initial,command}=await import('./physics.mjs')
 const {cockpit}=await import('./cockpit.js')
 const {finishes,paint}=await import('./finishes.js')
 globalThis.document={createElement:()=>createCanvas(1,1),getElementById:()=>({})}
 const surfaces={}
 car.traverse(o=>{if(o.isMesh)surfaces[o.material.name]=o})
 finishes(car)
 const body=surfaces['Deep metallic blue']
 const finish=body.material
 assert.equal(finish.color.getHex(),0x123e9b)
 paint(finish,'gray');assert.equal(finish.color.getHex(),0x676564)
 paint(finish,'blue');assert.equal(finish.color.getHex(),0x123e9b)
 paint(finish,'gray')
 const shade=surfaces.Leather.geometry.attributes.color
 assert.ok(shade.normalized&&shade.count===surfaces.Leather.geometry.attributes.position.count)
 assert.ok(shade.array.some(n=>n<235))
 for(const id of ['FL','FR','RL','RR']){
  const tire=car.getObjectByName('Wheel'+id).children.find(m=>m.material.name==='Tire')
  const width=tire.geometry.boundingBox.getSize(v(0,0,0)).x
  assert.ok(Math.abs(width-(id[0]==='F'?.285:.295))<.0001)
  assert.equal(tire.material.bumpMap.channel,1)
  assert.equal(tire.geometry.attributes.uv1.count,tire.geometry.attributes.position.count)
 }
 const {environment}=await import('./lighting.js')
 for(const mode of ['day','night','rain','studio']){
  const hdr=environment(mode)
  assert.equal(hdr.mapping,T.EquirectangularReflectionMapping)
  assert.ok(hdr.image.data.every(n=>n<0x7c00))
  hdr.dispose()
 }
 const s=initial(),dash=cockpit(car,s,k=>command(s,k,true))
 for(const [side,parent] of [['Left','FrontLeft'],['Right','FrontRight'],['Center','Body']]){
  const o=surfaces['Mirror'+side]
  assert.equal(o.parent.name,parent)
  assert.ok(o.geometry.index.count>12)
  for(const n of o.geometry.attributes.uv.array)assert.ok(n>=0&&n<=1)
 }
 for(const k of ['M1','M2'])assert.ok(dash.targets.includes(surfaces[k]))
 s.seated=true
 dash.displays()
 const media=dash.targets.find(o=>o.userData.action==='Touch').material.map.image
 const cluster=car.children.find(o=>o.material?.map?.image.width===2048&&o.userData.action!=='Touch').material.map.image
 const litPixels=canvas=>{
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+2]>90)return true
  return false
 }
 assert.equal(media.width,2048)
 assert.ok(!litPixels(cluster)&&!litPixels(media))
 s.boot=1.08;dash.displays()
 assert.ok(litPixels(cluster)&&!litPixels(media))
 s.boot=.12;dash.displays()
 assert.ok(litPixels(cluster)&&litPixels(media))
 s.boot=0;dash.displays()
 dash.menu('Touch',{x:.74,y:.68})
 dash.menu('Touch',{x:.74,y:.68})
 dash.menu('Touch',{x:.37,y:.73})
 assert.equal(s.response,1)
 for(const k of ['Cruise','Pilot','Gap','Faster','Slower','Mode','Setup','Down','Up']){
  assert.ok(dash.targets.some(o=>o.userData.action===k),k)
 }
 for(let i=0;i<10;i++){
  dash.menu('Touch',{x:(i%4+.5)/4,y:.74-Math.floor(i/4)*.22})
  dash.displays()
 }
 assert.equal(s.dsc,1);assert.equal(s.steering,1);assert.equal(s.suspension,1)
 s.ready=true
 for(let i=0;i<4;i++){
  dash.menu('Home')
  dash.menu('Touch',{x:.04,y:.74})
  dash.menu('Touch',{x:.88,y:.35})
  dash.menu('Touch',{x:(i+.5)/4,y:.55})
  s.time+=.4;dash.displays();assert.ok(litPixels(media))
 }
 command(s,'Track',false,true);dash.displays()
 assert.ok(!litPixels(media)&&litPixels(cluster))
 command(s,'Mode');dash.displays();assert.ok(litPixels(media))
 dash.displays(true);assert.equal(media.width,1024);assert.equal(cluster.height,342)
 dash.displays();assert.equal(media.width,2048);assert.ok(litPixels(media))
 s.ready=false
 dash.menu('Home')
 dash.menu('Touch',{x:.22,y:.1})
 assert.equal(s.temp,22)
 dash.menu('Touch',{x:.95,y:.1})
 assert.equal(s.passengerTemp,22)
 dash.menu('Touch',{x:.36,y:.1})
 dash.menu('Touch',{x:.125,y:.52})
 dash.menu('Touch',{x:.875,y:.52})
 assert.deepEqual(s.rearTemp,[20,22])
 dash.menu('Home')
 for(const k of ['BackLeftCool','BackRightWarm','MirrorSide','MirrorLeft','MirrorRight','MirrorUp','MirrorDown']){
  assert.ok(dash.targets.some(o=>o.userData.action===k),k)
 }
 assert.equal(dash.targets.filter(o=>o.userData.action==='Play').length,2)
 dash.menu('Touch',{x:.04,y:.74})
 dash.menu('Touch',{x:.61,y:.67})
 dash.menu('Touch',{x:.78,y:.79})
 assert.ok(s.windows[0])
 command(s,'Max');assert.equal(s.fan,5)
 command(s,'Max');assert.equal(s.fan,2)
 for(const seat of ['Driver','Passenger']){
  const meshes=car.getObjectByName(seat).children
  assert.ok(meshes.some(o=>o.material.name==='Thread'))
  for(const o of meshes){
   const {normal}=o.geometry.attributes
   const n=new T.Vector3()
   for(let i=0;i<normal.count;i++)assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.001)
  }
 }
 car.traverse(o=>{
  if(o.material?.name==='Leather'){
   const a=o.geometry.attributes
   assert.equal(a.color.count,a.position.count)
   assert.equal(a.uv1.count,a.position.count)
  }
 })
 s.ready=true;s.night=true;s.rain=true;s.high=true;s.signal=1;s.brake=1;s.gear='R'
 dash.displays();dash.animate('')
 for(const part of ['Tail','Stop','Grille','Projector','Reverse','TurnFront','TurnRear']){
  assert.ok(surfaces['Optic'+part+'L'].material.emissiveIntensity>0,part)
 }
 assert.equal(surfaces.OpticTurnFrontR.material.emissiveIntensity,0)
 const calls=new Set(),renderer={shadowMap:{autoUpdate:true},setRenderTarget(){},render(scene,camera){
  assert.ok(camera.quaternion.toArray().every(Number.isFinite));calls.add(camera)
 }}
 for(let i=0;i<3;i++)dash.reflect(renderer,null,car,true,true,v(.391,1.242,-.255))
 assert.equal(calls.size,5)
 const safe=[]
 car.traverse(o=>{
  if(o.userData.reflectInMirrors){
   assert.ok(!o.userData.parkingDisplay&&!o.material.map?.isRenderTargetTexture)
   safe.push(o)
  }
 })
 const mirrorCameras=[...calls].filter(cam=>cam.layers.isEnabled(3))
 assert.equal(mirrorCameras.length,3)
 for(const cam of mirrorCameras){
  cam.updateMatrixWorld()
  let visible=0
  for(const y of [-.85,-.55,-.25,0,.25,.55,.85])for(const x of [-.95,-.75,-.5,0,.5,.75,.95]){
   const ray=new T.Raycaster()
   ray.setFromCamera({x,y},cam)
   ray.near=cam.near;ray.far=cam.far
   if(!ray.intersectObjects(safe,false).length)visible++
  }
  assert.ok(visible>=25&&visible<49,'mirror should show both car and road')
 }
 assert.ok([...calls].some(camera=>camera.isOrthographicCamera))
 assert.ok(car.visible&&renderer.shadowMap.autoUpdate)
 const {studioPass}=await import('./studio.js')
 const room=new T.Scene(),lens=new T.PerspectiveCamera(30,2,.02,1600)
 let draws=0
 const mock={domElement:{width:400,height:200},getClearColor(){},getClearAlpha(){return 1},
  setRenderTarget(){},setClearColor(){},clear(){},render(o){if(o===room)draws++},
  toneMapping:T.ACESFilmicToneMapping,outputColorSpace:T.SRGBColorSpace}
 const studio=studioPass(mock,room,lens)
 for(let i=0;i<35;i++)studio.draw(s,true)
 const settled=draws
 studio.draw(s,true)
 assert.ok(settled>=32&&draws===settled)
 lens.position.z=5;studio.draw(s,true)
 assert.ok(draws>settled)
 studio.dispose()
 assert.equal(room.children.length,0)
 console.log('Mirrors, cameras, switches, screens, paint, lighting, wheels, baked shading and studio scheduling passed')
}
