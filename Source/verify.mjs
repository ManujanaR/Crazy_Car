import {surroundings} from './shade.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
// The plants and rocks: every list lies inside the file and every triangle uses existing points.
{const bin=(await import('node:fs')).readFileSync(new URL('scenery/nature.bin',import.meta.url)),index=JSON.parse((await import('node:fs')).readFileSync(new URL('scenery/nature.json',import.meta.url),'utf8'))
 for(const [name,{n,at}] of Object.entries(index)){for(const [i,size] of [2,1,4,1,2].entries())if(at[i][0]+at[i][1]*size>bin.length)throw Error('nature.bin too short: '+name);for(let i=0;i<at[4][1];i++)if(bin.readUInt16LE(at[4][0]+i*2)>=n)throw Error('Bad triangle: '+name)}}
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
 // Other cars: the nearest gets the full model, a far one the light one, and each part follows its car.
 const {fleet}=await import('./fleet.js'),road=new T.Group(),cars=fleet(car,road,4),used=()=>cars.batches.filter(m=>m.count),triangles=()=>used().reduce((n,m)=>n+m.count*m.geometry.index.count/3,0)
 const show=(extra,far)=>{cars.begin();cars.add({x:5,y:0,z:9,yaw:0,grade:0},{m:0,...extra},0,far,{night:false,blink:true,eco:false});cars.end();return triangles()}
 const near=show({},5),mid=show({},60),away=show({},300);console.log('Traffic car triangles',near,mid,away)
 assert.ok(near>1e5&&near<3e5&&mid<near*.6&&away<mid*.6&&away>2000)
 for(const far of [5,60,300]){
  show({},far);const box=new T.Box3(),m=new T.Matrix4()
  for(const mesh of used()){mesh.getMatrixAt(0,m);mesh.geometry.computeBoundingBox();box.union(mesh.geometry.boundingBox.clone().applyMatrix4(m))}
  const size=box.getSize(new T.Vector3());assert.ok(Math.abs(size.z-5.1)<.15&&size.x>1.9&&size.x<2.3&&Math.abs(box.min.y)<.05,'size at '+far+' '+size.toArray())
 }
 const matrices=x=>{show(x,5);const m=new T.Matrix4();return used().map(o=>{o.getMatrixAt(0,m);return m.elements.join()})},still=matrices({}),rolled=matrices({m:.4})
 const turned=still.filter((k,i)=>k!==rolled[i]).length;assert.ok(turned>=8&&turned<still.length/2,'only the wheels turn')
 const tones=x=>{show(x,5);return used().map(o=>o.instanceColor.array.slice(0,3).join())},plain=tones({})
 for(const x of [{braking:true},{signal:1},{signal:2},{free:{}}])assert.ok(tones(x).some((k,i)=>k!==plain[i]),'lamps '+JSON.stringify(x))
 show({dent:{end:-1,depth:.4}},5);assert.ok(used().some(o=>o.geometry.attributes.aDent.getY(0)>.39))
 cars.begin();assert.equal(used().length,0)
}
if(drive){
 for(const name of ['Steering','Brake','Throttle','WheelFL','WheelFR','WheelRL','WheelRR','BrakeFL','BrakeFR'])assert.ok(car.getObjectByName(name),name)
 for(const door of ['FrontLeft','FrontRight','RearLeft','RearRight'])assert.equal(car.getObjectByName('Window'+door).parent.name,door)
}
if(drive&&fs.existsSync('Ready')){
 const {fleet}=await import('./fleet.js'),{vehicles}=await import('./vehicles.mjs'),road=new T.Group(),cars=fleet(car,road,4),used=()=>cars.batches.filter(m=>m.count)
 const show=(extra,far,look=0,night=true,time=0)=>{cars.begin();cars.add({x:5,y:0,z:9,yaw:0,grade:0},{m:0,...extra},look,far,{night,blink:true,eco:false,time});cars.end();return used()}
 // The prepared models: real size, on the ground, wheels in place, lighter with distance.
 const {models}=await import('./models.mjs')
 for(const m of models){
  if(m.name==='supermarket'&&!fs.existsSync('Ready/supermarket.glb'))continue // not in the public download
  const b=fs.readFileSync('Ready/'+m.name+'.glb'),g=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene
  if(m.pieces){for(const k in m.pieces){const o=g.getObjectByName(k),q=new T.Box3().setFromObject(o,true),d=q.getSize(new T.Vector3());assert.ok(Math.abs(q.min.y)<.06&&(([lo,hi])=>d.y>lo&&d.y<hi)({signs:[.5,1.6],bridge:[19,20],rocks:[.3,3]}[m.name]||[5,14]),k+' '+d.toArray())}continue}
  const part=v=>g.children.filter(o=>o.name.startsWith(v)),count=l=>{let n=0;for(const o of l)o.traverse(q=>{if(q.isMesh)n+=q.geometry.index.count/3});return n}
  const box=new T.Box3();for(const o of part('near'))box.expandByObject(o,true);const size=box.getSize(new T.Vector3())
  assert.ok(Math.abs(box.min.y)<(m.level?.4:.06),m.name+' stands at '+box.min.y)
  if(m.budget?.length!==1&&part('mid').length)assert.ok(count(part('near'))>=count(part('mid'))&&count(part('mid'))>count(part('far'))&&count(part('far'))>1000,m.name+' versions')
  if(m.kind!=='car')continue
  assert.ok(Math.abs(size.z-m.length)<.05&&size.x>1.7&&size.x<2.6,m.name+' '+size.toArray())
  for(const v of ['near','mid','far'])for(const id of ['FL','FR','RL','RR']){
   const w=g.getObjectByName(v+'Wheel'+id);assert.ok(w,m.name+' '+v+id)
   assert.ok(w.position.x*(id[1]==='L'?1:-1)>.6&&w.position.z*(id[0]==='F'?1:-1)>1&&Math.abs(new T.Box3().setFromObject(w,true).min.y)<.07,m.name+' '+v+id)
  }
  for(const l of ['Tail','TurnL','TurnR','Front'])assert.ok(g.getObjectByName('lamp'+l),m.name+' '+l)
  // The same car as the traffic draws it
  const its=vehicles[m.name];assert.ok(its&&Math.abs(its.l*2-m.length)<.05&&its.w*2<=size.x+.01&&its.w*2>size.x-.4,m.name+' size for crashes')
  cars.enlist(m.name,g)
  for(const far of [5,60,300]){
   const drawn=new T.Box3(),m4=new T.Matrix4();for(const o of show({model:m.name},far)){assert.ok(o.visible);o.getMatrixAt(0,m4);o.geometry.computeBoundingBox();drawn.union(o.geometry.boundingBox.clone().applyMatrix4(m4))}
   const q=drawn.getSize(new T.Vector3());assert.ok(Math.abs(q.z-m.length)<.12&&Math.abs(drawn.min.y)<.1,m.name+' drawn at '+far+' '+q.toArray())
  }
  const state=(x,look,night)=>show({model:m.name,...x},5,look,night).map(o=>{const a=new T.Matrix4();o.getMatrixAt(0,a);return a.elements.join()+o.instanceColor.array.slice(0,3).join()}).join('|'),day=state({},0,false)
  for(const x of [{braking:true},{signal:1},{signal:2},{m:.4},...(its.flash?[{call:true}]:[])])assert.notEqual(state(x,0,false),day,m.name+' '+JSON.stringify(x))
  assert.notEqual(state({},0,true),day);if(its.paints)assert.notEqual(state({},1,false),day)
 }
 // One can stand and move around in every room.
 const {rooms}=await import('./stops.mjs'),{floorplan,stand}=await import('./inside.mjs')
 for(const [name,r] of Object.entries(rooms)){
  if(name==='supermarket'&&!fs.existsSync('Ready/supermarket.glb'))continue
  const b=fs.readFileSync('Ready/'+r.of+'.glb'),g=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene,list=[]
  g.getObjectByName('near').traverse(o=>{if(o.isMesh)list.push({pos:o.geometry.attributes.position.array,index:o.geometry.index.array})})
  const plan=floorplan(list),k=(x,z)=>Math.round(x*5)+','+Math.round(z*5),first=stand(plan,...r.at,r.floor),seen=new Set([k(...r.at)]),open=[[...r.at,first]]
  assert.notEqual(first,undefined,name+' start');while(open.length&&seen.size<400){const [x,z,y]=open.pop();for(const [u,v] of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){const h=stand(plan,x+u,z+v,y);if(h!==undefined&&!seen.has(k(x+u,z+v))){seen.add(k(x+u,z+v));open.push([x+u,z+v,h])}}}
  assert.ok(seen.size>90,name+' has room to walk: '+seen.size)
 }
 assert.equal(models.filter(m=>m.kind==='car').length,Object.keys(vehicles).length-1)
 console.log('Prepared models',models.length)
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
 paint(finish,'yellow');assert.equal(finish.color.getHex(),0xf0b000)
 assert.ok(car.getObjectByName('Trunk'))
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
 const {settings}=await import('./powertrain.mjs')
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
 const row=i=>({x:(Math.floor(i/6)+.5)/2,y:1-(48+(i%6+.5)*35)/320})
 dash.menu('Touch',{x:.74,y:.68})
 dash.menu('Touch',{x:.74,y:.68})
 dash.menu('Touch',row(Object.keys(settings).indexOf('Response')))
 assert.equal(s.response,1)
 for(const k of ['Cruise','Pilot','Set','Fog','Voice','OpenMusic','OpenPhone','OpenMap','Faster','Slower','Mode','Setup','Down','Up']){
  assert.ok(dash.targets.some(o=>o.userData.action===k),k)
 }
 for(let i=0;i<10;i++){
  dash.menu('Touch',row(i))
  dash.displays()
 }
 assert.equal(s.dsc,1);assert.equal(s.steering,1);assert.equal(s.suspension,1)
 s.ready=true
 for(let i=0;i<4;i++){
  dash.menu('Home')
  dash.menu('Touch',{x:.61,y:.1})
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
 dash.menu('Touch',{x:.16,y:.1})
 assert.equal(s.temp,22)
 dash.menu('Touch',{x:.95,y:.1})
 assert.equal(s.passengerTemp,22)
 dash.menu('Touch',{x:.39,y:.1})
 dash.menu('Touch',{x:.125,y:.52})
 dash.menu('Touch',{x:.875,y:.52})
 assert.deepEqual(s.rearTemp,[20,22])
 dash.menu('Home')
 for(const k of ['BackLeftCool','BackRightWarm','MirrorL','MirrorR','MirrorReset','ChildLock','Trunk','Left','Right','Wiper','Dim','High','Lights',...['FrontLeft','FrontRight','RearLeft','RearRight'].flatMap(k=>['Window'+k+'Up','Window'+k+'Down']),'MirrorLeft','MirrorRight','MirrorUp','MirrorDown']){
  assert.ok(dash.targets.some(o=>o.userData.action===k),k)
 }
 assert.equal(dash.targets.filter(o=>o.userData.action==='Play').length,2)
 dash.menu('Touch',{x:.61,y:.1})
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
 {
  // The model's own wipers park below the hood edge, sweep the upper windshield and stay on the glass.
  const arms=['WiperL','WiperR'].map(k=>car.getObjectByName(k)),box=new T.Box3()
  const top=()=>arms.map(a=>box.setFromBufferAttribute(a.geometry.attributes.position).max.y),parked=top()
  const run=n=>{for(let i=0;i<n;i++){s.time+=.05;dash.animate('')}}
  const long=arms.map(a=>{const d=box.setFromBufferAttribute(a.geometry.attributes.position);return d.max.x-d.min.x})
  assert.ok(long[0]>.65&&long[1]>.6,'wiper length '+long);assert.ok(parked.every(y=>y<1.07),'wipers must park low: '+parked)
  s.wiper=2;run(15);assert.ok(top().every(y=>y>1.25),'wipers must sweep: '+top())
  // The area the water shader clears is where the real blades are, at every angle.
  for(let n=0;n<40;n++){
   run(3);const sweep=dash.animate('')
   for(const [i,b] of dash.blades.entries()){
    const p=car.getObjectByName('Wiper'+'LR'[i]).geometry.attributes.position
    for(let k=0;k<p.count;k++){
     const x=p.getX(k)-b.x,z=(p.getZ(k)-b.z)*1.166,r=Math.hypot(x,z);if(r<.3)continue
     let a=Math.atan2(z,x)-b.rest[Math.min(31,r/.75*32|0)];a-=Math.round((a-sweep*b.most)/(2*Math.PI))*2*Math.PI
     assert.ok(Math.abs(a-sweep*b.most)<.17&&r<b.outer+.03,`wiped area ${[i,r,a,sweep*b.most]}`)
    }
   }
  }
  s.wiper=0;run(60);top().forEach((y,i)=>assert.ok(Math.abs(y-parked[i])<.001,'wipers must return'))
 }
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
 const {details}=await import('./details.js')
 {
  const state=initial(),fit=details(car,state,finish,surfaces.Leather.material),base=surfaces['Carbon 5'].material
  assert.equal(fit.targets[0].userData.action,'Glove');fit.roof(true);assert.notEqual(surfaces['Carbon 5'].material,base);fit.roof(false);assert.equal(surfaces['Carbon 5'].material,base)
  command(state,'Flap');state.flapOpen=1;command(state,'Plug');state.folded=1;fit.animate()
  const before=car.children.filter(o=>o.visible).length
  state.plug=false;state.flapOpen=state.folded=0;fit.animate()
  assert.equal(before-car.children.filter(o=>o.visible).length,4)
 }
 {
  const {seats}=await import('./seats.js'),state=initial(),move=seats(car,state)
  const head=()=>new T.Box3().setFromObject(car.getObjectByName('Driver'),true)
  move();const before=head();state.pose.Driver.Back=1;move();const after=head()
  assert.ok(after.min.z<before.min.z-.15&&after.max.y<before.max.y,'the backrest must recline')
  state.pose.Driver.Back=0;move();assert.ok(Math.abs(head().min.z-before.min.z)<1e-5)
 }
 {
 // Cabin light: bright windshield under a dark roof by day, strips in the chosen colour at night.
 const at=(t,side,up)=>{const x=Math.sin(side*Math.PI/180),z=Math.cos(side*Math.PI/180),i=Math.floor((Math.atan2(z,x)/(2*Math.PI)+.5)*256)%256,j=Math.floor((up/180+.5)*128);return [0,1,2].map(k=>T.DataUtils.fromHalfFloat(t.image.data[4*(i+j*256)+k]))}
 const day=surroundings({night:false,color:'',glass:false}),dark=surroundings({night:true,color:'#ff3849',glass:false}),open=surroundings({night:false,color:'',glass:true})
 assert.ok(at(day,0,18)[1]>10*at(day,0,80)[1]);assert.ok(at(open,0,80)[1]>10*at(day,0,80)[1])
 const strip=at(dark,90,-15.5);assert.ok(strip[0]>4*strip[2]);assert.ok(at(dark,0,18)[1]<.3)
}
console.log('Mirrors, cameras, switches, screens, paint, lighting, wheels, and baked shading passed')
}
