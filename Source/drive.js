import {cue,disengage} from './assist.mjs'
import {finishes,paint,paints} from './finishes.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {ready,recast,size,vehicles} from './vehicles.mjs'
import {initial,surfaces,step,tick,driveStatus,confirmation,command,doors,shut,gear,speed,power,modes,lit} from './physics.mjs'
import {circuit,canvasMap} from './track.js'
import {begin as newRoad,at as roadAt,laybys,origin,spacing,world as fromLayby} from './course.mjs'
import {dust} from './dust.js'
import {falling} from './falling.js'
import {wetGlass} from './glass.js'
import {wreck} from './wreck.js'
import {broken} from './damage.mjs'
import {clock,climate,coat,hours,kinds} from './weather.mjs'
import {cockpit} from './cockpit.js'
import {settings,field} from './powertrain.mjs'
import {restore,save} from './storage.mjs'
import {audio} from './sound.js'
import {match} from './match.js'
import {soften,surroundings} from './shade.js'
import {colors} from './cabin.js'
import {details as fittings} from './details.js'
import {understand,answer,microphone,listen} from './voice.mjs'
import {seats,seated} from './seats.js'
import {interior} from './interior.js'
import {driveway,porch,rooms,stops} from './stops.mjs'
import {again,bedside,errand,films,near,onRoad,parts as chapters,spots as things} from './story.mjs'
import {cinema} from './cinema.js'
import {belongings} from './home.js'
import {around as roundCar,beside,gait,keepOut,moves,names as spots,places,spline,stroll,tall,touched} from './eyes.mjs'
import {footing} from './ground.mjs'
import {due,judge,recall,remember,saver,smart,tiers} from './power.mjs'

// Lamps that are off or do not reach a surface cost nothing there. The picture stays the same.
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,','if ( directLight.color.r + directLight.color.g + directLight.color.b > 0. ) RE_Direct( directLight,')
import {ownFilm,weathering} from './film.js'

const $=id=>document.getElementById(id),V=(...v)=>new T.Vector3(...v)
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(!!v))
const format=t=>t?Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):'—'
async function graphics(){
 let canvas=$('view')
 const options={antialias:true,powerPreference:'high-performance'}
 if(location.hash.includes('webgpu')&&navigator.gpu){
  try{
   const {WebGPURenderer}=await import('three/webgpu')
   const gpu=new WebGPURenderer({...options,canvas})
   await gpu.init()
   if(gpu.backend.isWebGPUBackend)return gpu
   gpu.dispose()
  }catch(error){console.warn('WebGPU unavailable',error)}
  // A canvas can only have one context type.
  const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next
 }
 // Some computers with two graphics chips refuse the wish for the fast one.
 try{return new T.WebGLRenderer({...options,canvas})}catch{return new T.WebGLRenderer({...options,powerPreference:'default',canvas})}
}
async function drive(){
 const renderer=await graphics(),canvas=renderer.domElement
 const gpu=!!renderer.isWebGPURenderer
 $('backend').textContent=(gpu?'Use WebGL 2':'Try WebGPU')+' · restarts session'
 $('backend').disabled=!gpu&&!navigator.gpu
 $('backend').onclick=()=>{
  location.hash=gpu?'':'webgpu';location.reload()
 }
 renderer.toneMapping=T.ACESFilmicToneMapping
 // What this computer can do was measured at the first start. Another graphics chip is measured again.
 const known=recall(),gl=gpu?null:renderer.getContext(),chip=gpu?'webgpu':gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
 for(const k of ['quality','detail','fps'])if([...$(k).options].some(o=>o.value===known[k]))$(k).value=known[k]
 let fit=gpu?'high':known.chip===chip&&known.fit in tiers?known.fit:null,measured
 const saving=saver(),fitted=fit?Promise.resolve():new Promise(done=>measured=done)
 // One hot moment must not make a good computer look weak for ever: Medium is only where Automatic begins.
 const allow=()=>{const own=tiers[$('detail').value];const from=own??tiers[fit]??0;saving.set(own===undefined&&fit!=='light'?0:from,own??4,from)};allow()
 // Whether saving has reached this step: 1 shadows, 2 mirrors, 3 far trees and grass, 4 rain and reflections
 const lean=step=>$('quality').value==='eco'||scale<.8||saving.level>=step
 let battery;navigator.getBattery?.().then(b=>battery=b).catch(()=>{})
 const limit=()=>$('fps').value==='auto'?battery&&!battery.charging?30:60:+$('fps').value
 // Weak computers get the models with smaller pictures.
 let small
 const fetchModel=async name=>{
  await fitted;small??=($('detail').value==='auto'?fit:$('detail').value)==='light'
  for(const folder of small?['Ready/Light/','Ready/']:['Ready/']){const reply=await fetch(folder+name+'.glb');if(reply.ok)return reply}
  throw Error('Model '+name+' is missing')
 }
 // The graphics chip ran out of memory, or was reset: start again with less instead of staying black.
 canvas.addEventListener('webglcontextlost',()=>{
  const again=recall().fit==='light'&&known.lost
  remember({chip,fit:'light',detail:'auto',lost:true})
  if(!again)location.reload();else{$('status').hidden=false;$('status').textContent='The graphics chip has stopped. Please close other programs and reload.'}
 })
 renderer.shadowMap.needsUpdate=true
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.02,1800),rig=new T.Group()
 // How to begin: 'story' or 'films' start at home, 'free' at the first stop. Opened as a file, the page cannot read the house.
 if(location.protocol==='file:'){$('story').disabled=$('films').disabled=true;$('needs').hidden=false}
 const way=await new Promise(done=>{for(const k of ['story','free','films'])$(k).onclick=()=>done(k)}),atHome=way!=='free'
 $('start').hidden=true;if(atHome)$('veil').style.opacity=1
 newRoad(Math.random()*4294967296>>>0,atHome)
 const track=circuit(scene,renderer)
 const stream=new Blob([Uint8Array.from(atob($('asset').textContent),ch=>ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))
 const gltf=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
 $('asset').remove()
 const car=gltf.scene
 scene.add(rig);rig.add(car)
 const puffs=dust(scene),air=gpu?null:falling(scene,car)
 const shadow=canvasMap(256,512,c=>{
  c.filter='blur(20px)';c.fillRect(47,74,162,365)
  c.filter='blur(4px)'
  for(const x of [46,191])for(const y of [124,366])c.fillRect(x,y,18,27)
 })
 const shade=new T.Mesh(new T.PlaneGeometry(3,6),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.71,depthWrite:false}))
 shade.rotation.x=-Math.PI/2;shade.position.y=.022;rig.add(shade)
 const mats={},hidden=[]
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(!/^(Deep metallic blue|Carbon 5|Tire)$/.test(m.name)&&!m.transparent)hidden.push(o)
  o.castShadow=!m.transparent;o.receiveShadow=true
  mats[m.name]=m
  if(m.map)m.map.anisotropy=Math.min(8,gpu?renderer.getMaxAnisotropy():renderer.capabilities.getMaxAnisotropy())
  if(m.transparent)m.depthWrite=false
  if(m.name==='Glazing')m.opacity=.24
 })
 finishes(car)
 match(car)
 track.dress(car)
 const engine=[]
 car.traverse(o=>{if(o.isMesh&&o.material.name==='M power')engine.push(o)})
for(const [id,[name]] of Object.entries(paints)){const o=document.createElement('option');o.value=id;o.textContent=name;$('paint').append(o)}
 mats.Leather.color.set($('leather').value||'#b40d21')
 const parts=gltf.animations.map(clip=>({id:clip.name,obj:car.getObjectByName(clip.name),sample:clip.tracks[0].createInterpolant()}))
 const s=initial(),sound=audio(),dash=cockpit(car,s,act),music=$('music')
 restore(s)
 // The other vehicles and the places arrive one after another while the game already runs. Opened as a file, the page cannot read them.
 const enlist=async first=>{
  if(location.protocol==='file:')return
  const breathe=()=>new Promise(done=>setTimeout(done,30))
  // What stands at the first stop comes first, it is in sight from the start.
  // After that a place is read when the road comes near it, and between places the other vehicles.
  const cars=Object.keys(vehicles).slice(1).filter(name=>!first.includes(name)),begin=[...first],tried=new Set()
  for(;;){
  const name=begin.shift()||track.missing(tried)||cars.shift()
  if(!name){await new Promise(done=>setTimeout(done,400));continue}
  try{
   // Unpacking a model takes a moment, which would make a film stutter.
   while(movie.on)await new Promise(done=>setTimeout(done,300))
   const reply=await fetchModel(name)
   const {scene:root}=await new GLTFLoader().parseAsync(await reply.arrayBuffer(),''),pictures=new Set()
   root.traverse(o=>{if(o.isMesh)for(const v of Object.values(o.material))if(v?.isTexture)pictures.add(v)})
   for(const p of pictures){p.anisotropy=4;renderer.initTexture(p);await breathe()}
   // The graphics chip has its copy now.
   if(!gpu)for(const p of pictures)p.image?.close?.()
   if(vehicles[name]){track.enlist(name,root);ready.push(name)}else track.furnish(name,root)
  }catch(error){tried.add(name);console.warn('Model '+name+' is not available',error)}finally{if(name===first.at(-1))inSight()}
  // Whoever is close keeps the shape the driver has already seen.
  for(const c of s.traffic)if(!c.model&&!c.free&&Math.abs(c.m-s.roadM)>60)recast(c,s.traffic)
  }
 }
 // Four cars on each side, two on a weak computer
 const company=()=>{for(let i=fit==='light'?2:4;i--;)command(s,'Traffic')}
 if(!atHome)company()
 const extras=fittings(car,s,mats['Deep metallic blue'],mats.Leather)
 const changePaint=()=>{paint(mats['Deep metallic blue'],$('paint').value)}
 $('paint').onchange=changePaint;changePaint()
 $('roof').onchange=()=>extras.roof($('roof').value==='glass')
 $('roof').onchange()
 const water=gpu?null:wetGlass(car,dash,renderer,extras.pane)
 const cabinParts=new Set(),chairs=seats(car,s)
 dash.targets.push(...extras.targets)
 // The two switches on the side of the driver's seat, as on the car.
 for(const [k,z,w,h] of [['SeatSwitch',.16,.075,.04],['BackSwitch',.105,.032,.055]]){
  const pad=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({visible:false}));pad.userData.action=k
  pad.position.set(.692,.5,z-.395);pad.rotation.y=Math.PI/2;car.getObjectByName('Driver').add(pad);dash.targets.push(pad)
 }
 car.traverse(o=>{
  for(const m of o.isMesh?[o.material].flat():[])if(m.isMeshStandardMaterial&&!m.transparent&&!/^(Optic|Mirror|Deep metallic|Roof paint|Rim|Tire|Graphite|Brakes|Lamp|Reflector)/.test(m.name))cabinParts.add(m)
 })
 // Keep tire contact patches on the road while the sprung body pitches and rolls.
 for(const o of [...car.children])if(/^(Wheel|Brake)[FR][LR]$/.test(o.name))rig.attach(o)
 // Layer 3 includes only safe vehicle surfaces for the mirror cameras.
 rig.traverse(o=>{
  if(!o.isMesh&&!o.isSprite)return
  o.layers.set(o.userData.parkingDisplay?2:1)
  if(o.userData.reflectInMirrors)o.layers.enable(3)
 })
 camera.layers.enable(1);camera.layers.enable(2)
 // The cockpit is drawn before the world, so the road behind it is not painted first and then covered.
 rig.traverse(o=>{if(o.isMesh&&!o.renderOrder&&![o.material].flat().some(m=>m.transparent))o.renderOrder=-1})
 // From the seat the big parts first only mark how far away they are. Then every pixel is painted once, by what is in front.
 const marks=[],marker=[T.FrontSide,T.BackSide,T.DoubleSide].map(side=>new T.MeshBasicMaterial({side,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2}))
 if(!gpu)rig.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.renderOrder===-1&&!Array.isArray(o.material)&&!o.material.alphaTest&&o.geometry.index?.count>7500)marks.push(o)})
 for(const [i,o] of marks.entries()){const m=marks[i]=new T.Mesh(o.geometry,marker[o.material.side]);m.renderOrder=-2;m.layers.set(1);m.raycast=()=>{};o.add(m)}
 // Switches and symbols of the cabin that nobody can make out from some steps away
 const tiny=[];{rig.updateMatrixWorld(true);const ball=new T.Sphere();car.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh)return
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
  ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);rig.worldToLocal(ball.center)
  if(ball.radius<.02&&Math.abs(ball.center.x)<.7&&Math.abs(ball.center.z)<1&&ball.center.y>.4)tiny.push([o,o.layers.mask])
 })}
 const ruin=wreck(car,rig,s,scene,mats['Deep metallic blue']),film=ownFilm(rig,car,extras.roofs,water?.wiped),ride=car.position.y,level=new T.Object3D()
 const probe=new T.CubeCamera(.12,1000,new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType}))
 const reflective=['Deep metallic blue','Glazing','Headlight lens','Tail glass'].map(k=>mats[k]).filter(Boolean)
 let weatherKey='',mirrored
 // Every picture of the surroundings is made ready for the paint here: the renderer's own cache can keep showing an old one.
 const polish=renderer.isWebGLRenderer&&new T.PMREMGenerator(renderer)
 function exteriorReflections(){
  if(!renderer.isWebGLRenderer)return
  if(inside()){
   if(weatherKey){
    for(const m of reflective){m.envMap=null;m.needsUpdate=true}
    weatherKey=''
   }
   return
  }
  const key=[Math.round(s.sunAt.y*12),Math.round(s.sky.clouds*4),Math.round(s.wet*3),Math.round(s.snow*3),$('quality').value,Math.abs(s.v)<.1,
   // The surroundings are lit anew a moment after the hour changes, so their picture is taken again then.
   scene.environment?.id].join()
  const moved=probe.position.distanceToSquared(rig.position)
  if(key===weatherKey&&moved<(lean(4)?90:$('quality').value==='max'?14:36)**2)return
  weatherKey=key;probe.position.set(rig.position.x,rig.position.y+1.15,rig.position.z)
  const size=$('quality').value==='max'?512:256
  if(probe.renderTarget.width!==size)probe.renderTarget.setSize(size,size)
  const automatic=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  try{probe.update(renderer,scene)}finally{renderer.shadowMap.autoUpdate=automatic}
  const old=mirrored;mirrored=polish.fromCubemap(probe.renderTarget.texture)
  for(const m of reflective){
   if(!m.envMap)m.needsUpdate=true
   m.envMap=mirrored.texture
   m.envMapIntensity=s.night?1.2:.95
  }
  old?.dispose()
 }
 // The cabin is lit by its own windows, strips and screens, which turn with the car.
 const cabinShade=renderer.isWebGLRenderer&&soften(cabinParts)
 let around,aroundKey
 function cabinLight(){
  if(!renderer.isWebGLRenderer)return
  const on=inside(),state={night:s.night,color:s.night?colors[s.ambient]:'',glass:$('roof').value==='glass'&&s.blindShut<.5},key=JSON.stringify(state)
  if(on&&key!==aroundKey){around?.dispose();around=surroundings(state);aroundKey=key}
  const map=on?around:null,level=!on?1:s.night?.35+.22*s.brightness:(.1+.9*s.daylight)*(1-.38*s.sky.clouds**3)
  cabinShade.uCabinOn.value=+on;cabinShade.uSky.value=s.night?1:.3
  const open=doors.slice(0,4).some(k=>s.panels[k]);cabinShade.uLamp.value.set(...s.reading.map(lit=>lit||open?s.night?1:.2:0))
  if(on)cabinShade.uInCar.value.copy(car.matrixWorld).invert()
  for(const m of cabinParts){
   if(m.envMap!==map){if(!m.envMap!==!map)m.needsUpdate=true;m.envMap=map}
   m.envMapRotation.y=on?s.yaw:0;m.envMapIntensity=level*(on?m.userData.gloss??1:1)
  }
 }
 const held=new Set(),pointers=new Map(),input={}
 let hold=false,paused=false,shot='Outside',yaw=0,pitch=0,drag,lastKey,pressTime=0,action,noticeTimer
 // Seated somewhere in the car, or `foot`: standing outside at this place of the world
 const foot={x:s.x,y:s.y,z:s.z},inside=()=>shot in places,outside=()=>shot==='Outside'
 const add=(parent,tag,text)=>{const b=document.createElement(tag);b.textContent=text;parent.appendChild(b);return b}
// The eyes glide from where they are to a new place: 1 is there.
 let glide=1,walk=null,want='',leftAt='Outside',move=null
 const steps=gait(),legs={ahead:0,side:0}
 // Legs need a moment to get going and to stop. Shift hurries.
 function stride(dt){
  const ahead=heldDown('gas')-heldDown('brake'),side=heldDown('left')-heldDown('right'),v=(heldDown('gentle')?3:1.9)/(Math.hypot(ahead,side)||1)
  for(const [k,to] of [['ahead',ahead*v],['side',side*v]]){legs[k]=T.MathUtils.damp(legs[k],to,to?6:10,dt);if(!to&&Math.abs(legs[k])<.05)legs[k]=0}
 }
 const tread=dt=>moved=>{const w=steps(moved,dt);if(w.foot)sound.noise('step');return s.motion?w:{x:0,y:0,roll:0}}
 const from={at:V(),turn:new T.Quaternion(),fov:0}
 function go(id){
  if(visit){visit=null;room.leave()}
  if(places[id]?.[3]&&(s.gear!=='P'||Math.abs(s.v)>.1))return notify('Stop and select Park first')
  if(id==='Glovebox'&&!s.glove)act('Glove')
  if(id==='Driver'&&!s.seated){s.seated=true;s.welcome=s.time;dash.menu('Home')}
  // Kept in the space of the car, which may roll on meanwhile
  from.at.copy(level.worldToLocal(camera.position.clone()));from.turn.copy(level.quaternion).invert().multiply(camera.quaternion);from.fov=camera.fov;glide=0;move=null;legs.ahead=legs.side=0
  shot=id;yaw=pitch=0;walk=null;resize()
 }
 // Beside the car, looking at a part of it. `glideThere` walks round the car, otherwise one stands there at once.
 function stand(part,glideThere){
  const [[x,z],aim]=beside[part]
  if(glideThere&&outside()){const p=level.worldToLocal(V(foot.x-origin.x,0,foot.z-origin.z));walk={from:{x:p.x,z:p.z},to:{x,z},t:0,aim,time:Math.max(.5,Math.hypot(x-p.x,z-p.z)/3.2)};return}
  go('Outside');const p=level.localToWorld(V(x,0,z));Object.assign(foot,{x:p.x+origin.x,z:p.z+origin.z});foot.y=footing(foot.x,foot.z)??s.y;face(aim,1)
 }
 function face(aim,share){
  const p=level.localToWorld(V(...aim)),dx=p.x+origin.x-foot.x,dz=p.z+origin.z-foot.z,to=Math.atan2(dx,dz)
  yaw+=Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw))*share;pitch+=(Math.atan2(p.y-foot.y-tall,Math.hypot(dx,dz))-pitch)*share
 }
 // Get in or out, or back to the driver's seat: one button and the C key
 const stuck=()=>s.damage.dead||s.damage.out||s.damage.engine&&s.damage.hv
 function change(){
  if(visit)return
  if(outside()){if(s.seated)return go('Driver');if(s.locked)return notify('Unlock the car first');want='in';if(!s.panels.FrontLeft)act('FrontLeft');stand('FrontLeft',true)}
  else if(shot!=='Driver')go('Driver')
  else if(stuck()&&Math.abs(s.v)<.5)stand('left')
  else if(s.gear!=='P'||s.ready||s.boot)notify('Park and switch off first')
  else{want='out';if(!s.panels.FrontLeft)act('FrontLeft')}
 }
 function wanted(){
  if(!want||s.opening.FrontLeft<.72||walk)return
  const k=want;want='';act(k==='in'?'Enter':'Exit')
 }
 // --- The story: films, and what the player does between them ---
 let tale=null,belongs,inSight=()=>{}
 const indexAt=z=>Math.round((z+40)/spacing),ownHouse=()=>atHome&&s.index<60
 const alex={rate:1.08,pitch:1.2},teller={rate:.86,pitch:.75}
 const movie=cinema($,{
  point:(space,[x,y,z])=>{if(space==='room')return V(x,y,z);if(space==='car')return level.localToWorld(V(x,y,z));const p=fromLayby(laybys[0],x,z);return V(p.x-origin.x,laybys[0].y+y,p.z-origin.z)},
  cue:name=>{if(name==='unlock'){if(s.locked){command(s,'Lock');sound.chime('ready')}}else if(name==='glow')s.welcome=s.time;else sound.noise(name)},
  say:({who,text})=>sound.speak(text,'info',true,who?alex:teller),
  music:name=>sound.score(name,name==='home'?6:1)
 })
 // The world is drawn around what a film shows, which may be far from the car.
 function scenery(){
  if(!movie.on||visit||films[tale.part.film].shots[0].space!=='home')return s
  const ahead=camera.getWorldDirection(V()).multiplyScalar(40).add(camera.position),x=ahead.x+origin.x,z=ahead.z+origin.z
  return Object.assign(Object.create(s),{x,z,index:Math.max(4,indexAt(z))})
 }
 function tell(parts){
  tale={parts,n:-1,part:{},busy:0,far:99,ring:0}
  Object.assign(s,{realTime:false,hour:hours(s.day).Morning-.75,weather:'Clear',autoWeather:false,sky:{...kinds.Clear},wet:0,pool:0,snow:0,locked:true,traffic:[]})
  nextPart()
 }
 function nextPart(){
  const q=tale.part=tale.parts[++tale.n];tale.goal='';tale.busy=0
  if(!q)return setFree()
  if(q.film){
   const indoors=films[q.film].shots[0].space==='room'
   if(indoors)visit='house';else if(visit){visit=null;room.leave()}
   if(q.film==='world')rolling()
   shot=indoors?'Room':'Film';walk=null;want='';clearInput();$('panel').hidden=true;pressedPanel();resize();movie.play(films[q.film],nextPart)
  }else if(q.touch){
   if(tale.parts[tale.n-1].film==='call'){Object.assign(room.at,{x:bedside.x,z:bedside.z});yaw=bedside.yaw;pitch=bedside.pitch;notify('W A S D   ·   Walk     /     Shift   ·   Hurry     /     Drag   ·   Look around')}
  }else{
   if(s.locked)command(s,'Lock')
   go('Outside');const p=fromLayby(laybys[0],porch.x,porch.z);Object.assign(foot,{x:p.x,z:p.z});foot.y=footing(p.x,p.z)??s.y;face([0,.9,0],1);notify('W A S D   ·   Walk     /     Shift   ·   Hurry     /     Drag   ·   Look around')
  }
  ui()
 }
 // The next thing at home is used: it takes a moment, then the story goes on.
 function useThing(){
  const q=tale?.part;if(!q?.touch||movie.on||tale.busy||tale.far>near)return
  belongs.used(q.touch);tale.busy=q.time||.01;const heard={coffee:'coffee',key:'keys',door:'door'}[q.touch];if(heard)sound.noise(heard);ui()
 }
 function errands(dt){
  const q=tale.part
  if(q.drive){
   tale.goal=errand(s,Math.hypot(foot.x-s.x,foot.z-s.z)-1,shut(s));if(onRoad(s))nextPart();return
  }
  const [x,,z]=things[q.touch];tale.far=q.lying?0:Math.hypot(room.at.x-x,room.at.z-z)
  tale.goal=tale.busy?'':q.goal+(tale.far>near?'   ·   '+Math.round(tale.far)+' m':'')
  if(q.lying&&(tale.ring-=dt)<0){tale.ring=2.6;sound.noise('ring')}
  belongs.update(s.time,tale.busy?'':q.touch,tale.far,q.lying)
  if(tale.busy){
   tale.busy-=dt
   if(q.touch==='door'){$('veil').style.background='#fff';$('veil').style.opacity=Math.min(1,1-tale.busy/q.time)}
   if(tale.busy<=0){if(q.touch==='coffee')belongs.taken();nextPart()}
  }
 }
 // The last film shows the car already rolling in its lane. The Driving Assistant keeps it there until the driver takes over.
 function rolling(){
  const i=Math.max(22,Math.min(120,s.index)),p=roadAt(i)
  hold=false;pressed($('hold'),false)
  Object.assign(s,{index:i,x:p.x-2.65*p.nx,z:p.z-2.65*p.nz,y:p.y,yaw:Math.atan2(-p.nz,p.nx),cross:-2.65,v:14,lateral:0,yawRate:0,steer:0,dig:0,offRoute:false,trail:[],task:null,panels:{},opening:{},locked:false,seated:true,belt:true,ready:true,boot:0,park:false,gear:'D',ratio:3,mode:0,target:60});wasReady=true
  command(s,'Pilot')
 }
 function setFree(){
  dropStory();s.autoWeather=true;s.nextWeather=s.time+120;company();dash.menu('Home');go('Driver');notify(s.pilot?'The Driving Assistant drives   ·   W, S, A or D and you take over':'Your road')
 }
 function dropStory(){tale=null;movie.stop();sound.score(null)}
 $('skip').onclick=()=>{
  if(movie.on)return movie.skip()
  if(!visit)return
  tale.n=tale.parts.findIndex(q=>q.film==='ride')-1;nextPart()
 }
 // A room to look around in while the car is parked
 let visit=null,opening=false
 const room=interior(renderer,()=>scene.environment,fetchModel)
 async function lookInside(){
  if(visit){visit=null;room.leave();shot=leftAt;yaw=pitch=0;if(outside())face([0,.9,0],1);return resize()}
  const name=nearRoom();if(!name||opening)return
  opening=true;notify('Going inside the '+rooms[name].title+'…')
  try{
   const r=await room.enter(name)
   if(!nearRoom())return room.leave()
   visit=name;leftAt=shot;shot='Room';walk=null;yaw=r.yaw;pitch=0;clearInput();$('panel').hidden=true;pressedPanel();notify('W A S D   ·   Walk     /     Shift   ·   Hurry     /     Drag   ·   Look around')
  }catch(error){console.warn(error);notify('This room could not be loaded')}finally{opening=false}
 }
 const nearRoom=()=>s.gear==='P'&&Math.abs(s.v)<.1&&!s.damage.flip&&track.room(s)

 // Every panel that starts to open or closes for good is heard, from its side.
 const latched={},swinging={},knocks=()=>{for(const k of doors){const open=s.opening[k]||0,was=latched[k]||0;latched[k]=open;const side=/Left/.test(k)?1:/Right/.test(k)?-1:0;if(!was&&open)sound.cue('doorOpen',1,.4*side);const near=inside()&&side,closing=open>0&&!s.panels[k]
  if(closing&&!swinging[k]&&near)sound.cue('doorSwing',.12,.5*side);swinging[k]=closing
  if(was&&!open)sound.cue(near?'doorIn':'doorShut',near?1.9:1.5,(near?.55:.4)*side)}if(s.damage.fire&&!burning)sound.cue('ignite',2.4);burning=!!s.damage.fire}
 let burning=false
 let lifted=0,slowed=NaN,slow=0
 // Everything that stops somebody on foot: the own car, the others and what stands around
 const inTheWay=()=>[{x:s.x,z:s.z,yaw:s.yaw,w:.99,l:2.52},...s.traffic.filter(c=>Math.abs(c.x-foot.x)+Math.abs(c.z-foot.z)<16).map(c=>({x:c.x,z:c.z,yaw:c.yaw,w:size(c).w,l:size(c).l})),...s.solids]
 const ground=(x,z)=>Math.hypot(x-s.x,z-s.z)<60?footing(x,z):undefined
 function onFoot(dt){
  if(move)return
  stride(dt);const solids=inTheWay(),{ahead,side}=legs
  if(ahead||side)walk=null,want=''
  if(walk){
   walk.t=Math.min(1,walk.t+dt/walk.time);const p=roundCar(walk.from,walk.to,T.MathUtils.smoothstep(walk.t,0,1)),w=level.localToWorld(V(p.x,0,p.z))
   foot.x=w.x+origin.x;foot.z=w.z+origin.z;foot.y=footing(foot.x,foot.z)??foot.y;face(walk.aim,1-Math.exp(-dt*5));if(walk.t>=1)walk=null
  }else if(ahead||side){
   const dx=(Math.sin(yaw)*ahead+Math.cos(yaw)*side)*dt,dz=(Math.cos(yaw)*ahead-Math.sin(yaw)*side)*dt,parts=Math.ceil(3*dt/.1)||1
   for(let i=0;i<parts;i++)stroll(foot,dx/parts,dz/parts,solids,ground)
  }
  // A car that parks itself pushes whoever stands in its way aside.
  if(keepOut(foot,solids))foot.y=footing(foot.x,foot.z)??foot.y
 }
 let eyeY=0
 function position(dt){
  let fov=60
  if(outside()){
   const was={...foot};onFoot(dt);const w=tread(dt)(Math.hypot(foot.x-was.x,foot.z-was.z));eyeY=glide<1||Math.abs(eyeY-foot.y)>2?foot.y:T.MathUtils.damp(eyeY,foot.y,10,dt)
   camera.position.set(foot.x-origin.x+Math.cos(yaw)*w.x,eyeY+tall+w.y,foot.z-origin.z-Math.sin(yaw)*w.x);camera.rotation.set(pitch,yaw+Math.PI,w.roll,'YXZ')
  }else{
   const [eye,aim,open]=places[shot],target=V(...aim);fov=open
   camera.position.copy(car.localToWorld(s.pose[shot]?seated(eye,s.pose[shot]):V(...eye)))
   if(shot==='Driver'&&s.motion){
    const road=T.MathUtils.smoothstep(Math.abs(s.v),0,12)
    target.y+=road*.344;target.x+=road*.189
   }
   // Inside a car that rolls over the world turns, not the cabin.
   if(s.damage.flip)camera.up.set(0,1,0).transformDirection(car.matrixWorld)
   camera.lookAt(car.localToWorld(target));camera.up.set(0,1,0)
   camera.rotateY(yaw);camera.rotateX(pitch)
  }
  if(move&&glide<1){
   // The body's way in or out, from where the eyes were to where they will be
   glide=Math.min(1,glide+dt/move.time);const back=level.quaternion.clone().invert(),sight=q=>V(0,0,-1).applyQuaternion(q).toArray(),to=level.worldToLocal(camera.position.clone())
   const way=spline([[0,from.at.toArray()],...move.keys.map(([t,p])=>[t,p]),[1,to.toArray()]],glide),look=spline([[0,sight(from.turn)],...move.keys.map(([t,,d])=>[t,d]),[1,sight(back.multiply(camera.quaternion))]],glide)
   camera.position.copy(level.localToWorld(V(...way)));camera.lookAt(level.localToWorld(V(...way.map((v,i)=>v+look[i]))));fov=from.fov+(fov-from.fov)*T.MathUtils.smoothstep(glide,.5,1);if(glide>=1)move=null
  }else if(glide<1){
   glide=Math.min(1,glide+dt/.75);const k=T.MathUtils.smoothstep(glide,0,1)
   camera.position.lerpVectors(level.localToWorld(from.at.clone()),camera.position.clone(),k);camera.quaternion.slerpQuaternions(level.quaternion.clone().multiply(from.turn),camera.quaternion.clone(),k)
   fov=from.fov+(fov-from.fov)*k
  }
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  // A crash shakes the view.
  if(s.impact&&inside()){const k=s.impact**2*.05;camera.position.x+=k*Math.sin(s.time*71);camera.position.y+=k*Math.sin(s.time*93);camera.rotateZ(k*.6*Math.sin(s.time*57))}
  camera.updateMatrixWorld()
 }
 let scale=1,ambient
 function resize(){
  ambient?.dispose();ambient=null
  camera.aspect=innerWidth/innerHeight
  camera.zoom=Math.min(1,camera.aspect/(inside()?1.21:1.58))
  camera.updateProjectionMatrix()
  const max=$('quality').value==='max',eco=$('quality').value==='eco'
  renderer.setPixelRatio(Math.min(max?Math.max(1.5,devicePixelRatio):devicePixelRatio,2,Math.sqrt((max?8400000:eco?1500000:4200000)/(innerWidth*innerHeight)))*scale)
  renderer.setSize(innerWidth,innerHeight)
 }
 addEventListener('resize',resize)
 function notify(message,time=2400){
  clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=false
  noticeTimer=setTimeout(()=>$('notice').hidden=true,time)
 }
 function heldDown(key){return held.has(key)||Array.from(pointers.values()).includes(key)}
 function manual(key){
  if((visit||outside())&&key!=='horn')return
  if(key==='horn')sound.effect('horn',true)
  if(s.pilot&&['left','right','gas','brake'].includes(key)){
   disengage(s);s.steer=s.brake=s.gas=0
  }
 }
 function readInput(){
  // On foot the pedals and the steering keys walk.
  if(movie.on){input.gas=input.steer=input.brake=0;input.manual=false;return}
  if(visit||outside()){input.gas=input.steer=0;input.brake=hold||outside()&&s.seated;input.manual=false;return}
  input.gas=heldDown('gas')?(heldDown('gentle')?.65:1):0;input.brake=hold||heldDown('brake')
  input.manual=heldDown('left')||heldDown('right')
  input.steer=Number(heldDown('left'))-Number(heldDown('right'))
 }
 function act(k,uv){
  if(!k)return
  sound.unlock();readInput()
  if(k==='Story')return useThing()
  if(k==='Voice')return hear()
  if(k==='Set')return act(s.cruise?'Gap':'Cruise')
  if(k==='Blind'&&$('roof').value!=='glass')return notify('Choose the panoramic glass roof in settings first')
  if(['Setup','Touch','Prev','Next','Select','Home'].includes(k)||k.startsWith('Open')){
   lastKey=k;pressTime=s.time+.16;dash.menu(k,uv);return
  }
  if(k==='Enter'){
   if(s.opening.FrontLeft<.72||!s.panels.FrontLeft)return notify('Open the driver’s door first')
   const standing=outside();go('Driver');if(standing)move=moves.in;$('panel').hidden=true;pressedPanel()
  }else if(k==='Exit'){
   if(s.gear!=='P'||s.ready||s.boot)return notify('Park and switch off first')
   s.belt=false;s.seated=false;s.panels.FrontLeft=true;const seat=shot==='Driver';stand('FrontLeft');if(seat)move=moves.out
  }else if(k==='Hold'){hold=!hold;if(hold)manual('brake');pressed($('hold'),hold)}
  else if(k==='StopAll'){for(const id of doors)s.panels[id]=false}
  else if(k==='Play'){
   if(!music.src){pause(true);$('file').click();return}
   if(music.paused)music.play().catch(()=>notify('Choose a playable audio file'));else music.pause()
  }else if(k==='Quieter'||k==='Louder')music.volume=T.MathUtils.clamp(music.volume+(k==='Louder'?.1:-.1),0,1)
  else{
   if(k==='Pilot'&&!s.pilot&&(input.manual||input.gas||input.brake))return notify('Release the pedals and steering first')
   if((k==='AutoPark'||k==='Backup')&&hold){hold=false;pressed($('hold'),false)}
   const prompt=confirmation(s,k)
   if(prompt&&!window.confirm(prompt))return
   const error=command(s,k,input.brake,!!prompt)
   if(error){sound.speak(error,'warn');return notify(error)}
   if(k==='Start'){
    sound.effect('startup',s.boot>0)
    if(!s.boot&&!s.ready)sound.speak('Shutting down. See you next drive.')
   }
   if(k==='Repair')notify('The car is whole again')
   if(k==='Refuel')notify('Tank full · 60 l')
   if(k==='R')sound.speak('Reverse engaged.')
   if(k==='D')sound.speak('Drive.')
   if(k==='P')sound.speak('Park.')
   if(k==='N')sound.speak('Neutral.')
   if(k==='Belt'&&s.belt)sound.speak('Seat belt fastened.')
   if(k==='Lock'){notify(s.locked?'Locked':'Unlocked');sound.chime(s.locked?'info':'ready')}
   if(k==='AutoPark'||k==='Backup'){
    const name=k==='Backup'?'Reversing Assistant':'Parking Assistant'
    notify(s.task?(s.remote?'Phone · ':'')+name+' · any pedal or steering stops it':name+' stopped')
    if(s.task){sound.speak(name+' active.');if(s.boot)sound.effect('startup',true)}
   }
   if(k==='Flap')notify('Charging flap  ·  '+(s.flap?'Open':'Closed'))
   if(k==='Plug')notify(s.plug?'Charging at 7.4 kW · shown 60× faster':'Cable unplugged')
   if(k==='Fold')notify('Rear seats  ·  '+(s.fold?'Folded':'Upright'))
   if(k==='Package')notify('M Driver’s Package  ·  '+(s.package?'305 km/h':'250 km/h'))
   if(k==='LaneAssist')notify('Lane departure warning  ·  '+(s.laneAssist?'On':'Off'))
   if(/^(Seat|Right)(Heat|Vent)$/.test(k)){const n=s[k[0].toLowerCase()+k.slice(1)];notify((k[0]==='S'?'Driver':'Passenger')+' seat '+(k.endsWith('Heat')?'heating':'ventilation')+'  ·  '+(n||'Off'))}
   if(k==='Reading')notify('Reading lights  ·  '+(s.reading[0]?'On':'Off'))
   if(k==='ReadingLeft'||k==='ReadingRight')notify((k==='ReadingLeft'?'Left':'Right')+' reading light  ·  '+(s.reading[+(k==='ReadingRight')]?'On':'Off'))
   if(k==='Glove')notify('Glovebox  ·  '+(s.glove?'Open':'Closed'))
   if(k==='Blind')notify('Roof blind  ·  '+(s.blind?'Closing':'Opening'))
   if(k==='SeatReset')notify('Seats  ·  Standard position')
   const moved=k.match(/^(Driver|Passenger)(\w+)[+-]$/)
   if(moved)notify(moved[1]+' seat  ·  '+seatNames[moved[2]]+'  '+Math.round(s.seats[moved[1]][moved[2]]*100)+'%')
   if(k==='WheelHeat')notify('Steering wheel heating  ·  '+(s.wheelHeat?'On':'Off'))
   if(k==='Traffic')notify('Traffic · '+(s.traffic.length?s.traffic.length/2+' each way':'Off'))
   if(k==='Mode'||k==='Track'||k==='Hybrid'||k==='M1'||k==='M2'){
    notify(modes[s.mode]+'  ·  '+power[s.hybrid])
    if(k==='M1'||k==='M2')sound.speak(k+' preset active.')
    else if(k==='Mode'||k==='Track')sound.speak(modes[s.mode]+' mode active.')
   }
   if(k==='Max'||k==='RearHeat'||k.startsWith('Fan'))notify(k==='RearHeat'?'Rear defrost  ·  '+(s.rearHeat?'On':'Off'):'Fan  ·  '+s.fan)
   if(k==='MirrorReset')notify('Mirrors centred')
   if(k==='ChildLock')notify('Rear child lock  ·  '+(s.childLock?'On':'Off'))
   if(k==='Fog')notify('Rear fog light  ·  '+(s.fog?'On':'Off'))
   if(['MirrorSide','MirrorL','MirrorR'].includes(k))notify(s.mirrorSide?'Right mirror':'Left mirror')
   if(k==='High')notify(s.high?'High beam':'Low beam')
   if(k==='Lights')notify('Headlights  ·  '+dash.lights[s.lights])
   if(k==='Wiper')notify('Wipers  ·  '+dash.wipers[s.wiper])
   if(k.startsWith('Save'))notify(save(s)?'Saved M'+k.at(-1):'Saved for this session only · storage unavailable')
   if(k in settings)notify(k+'  ·  '+settings[k][s[field(k)]])
   if(['D','M','R','N'].includes(k)&&inside()&&shot!=='Driver')go('Driver')
  }
  lastKey=k;pressTime=s.time+.17
  ui()
 }
 let hearing=false,online=false,mic,deadline=0
 // Run one spoken sentence with the same actions the buttons use.
 function carry(text){
  const reply=answer(text,s)
  if(reply){notify(reply);sound.speak(reply,'info',true);return}
  const keys=understand(text,s)
  if(!keys){notify('Not understood: '+text);sound.speak('Sorry, I did not understand.');return}
  if(!keys.length){notify('Already done: '+text);sound.speak('That is already done.');return}
  // Anything the action itself says replaces this short confirmation.
  sound.speak('Okay.','info',true)
  for(const k of keys)act(k)
  if(keys.length>1)notify('“'+text+'”')
 }
 const name=/\b(?:bmw|b m w)\b/
 function release(){if(!$('wake').checked&&performance.now()>=deadline&&mic){mic.then(stop=>stop(),()=>{});mic=null}}
 function listenFor(message){deadline=performance.now()+9000;notify(message);setTimeout(release,9100)}
 function heard(text){
  const waiting=performance.now()<deadline
  if(!text||paused||!waiting&&!($('wake').checked&&name.test(text)))return
  const said=text.split(name).pop().trim()
  if(!said){sound.speak('Yes?','info',true);return listenFor('Yes? I am listening…')}
  // A single unknown word is usually noise, so keep listening.
  if(!said.includes(' ')&&!answer(said,s)&&!understand(said,s))return
  deadline=0;carry(said);release()
 }
 const openMic=()=>mic??=microphone(heard,text=>{if(performance.now()<deadline)notify('“'+text+'”')},()=>sound.speaking()).catch(error=>{mic=null;throw error})
 const refused=error=>error.name==='NotAllowedError'?'Allow the microphone to use voice commands':error.name==='NotFoundError'?'No microphone found':''
 $('wake').onchange=()=>{
  if(!$('wake').checked)return release()
  openMic().then(()=>notify('Say “Hey BMW, open the glovebox”'),error=>{$('wake').checked=false;notify(refused(error)||error.message)})
 }
 async function hear(){
  if(hearing)return
  hearing=true;notify('Starting voice control…')
  try{
   await openMic();sound.chime();listenFor('Listening… try “open the glovebox” or “move my seat back”')
  }catch(error){
   if(refused(error))notify(refused(error))
   else try{
    // Without the launcher only the browser's own recogniser is left.
    notify('Listening…')
    carry(await listen(()=>online||=window.confirm('This browser sends your voice to its online speech service to understand it. Continue?')))
   }catch(error){notify(error.message)}
  }finally{hearing=false}
 }
 const seatNames={Reach:'Position',Height:'Height',Back:'Backrest',Tilt:'Cushion tilt',Thigh:'Thigh support',Width:'Side support',Lumbar:'Lumbar'}
 const longKeys=['M1','M2','Mode','Down']
 let pending,timeout
 function clearPress(){clearTimeout(timeout);pending=null}
 function begin(k){
  clearPress();pending=k
  timeout=setTimeout(()=>{
   clearPress()
   if(k==='Mode'&&s.mode===2)return act('Mode')
   act(k==='Mode'?'Track':k==='Down'?'Boost':'Save'+k[1])
  },k==='Down'?1001:2000)
 }
 function finish(k){
  if(pending!==k)return
  clearPress();act(k)
 }
 const buttons={}
 for(const [title,items] of [
  ['Vehicle',{'Start':'Start / Stop',Belt:'Seat belt',Park:'Parking brake',P:'P',R:'R',N:'N',D:'D',M:'M',Down:'−',Up:'+',Road:'Back to road · Backspace',Exit:'Exit seat'}],
  ['Driver assistance',{Voice:'Voice command · O',AutoPark:'Auto park',Backup:'Reversing assist',LaneAssist:'Lane departure',Pilot:'Driving Assistant · T',Cruise:'Adaptive cruise',Guidance:'Lane guidance',Slower:'−5',Faster:'+5',Gap:'Gap',Traffic:'Traffic'}],
  ['M setup',{Setup:'Setup',Mode:'M Mode',...Object.fromEntries(Object.keys(settings).map(k=>[k,k])),Package:'M Driver’s Package',Cold:'Cold start',Boost:'Boost / cancel',M1:'M1',M2:'M2',Save1:'Save M1',Save2:'Save M2'}],
  ['Switches',{Lights:'Lights',High:'High beam',Wiper:'Wipers',Horn:'Horn',Left:'◀',Hazard:'Hazards',Right:'▶'}],
  ['Cabin',{Cool:'−',Warm:'Temperature +',Fan:'Fan',Color:'Ambient',Dim:'Brightness',Home:'Home',Prev:'‹',Select:'iDrive',Next:'›'}],
  ['Comfort',{SeatHeat:'Seat heat',SeatVent:'Seat vent',RightHeat:'Passenger heat',RightVent:'Passenger vent',WheelHeat:'Wheel heat',SeatReset:'Reset seats'}],
  ...['Driver','Passenger'].map(id=>[id+' seat',Object.fromEntries(Object.entries({Reach:['Forward','Backward'],Height:['Up','Down'],Back:['Recline','Upright'],Tilt:['Tilt up','Tilt down'],Thigh:['Thigh +','Thigh −'],Width:['Sides tighter','Sides looser'],Lumbar:['Lumbar +','Lumbar −']}).flatMap(([k,[more,less]])=>[[id+k+'+',more],[id+k+'-',less]]))]),
  ['Access and charging',{Lock:'Lock',Refuel:'Refuel',Repair:'Repair car',Flap:'Charging flap',Plug:'Charging cable',Fold:'Fold rear seats',Glove:'Glovebox',Blind:'Roof blind',Reading:'Reading lights'}],
  ['Windows',Object.fromEntries(doors.slice(0,4).map(k=>['Window'+k,k.replace(/(Left|Right)/,' $1')]))],
  ['Body',Object.fromEntries([...doors,'StopAll'].map(k=>[k,k==='StopAll'?'Close all':k.replace(/(Left|Right)/,' $1')]))]
 ]){
  add($('panel'),'h3',title)
  const row=add($('panel'),'div','');row.className='row'
  for(const [k,text] of Object.entries(items)){
   const b=buttons[k]=add(row,'button',text)
   if(k==='Horn')b.setAttribute('data-hold','horn')
   else if(longKeys.includes(k)){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);begin(k)}
    b.onpointerup=()=>finish(k)
    b.onpointercancel=clearPress
    b.onclick=e=>{if(!e.detail)act(k)}
   }else b.onclick=()=>act(k)
  }
 }
 function pressedPanel(){$('controls').setAttribute('aria-expanded',String(!$('panel').hidden))}
 $('controls').onclick=()=>{$('panel').hidden=!$('panel').hidden;pressedPanel()}
 $('hold').onclick=()=>act('Hold')
 $('guide').onclick=()=>act(action)
 $('look').onclick=lookInside;$('step').onclick=change
 const panelNames={FrontLeft:'door',FrontRight:'passenger door',RearLeft:'rear left door',RearRight:'rear right door',Hood:'bonnet',Trunk:'boot'}
 // 'Fasten seat belt   ·   B' becomes the words and a drawn key. Built only when it changes, so a click never loses its button.
 function label(b,text){
  if(b.dataset.text===text)return
  b.dataset.text=text;const [words,key]=text.split('   ·   ');b.replaceChildren();add(b,'span',words);if(key)add(b,'kbd',key)
 }
 function ui(){
  const clean=$('immersive').checked&&s.ready&&s.seated&&s.gear!=='P'&&!s.park&&!hold&&inside()
  if(clean&&!document.body.classList.contains('immersive'))notify('I   ·   Show controls     /     Esc   ·   Settings')
  document.body.classList.toggle('immersive',clean)
  $('speed').textContent=speed(s)
  document.body.classList.toggle('foot',!inside());document.body.classList.toggle('touch',$('touch').checked)
  for(const b of $('gears').children){const k=b.dataset.gear,on=k===s.gear||k==='D'&&s.gear==='M';b.classList.toggle('on',on);if(k==='D')b.textContent=on?gear(s):'D'}
  $('state').textContent=s.boot?'Starting':s.ready?(s.ice?'V8 · ':'Electric · ')+modes[s.mode]:'Off';$('state').dataset.drive=s.ready?s.ice?'v8':'ev':''
  $('parked').classList.toggle('on',s.park);$('held').classList.toggle('on',hold)
  $('systems').textContent=s.ready?[cue(s),driveStatus(s)].filter(Boolean).join('  |  '):''
  $('timer').hidden=s.trip<50;$('trip').textContent=(s.trip/1000).toFixed(1);$('time').textContent=format(s.tripTime).split('.')[0];$('average').textContent=Math.round(s.trip/Math.max(1,s.tripTime)*3.6)
  let hint=''
  action=''
  if(s.damage.dead||s.damage.engine&&s.damage.hv){hint='Repair the car';action='Repair'}
  else if(s.fuel<=0&&(s.charge<.5||s.damage.hv)&&s.gear==='P'){hint=s.ready?'Switch off to refuel   ·   F':'Refuel · 60 l';action=s.ready?'Start':'Refuel'}
  else if(s.task){hint='Stop parking';action=s.task.dir<0?'Backup':'AutoPark'}
  else if(!s.seated&&s.locked){hint='Unlock the car';action='Lock'}
  else if(s.plug){hint='Charging '+Math.floor(s.charge)+'%  ·  Unplug';action='Plug'}
  else if(!s.seated){
   if(!s.panels.FrontLeft){hint='Open driver’s door';action='FrontLeft'}
   else {hint='Click the driver’s seat or enter here';action='Enter'}
  }else if(!shut(s)){
   // One after the other, the driver's own door first. Nothing to do while the last one swings shut.
   const open=doors.find(k=>s.panels[k]);if(open){hint='Close the '+panelNames[open];action=open}
  }
  else if(!s.belt){hint='Fasten seat belt   ·   B';action='Belt'}
  else if(s.boot){hint='Starting M Hybrid…'}
  else if(!s.ready){
   if(!input.brake){hint='Hold brake   ·   S';action='Hold'}
   else {hint='Start / Stop   ·   F';action='Start'}
  }else if(s.gear==='P'||s.gear==='N'){
   if(!input.brake){hint='Hold brake to shift   ·   S';action='Hold'}
   else {hint='Select Drive   ·   G';action='D'}
  }else if(s.park){
   if(!input.brake){hint='Hold brake   ·   S';action='Hold'}
   else{hint='Release parking brake   ·   Space';action='Park'}
  }else if(s.offRoute||s.dig>.4){hint=(s.dig>.4?'Stuck  ·  gentle throttle or back to road':'Back to road')+'   ·   Backspace';action='Road'}
  else if(hold){hint='Release brake';action='Hold'}
  // At a stop the car gets what the stop is for.
  const serves=s.gear==='P'&&stops[s.stop]?.serves
  if(serves==='Refuel'&&s.fuel<59){hint=s.ready?'Switch off to refuel   ·   F':'Refuel · 60 l';action=s.ready?'Start':'Refuel'}
  if(serves==='Repair'&&broken(s).length){hint='Repair the car';action='Repair'}
  if(s.washing)hint='Washing the car…',action=''
  const inviting=!tale&&(visit||nearRoom());$('look').hidden=!inviting;if(inviting)label($('look'),visit?'Back to the car   ·   Enter':ownHouse()?'Go inside your home   ·   Enter':'Look inside the '+rooms[inviting].title+'   ·   Enter')
  const seat=visit?'':outside()?s.task?'':'Get in':inside()&&shot!=='Driver'?'Back to the driver’s seat':stuck()&&speed(s)<2||s.gear==='P'&&!s.ready&&!s.boot?'Get out':''
  $('step').hidden=!seat;if(seat)label($('step'),seat+'   ·   C')
  if(visit)hint=''
  if(tale){const q=tale.part;if(q.touch&&!tale.busy&&tale.far<near){hint=q.press+'   ·   Enter';action='Story'}
   label($('skip'),movie.on?'Skip   ·   Space':'Skip to the car')}
  $('skip').hidden=!tale||!movie.on&&!visit;$('goal').hidden=!tale?.goal||movie.on;$('goal').textContent=tale?.goal||''
  $('guide').hidden=!hint;label($('guide'),hint);$('guide').disabled=!action
  if(!$('panel').hidden){
   const active={Reading:s.reading.some(Boolean),AutoPark:s.task?.dir>0,Backup:s.task?.dir<0,LaneAssist:s.laneAssist,Package:s.package,SeatHeat:s.seatHeat,SeatVent:s.seatVent,RightHeat:s.rightHeat,RightVent:s.rightVent,WheelHeat:s.wheelHeat,Lock:s.locked,Flap:s.flap,Plug:s.plug,Fold:s.fold,Glove:s.glove,Blind:s.blind,Pilot:s.pilot,Cruise:s.cruise,Guidance:s.guidance,Traffic:s.traffic.length,...s.panels,Belt:s.belt,Park:s.park,Start:s.ready,Left:s.signal===1,Right:s.signal===2,Hazard:s.signal===3,Lights:lit(s),Wiper:s.wiper,[s.gear]:true}
   doors.slice(0,4).forEach((k,i)=>active['Window'+k]=s.windows[i])
   for(const [k,b] of Object.entries(buttons))pressed(b,active[k])
   for(const k in settings)buttons[k].textContent=k+' · '+settings[k][s[field(k)]]
   pressed(buttons.Cold,s.cold);pressed(buttons.Boost,s.boost)
   for(const [k,n] of [['SeatHeat',s.seatHeat],['SeatVent',s.seatVent],['RightHeat',s.rightHeat],['RightVent',s.rightVent]])buttons[k].textContent=(k[0]==='S'?'Seat ':'Passenger ')+(k.endsWith('Heat')?'heat':'vent')+(n?' '+n:'')
   buttons.Lock.textContent=s.locked?'Unlock':'Lock'
   buttons.Mode.textContent=modes[s.mode]
   buttons.Cruise.textContent='ACC '+s.target+' km/h'
   buttons.Gap.textContent='Gap '+(s.gap+1)
   buttons.Traffic.textContent='Traffic · '+(s.traffic.length?s.traffic.length/2+' each way':'Off')
   buttons.Warm.textContent=s.temp+' °C +';buttons.Fan.textContent='Fan '+s.fan
  }
 }
 $('touch').checked=matchMedia('(pointer:coarse)').matches
 const keys={KeyT:'Pilot',Backspace:'Road',KeyU:'Cruise',KeyJ:'Guidance',BracketLeft:'Slower',BracketRight:'Faster',KeyY:'Traffic',KeyO:'Voice',KeyM:'Mode',KeyB:'Belt',KeyF:'Start',KeyG:'D',KeyR:'R',KeyN:'N',KeyP:'P',KeyQ:'Down',KeyE:'Up',KeyZ:'Left',KeyX:'Right',KeyK:'High',KeyL:'Lights',KeyV:'Wiper',Space:'Park',Digit1:'M1',Digit2:'M2'}
 $('reveal').onclick=()=>{$('immersive').checked=!$('immersive').checked;ui()}
 const continuous={ShiftLeft:'gentle',ShiftRight:'gentle',KeyW:'gas',KeyS:'brake',KeyA:'left',KeyD:'right',KeyH:'horn'}
 addEventListener('keydown',e=>{
  if(paused||e.altKey||e.ctrlKey||e.metaKey)return
  const k=e.code
  if(movie.on&&k!=='Escape'){e.preventDefault();if(k==='Space'&&!e.repeat)movie.skip();return}
  if(k==='KeyI'&&!e.repeat){$('reveal').onclick();return}
  if(k==='Escape'){e.preventDefault();if(!e.repeat)pause(true);return}
  if(e.target.tagName==='SELECT'&&k==='Space')return
  if(k==='Enter'&&tale&&visit&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)useThing();return}
  if(k==='Enter'&&!$('look').hidden&&!['BUTTON','SELECT','INPUT'].includes(e.target.tagName)){e.preventDefault();if(!e.repeat)lookInside();return}
  if(!keys[k]&&!continuous[k]&&k!=='KeyC'||visit&&!continuous[k])return
  e.preventDefault();if(e.repeat)return
  sound.unlock()
  if(continuous[k]){manual(continuous[k]);held.add(continuous[k])}
  else if(k==='KeyC')change()
  else if(longKeys.includes(keys[k]))begin(keys[k])
  else act(keys[k])
 })
 function releaseHorn(){if(!heldDown('horn'))sound.effect('horn',false)}
 function releasePointer(e){if(pointers.delete(e.pointerId))releaseHorn()}
 addEventListener('keyup',e=>{
  held.delete(continuous[e.code])
  if(e.code==='KeyH')releaseHorn()
  if(keys[e.code])finish(keys[e.code])
 })
 function clearInput(){clearPress();held.clear();pointers.clear();releaseHorn();drag=null;readInput()}
 addEventListener('blur',()=>{clearInput();if((s.ready||movie.on)&&!paused)pause(true)})
 for(const b of Array.from(document.querySelectorAll('[data-hold]'))){
  b.onpointerdown=e=>{sound.unlock();b.setPointerCapture(e.pointerId);manual(b.dataset.hold);pointers.set(e.pointerId,b.dataset.hold);pressed(b,true)}
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{releasePointer(e);pressed(b,false)}
 }
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 function pick(e,switchOnly=false){
  if(visit)return []
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
  if(inside()){
   for(const h of ray.intersectObjects(dash.targets,true)){
    let o=h.object
    while(o&&!o.userData.action)o=o.parent
    if(!o)continue
    if(o.userData.rear&&s.childLock)return ['Locked']
    const k=o.userData.action
    if(k==='Horn'&&h.point.distanceTo(o.getWorldPosition(V()))>.082)continue
    return [k,h.uv]
   }
  }
  // Only what is not behind something else can be touched.
  const first=ray.intersectObject(car).find(h=>!h.object.material.transparent&&h.object.visible)
  if(outside())for(const h of ray.intersectObjects(dash.targets,true)){const k=h.object.userData.action;if(k&&h.distance<1.7&&h.distance<(first?.distance??99)+.03)return [k,h.uv]}
  if(switchOnly||!first)return []
  let o=first.object
  while(o&&o.parent!==car)o=o.parent
  return [o?.name,null,inside()?o?.name==='Hood'?'Hood':touched(car.worldToLocal(first.point.clone())):'',first.distance]
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0||movie.on)return
  sound.unlock();canvas.setPointerCapture(e.pointerId)
  const [k]=pick(e,true)
  if(['Horn','Gas','Brake'].includes(k)){manual(k.toLowerCase());pointers.set(e.pointerId,k.toLowerCase());return}
  if(longKeys.includes(k))begin(k)
  if(/^Window.*(Up|Down)$/.test(k))act(k)
  drag={start:performance.now(),key:k,x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId}
 }
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  drag.moved ||= Math.hypot(x,y)>5
  if(!drag.moved)return
  if(longKeys.includes(drag.key))clearPress()
  if(drag.key==='P'||drag.key?.startsWith('Window'))return
  if(drag.key==='Play'){
   if(Math.abs(y)>12){act(y<0?'Louder':'Quieter');drag.y=e.clientY}
   return
  }
  if(drag.key==='Select'){
   if(Math.abs(x)>18){act(x>0?'Next':'Prev');drag.x=e.clientX}
   return
  }
  yaw=drag.yaw-x*.005;walk=null
  pitch=T.MathUtils.clamp(drag.pitch-y*.005,-1.29,1.32)
 }
 canvas.onpointerup=e=>{
  releasePointer(e)
  if(!drag||e.pointerId!==drag.id)return
  if(drag.key==='P'&&drag.moved){
   const dy=e.clientY-drag.y;drag=null
   if(Math.abs(dy)>12)act(dy>0?'D':'R')
   return
  }
  const moved=drag.moved,key=drag.key,held=performance.now()-drag.start;drag=null
  // A tap runs the window all the way. Holding the switch stops it on release.
  if(key?.startsWith('Window')){if(held>350)act(key.replace(/Up$|Down$/,'Stop'));return}
  if(longKeys.includes(key)){finish(key);return}
  if(moved)return
  const [k,uv,spot,far]=pick(e)
  if(visit)return
  if(inside()){
   // An open door is pulled shut.
   if(doors.indexOf(k)<4&&s.panels[k])return act(k)
   // The parked driver first leans over to the screen, the next touch works it.
   if(k==='Touch'&&shot==='Driver'&&s.gear==='P')return go('Display')
   if(spot==='Hood'){if(s.gear!=='P'||s.ready||s.boot)return notify('Park and switch off first');s.belt=s.seated=false;stand('Hood');if(!s.panels.Hood)act('Hood');return}
   if(spot){if(spot!==shot)notify(spots[spot]);return go(spot===shot?'Driver':spot)}
  }else{
   if(k==='Driver'||k==='Steering')return change()
   if(k==='Passenger'||k==='Bench'){const open=k==='Passenger'?s.panels.FrontRight:s.panels.RearLeft||s.panels.RearRight;return open?go(k==='Bench'?'Rear':k):notify('Open the door first')}
   // Too far for the hand: walk there.
   if(beside[k]&&far>2.3)stand(k,true)
  }
  if(k?.endsWith('Switch')&&s.opening.FrontLeft<.5)return
  if(k==='SeatSwitch'){
   const x=uv.x-.5,y=uv.y-.5
   return act(Math.abs(x)>Math.abs(y)?'DriverReach'+(x<0?'+':'-'):'DriverHeight'+(y>0?'+':'-'))
  }
  if(k==='BackSwitch')return act('DriverBack'+(uv.x<.5?'-':'+'))
  if(k==='Locked')notify('Rear child lock is on')
  if(doors.includes(k)||buttons[k]||k?.startsWith('Mirror')||k?.startsWith('Reading')||k?.startsWith('Open')||k?.startsWith('Back')||['Touch','Setup','Hold','Play','Louder','Quieter','Max','RearHeat','FanDown','FanUp','Set','Fog','ChildLock'].includes(k))act(k,uv)
 }
 canvas.onlostpointercapture=releasePointer
 canvas.onpointercancel=e=>{clearPress();releasePointer(e);drag=null}
 canvas.onwheel=e=>{
  if(!inside())return
  const [k]=pick(e,true)
  if(k==='Select')act(e.deltaY>0?'Next':'Prev')
  if(k==='Play')act(e.deltaY>0?'Quieter':'Louder')
 }
 canvas.ondblclick=()=>{if(visit)return;if(outside())face([0,.9,0],1);else yaw=pitch=0}
 let musicUrl,playing=false
 function pause(on){
  paused=on;clearInput()
  if(on){
   playing=!music.paused;music.pause()
   mark()
   $('settings').showModal()
  }else{
   $('settings').close()
   if(playing)music.play().catch(()=>{})
  }
  sound.pause(on)
 }
 $('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false)
 $('settings').oncancel=e=>{e.preventDefault();pause(false)}
 $('reset').onclick=async()=>{
  sound.effect('startup',false)
  screens=0;Object.assign(s,initial(),{package:s.package,personal:s.personal,driftBest:s.driftBest,motion:s.motion,fragile:s.fragile,law:s.law,presets:s.presets,hour:s.hour,realTime:s.realTime,weather:s.weather,autoWeather:s.autoWeather,sky:s.sky,wet:s.wet,pool:s.pool,snow:s.snow});company();dropStory()
  hold=false;pressed($('hold'),false);dash.menu('Home');arrive();pause(false)
 }
 // Time and weather buttons. The picture behind the settings follows at once, the weather needs a few seconds of driving.
 const names={RealTime:'Real time',AutoWeather:'Auto'}
 function mark(){
  const times=hours(s.day)
  pressed($('motion'),s.motion);$('hour').value=s.hour;$('fragile').checked=s.fragile;$('rules').checked=s.law.on;$('clock').textContent=clock(s)
  for(const b of $('settings').querySelectorAll('[data-sky]')){const k=b.dataset.sky;pressed(b,k==='RealTime'?s.realTime:k==='AutoWeather'?s.autoWeather:k in times?!s.realTime&&Math.abs(s.hour-times[k])<.02:s.weather===k)}
 }
 function preview(){
  mark()
  climate(s,0);const l=track.update(s,false,false,0);renderer.toneMappingExposure=l.exposure;cabinLight();renderer.render(scene,camera);mark()
 }
 for(const [row,list] of [['times',[...Object.keys(hours(s.day)),'RealTime']],['skies',[...Object.keys(kinds),'AutoWeather']]])for(const k of list){
  const b=add($(row),'button',names[k]||k);b.dataset.sky=k;b.onclick=()=>{command(s,k);preview()}
 }
 $('hour').oninput=()=>{s.hour=+$('hour').value;s.realTime=false;preview()}
 $('fragile').onchange=()=>{s.fragile=$('fragile').checked}
 $('rules').onchange=()=>{s.law.on=$('rules').checked}
 $('repair').onclick=()=>{act('Repair');pause(false)}
 $('motion').onclick=()=>{command(s,'motion');mark()}
 $('quality').onchange=()=>{
  scale=1;resize();period=frames=0
  shadows();remember({quality:$('quality').value})
 }
 $('fps').onchange=()=>{period=frames=0;remember({fps:$('fps').value})}
 $('detail').onchange=()=>{
  allow();shadows();remember({detail:$('detail').value})
  if((small??false)!==(($('detail').value==='auto'?fit:$('detail').value)==='light'))notify('The other set of models comes with the next start',5000)
 }
 // Draws the real picture a few times and waits for the graphics chip, to see what this computer can do.
 function test(){
  const dot=new Uint8Array(4),times=[]
  for(let i=0;i<9;i++){const t=performance.now();renderer.setRenderTarget(null);renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dot);times.push(performance.now()-t)}
  fit=judge(times.sort((a,b)=>a-b)[4],navigator.deviceMemory);remember({chip,fit});allow();shadows();measured()
 }
 function shadows(){
  const resolution=$('quality').value==='max'?4096:lean(1)?1024:2048
  scene.traverse(o=>{
   if(!o.isDirectionalLight||!o.castShadow||o.shadow.mapSize.x===resolution)return
   o.shadow.mapSize.setScalar(resolution);o.shadow.map?.dispose();o.shadow.map=null;renderer.shadowMap.needsUpdate=true
  })
 }
 $('leather').onchange=()=>mats.Leather.color.set($('leather').value)
 if(!sound.available)add($('levels'),'p','No recordings included. Reverse chime & voice assistant still work.')
 for(const [k,title] of Object.entries({motor:'Powertrain',air:'Road & reverse',weather:'Weather',world:'Traffic & places',horn:'Horn',voice:'Voice assistant',film:'Story music'})){
  if(!(k in sound.volume))continue
  const label=add($('levels'),'label',title),slider=add(label,'input','')
  slider.type='range';slider.value=sound.volume[k]*100;slider.oninput=()=>sound.volume[k]=slider.value/100
 }
 const voiceToggle=$('voice');if(voiceToggle)voiceToggle.onchange=()=>sound.setVoiceEnabled(voiceToggle.checked)
 $('file').onchange=()=>{
  const f=$('file').files[0];if(!f)return
  if(musicUrl)URL.revokeObjectURL(musicUrl)
  music.src=musicUrl=URL.createObjectURL(f);playing=true
 }
 const blurEl=$('speedBlur')
 function speedBlur(){
  if(!blurEl)return
  const kmh=Math.abs(s.v)*3.6
  const strength=lean(1)?0:T.MathUtils.clamp((kmh-45)/140,0,1)
  // Even a blur of nothing makes the browser copy the whole picture.
  blurEl.hidden=!strength;if(!strength)return
  blurEl.style.opacity=strength*.55
  blurEl.style.backdropFilter=`blur(${(strength*2.2).toFixed(2)}px)`
  blurEl.style.webkitBackdropFilter=blurEl.style.backdropFilter
 }
 // Sound, messages, the dazed view and the report after a crash
 let struck=0,told=null,wasOff=false,state=s.damage
 function aftermath(dt){
  const D=s.damage,since=s.time+elapsed-(D.report?.start??0),fainted=D.faint>0||D.out
  if(D!==state){state=D;struck=0;told=null;wasOff=false;$('report').hidden=true}
  // First the airbags, then the view blurs and darkens. Whoever passed out sees the cabin again after a few seconds.
  const dark=inside()?D.daze*T.MathUtils.smoothstep(since,.45,1.7)*(D.out?1-.7*T.MathUtils.smoothstep(since,5,8):1):0
  if(D.count>struck){const hit=D.hits.at(-1);struck=D.count;sound.crash(hit.force,hit.seed,inside(),/shattered|cracked|light/.test(D.news.join()))}
  if(D.off!==wasOff){wasOff=D.off;if(D.off){sound.bang(inside());if(D.daze>.5)sound.ring(4+D.faint)}}
  $('daze').style.opacity=dark*(fainted?.85:.4)
  $('daze').style.backdropFilter=dark>.02?`blur(${(dark*7).toFixed(1)}px)`:'none'
  if(D.news.length){const text=D.news.splice(0).slice(-3).join('  ·  ');notify(text)}
  if(s.law.news.length){notify(s.law.news.splice(0).slice(-2).join('     '),4200);sound.chime('info')}
  const r=D.report
  if(r&&told!==r.start&&r.force>3.3&&s.time-r.last>(D.out?3:1.2)&&(!D.faint||D.out)&&(speed(s)<4||s.time-r.last>5)){
   told=r.start
   $('report').querySelector('h3').textContent=D.dead?'The car is a write-off':D.off?'Hard crash':'Crash'
   $('facts').textContent=`${Math.round(r.speed*3.6)} km/h into a ${r.what} · speed changed by ${Math.round(r.change*3.6)} km/h · about ${Math.round(r.g)} g`+(D.out?' · you passed out':'')+(D.off?' · SOS shown on the screen, not sent':'')
   $('broken').replaceChildren(...broken(s).map(text=>{const li=document.createElement('li');li.textContent=text;return li}))
   $('onward').hidden=D.out||D.dead||D.engine&&D.hv;$('report').hidden=false
  }
 }
 $('inspect').onclick=()=>{
  const D=s.damage;stand(['front','rear','left','right'].reduce((a,b)=>D[b]>D[a]?b:a))
 }
 $('onward').onclick=()=>{$('report').hidden=true;canvas.focus()}
 $('mend').onclick=()=>{$('report').hidden=true;act('Repair')}
 $('again').onclick=()=>{$('report').hidden=true;$('reset').onclick()}
 let last,elapsed=0,refresh=0,frames=0,period=0,wasReady=s.ready,wasLaunch=0,screens=0,warned=false,parking=false,swept=0,dull=0,drawn=0,still=0
 // A window nobody sees is silent; its pictures stop by themselves.
 document.addEventListener('visibilitychange',()=>{period=frames=0;sound.pause(paused||document.hidden)})
 function renderFrame(now){
  if(last!==undefined&&!due(now-last,limit())){requestAnimationFrame(renderFrame);return}
  try{frame(now)}catch(error){
   if(!gpu)throw error
   console.error(error)
   location.hash=here;location.reload()
  }
 }
 function frame(now){
  const frameTime=(now-(last??now))/1000,dt=Math.min(.1,frameTime);last=now
  if(!paused){
   const pace=slow>0?slow>.4?.13:1-.87*slow/.4:1;slow-=dt
   readInput();elapsed+=dt*pace
   // Hard crashes play slowly while the airbags open.
   if(Object.keys(s.damage.bags).length&&s.damage.bagTime!==slowed&&s.time-s.damage.bagTime<.1){slowed=s.damage.bagTime;slow=2.2}
   while(elapsed>=tick){step(s,input);elapsed-=tick}
   if(s.recordChanged){
    s.recordChanged=false
    if(!save(s))notify('Records are session only · storage unavailable')
   }
   // From outside the shell alone casts the car's shadow, and a closed bonnet hides the engine.
   if(hidden.cabin!==inside()){hidden.cabin=inside();for(const o of hidden)o.castShadow=hidden.cabin}
   // A crash bends the body, and then its old shape must not hide anything.
   const mark=inside()&&!s.damage.report;if(marks.on!==mark){marks.on=mark;for(const m of marks)m.visible=mark}
   const away=outside()&&camera.position.distanceToSquared(rig.position)>90;if(tiny.away!==away){tiny.away=away;for(const [o,mask] of tiny)o.layers.mask=away?0:mask}
   chairs()
   extras.animate()
   if(s.departure&&!warned)sound.chime('warn')
   if(s.evading&&!warned)sound.speak('Evasion assist.','warn')
   warned=!!(s.departure||s.evading)
   if(parking&&!s.task&&s.gear==='P')sound.speak('Parking complete.')
   parking=!!s.task
   for(const o of engine)o.visible=s.opening.Hood>0||s.damage.hood
   track.recenter(s);
   const [bump,nod,sway]=!s.motion?[0,0,0]:s.jolt
   // In slow motion several pictures share one step of the physics, so the car moves on between steps.
   const ahead=slow>0?elapsed:0,co=Math.cos(s.yaw),si=Math.sin(s.yaw)
   rig.position.set(s.x-origin.x+(si*s.v+co*s.lateral)*ahead,s.y+.013+bump,s.z-origin.z+(co*s.v-si*s.lateral)*ahead)
   rig.rotation.set(nod-Math.atan(s.slope),s.yaw+s.yawRate*ahead,sway+Math.atan(s.bank),'YXZ')
   car.rotation.set((s.motion?s.pitch:0)+ruin.lean.pitch,0,(s.motion?s.roll:0)+ruin.lean.roll);car.position.y=ride+ruin.lean.y
   // `level` is the car's place without rolling over: somebody outside does not turn with it.
   level.position.copy(rig.position);level.quaternion.copy(rig.quaternion);level.updateMatrixWorld()
   const over=s.damage.flip;shade.visible=!over
   if(over){const c=Math.cos(over.turn),n=Math.sin(over.turn);rig.position.copy(level.localToWorld(V(n*.53,over.h-c*.53,0)));rig.rotateZ(over.turn)}
   // A bent bonnet or boot lid no longer latches.
   for(const p of parts)p.obj.quaternion.fromArray(p.sample.evaluate(Math.max(s.opening[p.id]||0,p.id==='Hood'&&s.damage.hood?.09+.75*lifted:p.id==='Trunk'&&s.damage.trunk?.05:0)))
   const sweep=dash.animate(s.time<pressTime?lastKey:'')
   lifted=T.MathUtils.damp(lifted,+(outside()&&s.damage.hood&&level.worldToLocal(camera.position.clone()).z>2),3,dt);ruin.update(dt*pace,s.time+elapsed,camera);aftermath(dt)
   if(s.ready&&!wasReady)sound.speak('BMW M5 ready. Have a great drive.','ready')
   wasReady=s.ready
   if(s.launch===1&&wasLaunch!==1)sound.speak('Launch control ready. Release brake to launch.','ready')
   wasLaunch=s.launch
   climate(s,dt);const worn=coat(s,s,s.v,dt,surfaces[s.surface].rough);weathering(s,dt)
   if(s.washing){worn.wet=1;worn.dust=Math.max(0,worn.dust-dt/12);worn.snow=Math.max(0,worn.snow-dt/8)}
   wanted()
   const eco=lean(3),l=track.update(scenery(),eco,$('quality').value==='max',dt,camera)
   renderer.toneMappingExposure=l.exposure
   if(tale&&!movie.on)errands(dt)
   if(movie.on&&!visit)movie.view(camera,dt);else if(!visit)position(dt)
   film(s,inside(),dt,l);{const splash=puffs(s,camera,dt);if(splash>.05)sound.cue('splash',splash)}air?.(s,l,dt,lean(4))
   // The water of the car wash runs down the windows like rain.
   const fall=s.rainfall;if(s.washing)s.rainfall=1;water?.update(s,sweep);s.rainfall=fall;s.swish=dt?Math.min(1,Math.abs(sweep-swept)/dt/2.5):0;swept=sweep
   if(s.clap){sound.thunder(inside());s.clap=false}
   sound.update(s,inside(),{...track.waters(s),...(outside()?{x:foot.x,z:foot.z,yaw}:{x:s.x,z:s.z,yaw:s.yaw+yaw,vx:Math.sin(s.yaw)*s.v,vz:Math.cos(s.yaw)*s.v})});knocks()
   refresh-=dt
   if(refresh<=0){
    refresh=lean(3)?1/15:1/24;ui()
    // Repainting the screens is costly. From outside a small, slow update is enough.
    if(inside()||s.time>=screens){screens=s.time+1;dash.displays(!inside()||shot==='Driver')}
   }
   exteriorReflections();cabinLight()
   speedBlur()
   dash.reflect(renderer,scene,rig,$('mirrors').checked,inside(),camera.position,lean(2)||still>1)
   // Around a parked car half the shadow pictures are enough.
   still=Math.abs(s.v)<.05?still+dt:0;renderer.shadowMap.autoUpdate=still<1||drawn%2===0
   const picture=()=>{if(visit){if(!movie.on)stride(dt);return room.draw(legs.ahead/2.4,legs.side/2.4,yaw,pitch,dt,movie.on?c=>movie.view(c,dt):tale?.part.lying?()=>{}:null,tread(dt))}renderer.render(scene,camera);if(inside())water?.draw(s,camera,(l.horizon[1]*l.exposure)**.45)}
   picture()
   if(++drawn===40&&!fit)test()
   if(frameTime<1){frames++;period+=frameTime}
   if(period>=2){
    const fps=frames/period,old=scale
    $('stats').textContent=(gpu?'WebGPU':'WebGL 2')+' · '+Math.round(fps)+' FPS · '+canvas.width+' × '+canvas.height
    // Spend more of the frame budget on fine labels when inspecting a parked cabin.
    const inspect=s.gear==='P'&&inside()
    scale=$('quality').value==='auto'?smart(scale,fps,limit(),inspect):1
    if(!movie.on&&drawn>200)saving.look(fps,limit())
    shadows()
    // A resized canvas is empty until it is drawn again.
    if(old!==scale){resize();picture()}
    dull=fps<25&&$('quality').value==='native'&&saving.level===4?dull+1:0
    if(dull===6&&!recall().told){remember({told:true});notify('Slow? Esc → Render quality → Smart makes the drive smoother, with a softer picture.',9000)}
    period=frames=0
   }
  }
  requestAnimationFrame(renderFrame)
 }
 // The first look: a few steps from the car, outside
 function arrive(){
  if(atHome){const p=fromLayby(laybys[0],driveway.x,driveway.z);Object.assign(s,{x:p.x,z:p.z,y:laybys[0].y,yaw:laybys[0].yaw+Math.PI/2,index:indexAt(p.z)})}
  track.recenter(s);level.position.set(s.x-origin.x,s.y,s.z-origin.z);level.rotation.set(0,s.yaw,0);level.updateMatrixWorld()
  want='';const p=level.localToWorld(V(3.7,0,4.3));Object.assign(foot,{x:p.x+origin.x,z:p.z+origin.z,y:s.y});go('Outside');glide=1;face([0,.7,.3],1)
 }
 if(!gpu&&location.hash.includes('webgpu'))notify('WebGPU unavailable · using WebGL 2')
 arrive();requestAnimationFrame(renderFrame)
 if(!atHome){$('status').hidden=true;enlist(['redstation']);return}
 // The curtain stays down until the house, the bridge and the rooms are there.
 $('status').textContent=way==='story'?'Your morning begins…':'The films begin…'
 await new Promise(done=>{inSight=done;enlist(['house','trees','bridge','rocks','signs'])})
 if(way==='story')try{await room.enter('house');belongs=belongings(room.scene)}catch(error){console.warn('The rooms could not be loaded',error)}
 for(let i=0;i<60&&!track.settled();i++)await new Promise(done=>setTimeout(done,100))
 $('status').hidden=true
 // Without its rooms the story goes from the first film straight to the car.
 tell(way==='films'?again:belongs?chapters:chapters.filter(q=>q.drive||q.film&&films[q.film].shots[0].space!=='room'))
}
 drive().catch(e=>{
 console.error(e)
 if(location.hash.includes('webgpu')){location.hash='';location.reload();return}
 $('status').textContent='Unable to load drive. '+e.message})
