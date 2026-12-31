import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const $=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const V=(...x)=>new T.Vector3(...x)
async function review(){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.04
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.012,60)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false
 controls.maxPolarAngle=1.55;controls.maxDistance=18
 const env=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 // Long softboxes carry the shoulder line across both doors.
 for(const sign of [-1,1]){
  const panel=new T.Mesh(new T.BoxGeometry(.08,.86,24),new T.MeshBasicMaterial({color:new T.Color(5.7,6.1,6.7)}))
  panel.position.set(sign*11,6.55,0)
  room.add(panel)
 }
 scene.environment=env.fromScene(room,.012).texture
 room.dispose();env.dispose()
 const key=new T.DirectionalLight(0xfff7f1,2.2)
 key.position.set(2,7,5);key.castShadow=true
 key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-3.55,right:3.55,top:3.55,bottom:-3.55,near:1,far:18})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00023;key.shadow.normalBias=.004
 const fill=new T.DirectionalLight(0xb4d7ff,1.32)
 fill.position.set(-3,4,-4)
 scene.add(key,fill)
 const ground=new T.Mesh(new T.PlaneGeometry(14,14),new T.ShadowMaterial({opacity:.18,depthWrite:false}))
 ground.rotation.x=-Math.PI/2;ground.position.y=-.008;ground.receiveShadow=true;ground.renderOrder=-3;scene.add(ground)
 const c=document.createElement('canvas');c.width=512;c.height=1024
 const pen=c.getContext('2d')
 for(const [blur,x,y,w,h] of [[49,128,207,256,620],[20,146,220,220,588]]){
  pen.filter='blur('+blur+'px)';pen.fillRect(x,y,w,h)
 }
 pen.filter='blur(5px)'
 for(const s of [-1,1])for(const z of [1.607,-1.397])pen.fillRect(256+109*s-20,512+z*128-18,40,36)
 const shade=new T.Mesh(new T.PlaneGeometry(4,8),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.88,color:0x0b111d,depthWrite:false}))
 shade.rotation.x=-Math.PI/2;shade.renderOrder=-2;scene.add(shade)
 const stream=new Blob([Uint8Array.from(atob($('asset').textContent),ch=>ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))
 const gltf=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
 $('asset').remove()
 const car=gltf.scene
 scene.add(car)
 const leather=new Set()
 car.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=!o.material.transparent;o.receiveShadow=true
  if(o.material.name==='Leather')leather.add(o.material)
  if(o.material.map)o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  if(o.material.transparent)o.material.depthWrite=false
 })
 const panels=new Map(),buttons=document.querySelectorAll('[data-shot]')
 const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
 let frame=0,last,drag,interior=false,shot=''
 function draw(){if(!frame)frame=requestAnimationFrame(update)}
 function update(time){
  frame=0
  const dt=Math.min(.09,(time-(last??time))/1000)
  last=time
  for(const part of panels.values()){
   if(part.pos===Number(part.open))continue
   part.pos=T.MathUtils.clamp(part.pos+(part.open?dt:-dt)*1.12,0,1)
   part.object.quaternion.fromArray(part.sample.evaluate(part.pos))
   draw()
  }
  renderer.render(scene,camera)
 }
 function setPart(id,open){
  const part=panels.get(id)
  part.open=open??!part.open
  pressed(part.btn,part.open)
  all.textContent=[...panels.values()].every(p=>p.open)?'Close all':'Open all'
  draw()
 }
 for(const clip of gltf.animations){
  const object=car.getObjectByName(clip.name),btn=document.createElement('button')
  if(!object)throw Error('Missing '+clip.name)
  btn.textContent=clip.name.replace(/(Left|Right)/,' $1')
  btn.onclick=()=>setPart(clip.name);pressed(btn,false)
  $('panel').append(btn)
  panels.set(clip.name,{object,btn,sample:clip.tracks[0].createInterpolant(),pos:0,open:false})
 }
 const all=document.createElement('button')
 all.textContent='Open all'
 all.onclick=()=>{const open=all.textContent==='Open all';for(const id of panels.keys())setPart(id,open)}
 $('panel').append(all)
 function menu(on){$('panel').hidden=!on;$('parts').setAttribute('aria-expanded',String(on))}
 $('parts').onclick=()=>menu($('panel').hidden)
 const views={
  Exterior:[[8.95,1.365,8.4],[0,.716,0],18.6],
  Driver:[[.389,1.246,-.204],[.187,.942,.65],78],
  Passenger:[[-.389,1.246,-.204],[-.187,.942,.65],78],
  Bench:[[0,1.195,-1.004],[0,.944,.41],79],
  Engine:[[1.12,2.96,3.6],[0,1.06,1.56],43],
  Cargo:[[-.69,1.72,-4.96],[0,.99,-2.29],43]
 }
 function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.zoom=interior?1:Math.min(1,camera.aspect/1.61)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.35),2,Math.sqrt(5500000/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight);draw()
 }
 function view(id){
  menu(false);shot=id
  if(id==='Engine')setPart('Hood',true)
  if(id==='Cargo')setPart('Trunk',true)
  const [eye,focus,fov]=views[id]
  interior=fov>70
  controls.enabled=!interior;controls.minDistance=id==='Exterior'?3.25:.94
  camera.position.set(...eye);camera.fov=fov;controls.target.set(...focus)
  if(interior)camera.lookAt(controls.target)
  else controls.update()
  $('hint').textContent=interior?'Drag to look around · Select a door to open or close · Esc to exit':'Drag to orbit · Scroll to zoom · Select a door, the hood or the trunk'
  for(const b of buttons)pressed(b,b.dataset.shot===(id==='Passenger'?'Driver':id))
  resize()
 }
 for(const b of buttons)b.onclick=()=>view(b.dataset.shot)
 function night(on){
  document.body.classList.toggle('night',on)
  pressed($('night'),on)
  key.intensity=on?.54:2.2;fill.intensity=on?.78:1.32;scene.environmentIntensity=on?.52:1
  draw()
 }
 $('night').onclick=()=>night(!document.body.classList.contains('night'))
 $('leather').onchange=()=>{for(const m of leather)m.color.set($('leather').value);draw()}
 $('reset').onclick=()=>{
  for(const id of panels.keys())setPart(id,false)
  night(false);$('leather').selectedIndex=0;$('leather').onchange();view('Exterior')
 }
 const ray=new T.Raycaster()
 function click(e){
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
  let o=ray.intersectObject(car).find(h=>!h.object.material.transparent)?.object
  while(o&&o.parent!==car)o=o.parent
  if(!o)return
  if(panels.has(o.name))setPart(o.name)
  else if(['Driver','Passenger','Bench'].includes(o.name))view(o.name)
 }
 canvas.addEventListener('pointerdown',e=>{
  menu(false)
  if(e.button!==0||!e.isPrimary){drag=null;return}
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,angle:new T.Euler().setFromQuaternion(camera.quaternion,'YXZ'),moved:false}
 })
 canvas.addEventListener('pointermove',e=>{
  if(!drag)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  drag.moved ||= Math.hypot(dx,dy)>5
  if(interior&&drag.moved){
   camera.rotation.set(T.MathUtils.clamp(drag.angle.x-dy*.005,-1.48,1.48),drag.angle.y-dx*.005,0,'YXZ')
   draw()
  }
 })
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved)click(e);drag=null})
 canvas.onpointercancel=()=>{drag=null}
 addEventListener('resize',resize)
 addEventListener('keydown',e=>{if(e.key==='Escape')view('Exterior')})
 controls.addEventListener('change',draw)
 view('Exterior')
 $('status').hidden=true
}
review().catch(e=>{console.error(e);$('status').textContent='Cannot display this model. Open in a current WebGL 2 browser. '+e.message})

