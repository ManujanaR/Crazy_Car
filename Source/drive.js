import {city,course,length,closest,district,signals,lightColor} from './course.mjs'
import {cue,disengage,urbanTraffic} from './assist.mjs'
import {studioPass} from './studio.js'
import {finishes,paint} from './finishes.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {initial,step,tick,driveStatus,confirmation,command,doors,shut,gear,speed,power,modes,lit} from './physics.mjs'
import {circuit,canvasMap} from './track.js'
import {cockpit} from './cockpit.js'
import {settings,field} from './powertrain.mjs'
import {restore,save} from './storage.mjs'
import {audio} from './sound.js'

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
 return new T.WebGLRenderer({...options,canvas})
}
async function drive(){
 const renderer=await graphics(),canvas=renderer.domElement
 const gpu=!!renderer.isWebGPURenderer
 $('backend').textContent=(gpu?'Use WebGL 2':'Try WebGPU')+' · restarts session'
 $('backend').disabled=!gpu&&!navigator.gpu
 $('backend').onclick=()=>{
  location.hash=(city?'colombo':'circuit')+(gpu?'':'-webgpu');location.reload()
 }
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.02,1600),rig=new T.Group()
 const updateTrack=circuit(scene,!gpu)
 const stream=new Blob([Uint8Array.from(atob($('asset').textContent),ch=>ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))
 const gltf=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
 $('asset').remove()
 const car=gltf.scene
 scene.add(rig);rig.add(car)
 const shadow=canvasMap(256,512,c=>{
  c.filter='blur(20px)';c.fillRect(47,74,162,365)
  c.filter='blur(4px)'
  for(const x of [46,191])for(const y of [124,366])c.fillRect(x,y,18,27)
 })
 const shade=new T.Mesh(new T.PlaneGeometry(3,6),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.71,depthWrite:false}))
 shade.rotation.x=-Math.PI/2;shade.position.y=.022;rig.add(shade)
 const mats={}
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  o.castShadow=!m.transparent;o.receiveShadow=true
  mats[m.name]=m
  if(m.map)m.map.anisotropy=Math.min(8,gpu?renderer.getMaxAnisotropy():renderer.capabilities.getMaxAnisotropy())
  if(m.transparent)m.depthWrite=false
  if(m.name==='Glazing')m.opacity=.24
 })
 finishes(car)
 const changePaint=()=>paint(mats['Deep metallic blue'],$('paint').value)
 $('paint').onchange=changePaint;changePaint()
 mats.Leather.color.set($('leather').value||'#b40d21')
 const parts=gltf.animations.map(clip=>({id:clip.name,obj:car.getObjectByName(clip.name),sample:clip.tracks[0].createInterpolant()}))
 const s=initial(),sound=audio(),dash=cockpit(car,s,act),music=$('music')
 restore(s)
 $('switch').onclick=()=>{location.hash='';location.reload()}
 $('places').style.display=city?'flex':'none'
 $('credit').hidden=!city
 if(city){
  $('brand').querySelector('small').textContent='Colombo 2026'
  $('place').textContent='Colombo · Free drive'
  $('reset').textContent='Restart here'
 }
 // Keep tire contact patches on the road while the sprung body pitches and rolls.
 for(const o of [...car.children])if(/^(Wheel|Brake)[FR][LR]$/.test(o.name))rig.attach(o)
 // Layer 3 includes only safe vehicle surfaces for the mirror cameras.
 rig.traverse(o=>{
  if(!o.isMesh&&!o.isSprite)return
  o.layers.set(o.userData.parkingDisplay?2:1)
  if(o.userData.reflectInMirrors)o.layers.enable(3)
 })
 camera.layers.enable(1);camera.layers.enable(2)
 const probe=new T.CubeCamera(.12,1000,new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType}))
 const reflective=['Deep metallic blue','Glazing','Headlight lens','Tail glass'].map(k=>mats[k]).filter(Boolean)
 let weatherKey=''
 function exteriorReflections(){
  if(!renderer.isWebGLRenderer)return
  if(inside()){
   // A parked studio reflection must not remain on the glass out on the circuit.
   if(weatherKey){
    for(const m of reflective){m.envMap=null;m.needsUpdate=true}
    weatherKey=''
   }
   return
  }
  const key=[s.night,s.rain,s.dusk,shot==='Studio',Math.abs(s.v)<.1].join()
  const moved=probe.position.distanceToSquared(rig.position)
  if(key===weatherKey&&moved<($('quality').value==='eco'?90:36)**2)return
  weatherKey=key;probe.position.set(s.x,1.16,s.z)
  const automatic=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  try{probe.update(renderer,scene)}finally{renderer.shadowMap.autoUpdate=automatic}
  for(const m of reflective){
   if(!m.envMap){m.envMap=probe.renderTarget.texture;m.needsUpdate=true}
   m.envMapIntensity=shot==='Studio'?1.05:s.night?1.25:.94
  }
 }
 const held=new Set(),pointers=new Map(),input={}
 let hold=false,paused=false,shot='Exterior',yaw=0,pitch=0,distance=9.4,drag,lastKey,pressTime=0,action,noticeTimer
 const views={
  Exterior:null,Studio:null,Driver:[[.388,1.237,-.235],[.13,.589,1.18],54],
  Wheel:[[.398,1.14,-.046],[.395,.954,.368],48],
  Cockpit:[[0,1.215,-.62],[0,.887,.54],45],
  Seats:[[.57,1.182,.29],[-.22,.895,-.24],71],
  Door:[[.23,1.092,-.22],[.735,.897,.22],46],
  Console:[[.263,1.156,-.12],[.014,.769,.209],36],
  Display:[[.17,1.193,-.13],[.081,.974,.562],37],
  Passenger:[[-.389,1.246,-.204],[-.187,.967,.65],76],
  Rear:[[0,1.195,-1.004],[0,.83,.41],68],
  Chase:[[0,2.08,-7.6],[0,.68,2.8],48],Hood:[[.21,1.235,.97],[.21,1.02,7],64],
  Engine:[[1.12,2.96,3.6],[0,1.06,1.56],43],Trunk:[[-.69,1.72,-4.96],[0,.99,-2.29],43]
 }
 const detail=['Wheel','Cockpit','Seats','Door','Console','Display']
 const inside=()=>['Driver','Passenger','Rear',...detail].includes(shot)
 const add=(parent,tag,text)=>{const b=document.createElement(tag);b.textContent=text;parent.appendChild(b);return b}
 for(const name of Object.keys(views)){const opt=add($('camera'),'option',name);opt.value=name}
 const orbiting=()=>shot==='Exterior'||shot==='Studio'
 function view(id){
  if(id==='Studio'&&s.gear!=='P'){
   $('camera').value=shot;return notify('Select Park for the studio')
  }
  if(id==='Engine'||id==='Trunk'){
   const k=id==='Engine'?'Hood':'Trunk'
   if(s.gear!=='P')return notify('Select Park to inspect the car')
   if(!s.panels[k])act(k)
  }
  $('camera').value=shot=id;yaw=0;pitch=0;distance=id==='Studio'?8.1:9.4
  camera.fov=views[id]?.[2]||30;resize()
 }
 function position(){
  if(orbiting()){
   const a=.81+yaw+(s.seated?0:1.27*(s.opening.FrontLeft||0)),b=.155+pitch
   camera.position.set(distance*Math.sin(a)*Math.cos(b),.72+distance*Math.sin(b),distance*Math.cos(a)*Math.cos(b))
   rig.localToWorld(camera.position)
   camera.lookAt(s.x,.74,s.z)
  }else{
   const [eye,aim]=views[shot],parent=inside()?car:rig
   camera.position.copy(parent.localToWorld(V(...eye)))
   const target=V(...aim)
   if(shot==='Driver'&&s.motion){
    const road=T.MathUtils.smoothstep(Math.abs(s.v),0,12)
    target.y+=road*.344;target.x+=road*.189
   }
   camera.lookAt(parent.localToWorld(target))
   camera.rotateY(yaw);camera.rotateX(pitch)
  }
  camera.updateMatrixWorld()
 }
 let scale=1,photo
 function releasePhoto(){photo?.dispose();photo=null}
 function resize(){
  releasePhoto()
  camera.aspect=innerWidth/innerHeight
  camera.zoom=Math.min(1,camera.aspect/(inside()?1.21:1.58))
  camera.updateProjectionMatrix()
  const max=$('quality').value==='max',eco=$('quality').value==='eco'
  renderer.setPixelRatio(Math.min(max?Math.max(1.5,devicePixelRatio):devicePixelRatio,2,Math.sqrt((max?8400000:eco?1500000:4200000)/(innerWidth*innerHeight)))*scale)
  renderer.setSize(innerWidth,innerHeight)
 }
 addEventListener('resize',resize)
 $('camera').onchange=()=>{view($('camera').value);$('camera').value=shot;$('camera').blur()}
 function notify(message){
  clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=false
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2400)
 }
 function heldDown(key){return held.has(key)||Array.from(pointers.values()).includes(key)}
 function manual(key){
  if(key==='horn')sound.effect('horn',true)
  if(s.pilot&&['left','right','gas','brake'].includes(key)){
   disengage(s);s.steer=s.brake=s.gas=0
  }
 }
 function readInput(){
  input.gas=heldDown('gas')?(heldDown('gentle')?.65:1):0;input.brake=hold||heldDown('brake')
  input.manual=heldDown('left')||heldDown('right')
  input.steer=Number(heldDown('left'))-Number(heldDown('right'))
 }
 function act(k,uv){
  if(!k)return
  sound.unlock();readInput()
  if(['Setup','Touch','Prev','Next','Select','Home'].includes(k)){
   lastKey=k;pressTime=s.time+.16;dash.menu(k,uv);return
  }
  if(k==='Enter'){
   if(s.opening.FrontLeft<.72||!s.panels.FrontLeft)return notify('Open the driver’s door first')
   s.seated=true;s.welcome=s.time;dash.menu('Home');view('Driver');$('panel').hidden=true;pressedPanel()
  }else if(k==='Exit'){
   if(s.gear!=='P'||s.ready||s.boot)return notify('Park and switch off first')
   s.belt=false;s.seated=false;s.panels.FrontLeft=true;view('Exterior')
  }else if(k==='Hold'){hold=!hold;if(hold)manual('brake');pressed($('hold'),hold)}
  else if(k==='StopAll'){for(const id of doors)s.panels[id]=false}
  else if(k==='Play'){
   if(!music.src){pause(true);$('file').click();return}
   if(music.paused)music.play().catch(()=>notify('Choose a playable audio file'));else music.pause()
  }else if(k==='Quieter'||k==='Louder')music.volume=T.MathUtils.clamp(music.volume+(k==='Louder'?.1:-.1),0,1)
  else{
   if(k==='Pilot'&&!s.pilot&&(input.manual||input.gas||input.brake))return notify('Release the pedals and steering first')
   const prompt=confirmation(s,k)
   if(prompt&&!window.confirm(prompt))return
   const error=command(s,k,input.brake,!!prompt)
   if(error)return notify(error)
   if(k==='Start')sound.effect('startup',s.boot>0)
   if(k==='Traffic')notify('Traffic · '+(s.traffic.length||'Off'))
   if(k==='Mode'||k==='Track'||k==='Hybrid'||k==='M1'||k==='M2')notify(modes[s.mode]+'  ·  '+power[s.hybrid])
   if(k==='Max'||k==='RearHeat'||k.startsWith('Fan'))notify(k==='RearHeat'?'Rear defrost  ·  '+(s.rearHeat?'On':'Off'):'Fan  ·  '+s.fan)
   if(k==='MirrorSide')notify(s.mirrorSide?'Right mirror':'Left mirror')
   if(k==='High')notify(s.high?'High beam':'Low beam')
   if(k==='Lights')notify('Headlights  ·  '+dash.lights[s.lights])
   if(k==='Wiper')notify('Wipers  ·  '+dash.wipers[s.wiper])
   if(k.startsWith('Save'))notify(save(s)?'Saved M'+k.at(-1):'Saved for this session only · storage unavailable')
   if(k in settings)notify(k+'  ·  '+settings[k][s[field(k)]])
   if(['D','M','R','N'].includes(k)&&['Engine','Trunk','Studio',...detail].includes(shot))view('Driver')
  }
  lastKey=k;pressTime=s.time+.17
  ui()
 }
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
  ['Vehicle',{'Start':'Start / Stop',Belt:'Seat belt',Park:'Parking brake',P:'P',R:'R',N:'N',D:'D',M:'M',Down:'−',Up:'+',Exit:'Exit seat'}],
  ['Driver assistance',{Pilot:'Autopilot · T',Cruise:'Adaptive cruise',Guidance:'Lane guidance',Slower:'−5',Faster:'+5',Gap:'Gap',Traffic:'Traffic'}],
  ['M setup',{Setup:'Setup',Mode:'M Mode',...Object.fromEntries(Object.keys(settings).map(k=>[k,k])),Cold:'Cold start',Boost:'Boost / cancel',M1:'M1',M2:'M2',Save1:'Save M1',Save2:'Save M2'}],
  ['Switches',{Lights:'Lights',High:'High beam',Wiper:'Wipers',Horn:'Horn',Left:'◀',Hazard:'Hazards',Right:'▶'}],
  ['Cabin',{Cool:'−',Warm:'Temperature +',Fan:'Fan',Color:'Ambient',Dim:'Brightness',Home:'Home',Prev:'‹',Select:'iDrive',Next:'›'}],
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
 function ui(){
  const clean=$('immersive').checked&&s.ready&&s.seated&&s.gear!=='P'&&!s.park&&!hold&&inside()
  if(clean&&!document.body.classList.contains('immersive'))notify('I   ·   Show controls     /     Esc   ·   Settings')
  document.body.classList.toggle('immersive',clean)
  $('speed').textContent=speed(s);$('gear').textContent=gear(s)
  $('state').textContent=(s.boot?'STARTING':s.ready?(s.ice?'V8':'EV')+'  '+modes[s.mode]:'OFF')+(s.park?'\nPARK BRAKE':hold?'\nBRAKE HELD':'')
  $('systems').textContent=s.ready?[cue(s),driveStatus(s)].filter(Boolean).join('  |  '):''
  if(city){
   const light=signals.find(l=>l.m>s.roadM)||signals[0]
   const metres=Math.round((light.m-s.roadM+length)%length)
   $('timer').textContent=district(s)+'   ·   '+(!s.offRoute&&metres<125?lightColor(light,s.time)+'   '+metres+' m':(s.roadM/1000).toFixed(2)+' km')
  }else $('timer').textContent='Lap  '+format(s.lap)+(s.invalid?' *':'')+'   ·   Last  '+format(s.last)+(s.lastInvalid?' *':'')+'   ·   Best  '+format(s.best)
  let hint=''
  action=''
  if(!s.seated){
   if(!s.panels.FrontLeft){hint='Open driver’s door';action='FrontLeft'}
   else {hint='Click the driver’s seat or enter here';action='Enter'}
  }else if(!shut(s)){hint='Close all panels';action='StopAll'}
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
  }else if(hold){hint='Release brake';action='Hold'}
  $('guide').hidden=!hint;$('guide').textContent=hint;$('guide').disabled=!action
  if(!$('panel').hidden){
   const active={Pilot:s.pilot,Cruise:s.cruise,Guidance:s.guidance,Traffic:s.traffic.length,...s.panels,Belt:s.belt,Park:s.park,Start:s.ready,Left:s.signal===1,Right:s.signal===2,Hazard:s.signal===3,Lights:lit(s),Wiper:s.wiper,[s.gear]:true}
   doors.slice(0,4).forEach((k,i)=>active['Window'+k]=s.windows[i])
   for(const [k,b] of Object.entries(buttons))pressed(b,active[k])
   for(const k in settings)buttons[k].textContent=k+' · '+settings[k][s[field(k)]]
   pressed(buttons.Cold,s.cold);pressed(buttons.Boost,s.boost)
   buttons.Mode.textContent=modes[s.mode]
   buttons.Cruise.textContent='ACC '+s.target+' km/h'
   buttons.Gap.textContent='Gap '+(s.gap+1)
   buttons.Traffic.textContent='Traffic · '+(s.traffic.length||'Off')
   buttons.Warm.textContent=s.temp+' °C +';buttons.Fan.textContent='Fan '+s.fan
  }
 }
 const keys={KeyT:'Pilot',KeyU:'Cruise',KeyJ:'Guidance',BracketLeft:'Slower',BracketRight:'Faster',KeyY:'Traffic',KeyM:'Mode',KeyB:'Belt',KeyF:'Start',KeyG:'D',KeyR:'R',KeyN:'N',KeyP:'P',KeyQ:'Down',KeyE:'Up',KeyZ:'Left',KeyX:'Right',KeyK:'High',KeyL:'Lights',KeyV:'Wiper',Space:'Park',Digit1:'M1',Digit2:'M2'}
 $('reveal').onclick=()=>{$('immersive').checked=!$('immersive').checked;ui()}
 const continuous={ShiftLeft:'gentle',ShiftRight:'gentle',KeyW:'gas',KeyS:'brake',KeyA:'left',KeyD:'right',KeyH:'horn'}
 addEventListener('keydown',e=>{
  if(paused||e.altKey||e.ctrlKey||e.metaKey)return
  const k=e.code
  if(k==='KeyI'&&!e.repeat){$('reveal').onclick();return}
  if(k==='Escape'){e.preventDefault();if(!e.repeat)pause(true);return}
  if(e.target.tagName==='SELECT'&&k==='Space')return
  if(!keys[k]&&!continuous[k]&&k!=='KeyC')return
  e.preventDefault();if(e.repeat)return
  sound.unlock()
  if(continuous[k]){manual(continuous[k]);held.add(continuous[k])}
  else if(k==='KeyC'){
   const list=['Driver','Chase','Hood','Exterior','Passenger','Rear',...detail]
   view(list[(list.indexOf(shot)+1)%list.length])
  }else if(longKeys.includes(keys[k]))begin(keys[k])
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
 addEventListener('blur',()=>{clearInput();if(s.ready&&!paused)pause(true)})
 for(const b of Array.from(document.querySelectorAll('[data-hold]'))){
  b.onpointerdown=e=>{sound.unlock();b.setPointerCapture(e.pointerId);manual(b.dataset.hold);pointers.set(e.pointerId,b.dataset.hold);pressed(b,true)}
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{releasePointer(e);pressed(b,false)}
 }
 const ray=new T.Raycaster()
 ray.layers.enable(1)
 function pick(e,switchOnly=false){
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
  if(inside()){
   for(const h of ray.intersectObjects(dash.targets,true)){
    let o=h.object
    while(o&&!o.userData.action)o=o.parent
    if(!o)continue
    const k=o.userData.action
    if(k==='Horn'&&h.point.distanceTo(o.getWorldPosition(V()))>.082)continue
    return [k,h.uv]
   }
  }
  if(switchOnly)return []
  let o=ray.intersectObject(car).find(h=>!h.object.material.transparent&&h.object.visible)?.object
  while(o&&o.parent!==car)o=o.parent
  return [o?.name]
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  sound.unlock();canvas.setPointerCapture(e.pointerId)
  const [k]=pick(e,true)
  if(['Horn','Gas','Brake'].includes(k)){manual(k.toLowerCase());pointers.set(e.pointerId,k.toLowerCase());return}
  if(longKeys.includes(k))begin(k)
  drag={key:k,x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId}
 }
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  drag.moved ||= Math.hypot(x,y)>5
  if(!drag.moved)return
  if(longKeys.includes(drag.key))clearPress()
  if(drag.key==='P')return
  if(drag.key==='Play'){
   if(Math.abs(y)>12){act(y<0?'Louder':'Quieter');drag.y=e.clientY}
   return
  }
  if(drag.key==='Select'){
   if(Math.abs(x)>18){act(x>0?'Next':'Prev');drag.x=e.clientX}
   return
  }
  yaw=drag.yaw-x*.005
  pitch=T.MathUtils.clamp(drag.pitch-y*.005,shot==='Studio'?-.14:orbiting()?-.209:-1.29,shot==='Studio'?.71:1.32)
 }
 canvas.onpointerup=e=>{
  releasePointer(e)
  if(!drag||e.pointerId!==drag.id)return
  if(drag.key==='P'&&drag.moved){
   const dy=e.clientY-drag.y;drag=null
   if(Math.abs(dy)>12)act(dy>0?'D':'R')
   return
  }
  const moved=drag.moved,key=drag.key;drag=null
  if(longKeys.includes(key)){finish(key);return}
  if(moved)return
  const [k,uv]=pick(e)
  if(k==='Driver'){if(s.seated)view('Driver');else act('Enter')}
  else if(k==='Passenger')view(k)
  else if(k==='Bench')view('Rear')
  else if(doors.includes(k)||buttons[k]||k?.startsWith('Mirror')||k?.startsWith('Back')||['Touch','Setup','Hold','Play','Louder','Quieter','Max','RearHeat','FanDown','FanUp'].includes(k))act(k,uv)
 }
 canvas.onlostpointercapture=releasePointer
 canvas.onpointercancel=e=>{clearPress();releasePointer(e);drag=null}
 canvas.onwheel=e=>{
  if(orbiting())distance=T.MathUtils.clamp(distance+e.deltaY*.006,3.25,shot==='Studio'?9.4:15)
  if(!inside())return
  const [k]=pick(e,true)
  if(k==='Select')act(e.deltaY>0?'Next':'Prev')
  if(k==='Play')act(e.deltaY>0?'Quieter':'Louder')
 }
 canvas.ondblclick=()=>view(shot)
 let musicUrl,playing=false
 function pause(on){
  paused=on;clearInput();releasePhoto()
  if(on){
   playing=!music.paused;music.pause()
   for(const k of ['night','rain','motion','dusk'])pressed($(k),s[k])
   $('settings').showModal()
  }else{
   $('settings').close()
   if(playing)music.play().catch(()=>{})
  }
  sound.pause(on)
 }
 $('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false)
 $('settings').oncancel=e=>{e.preventDefault();pause(false)}
 $('reset').onclick=()=>{
  sound.effect('startup',false)
  Object.assign(s,initial(),{best:s.best,personal:s.personal,driftBest:s.driftBest,rain:s.rain,night:s.night,dusk:s.dusk,motion:s.motion,presets:s.presets})
  if(city){
   const [x,z]=[[-560,1556],[29,1486],[300,1227],[141,877],[-12,525],[-467,-790]][+$('destination').value]
   s.index=closest(x,z)
   const p=course[s.index]
   s.x=p.x+p.nx*1.95;s.z=p.z+p.nz*1.95;s.yaw=Math.atan2(-p.nz,p.nx)
   s.roadM=s.index*length/course.length
   s.traffic=urbanTraffic(30,s.roadM)
  }
  hold=false;pressed($('hold'),false);dash.menu('Home');view('Exterior');pause(false)
 }
 for(const k of ['night','rain','motion','dusk'])$(k).onclick=()=>{command(s,k);pressed($(k),s[k])}
 $('quality').onchange=()=>{
  scale=1;resize();period=frames=0
  shadows()
 }
 function shadows(){
  const resolution=$('quality').value==='max'?4096:$('quality').value==='eco'||scale<.8?1024:2048
  scene.traverse(o=>{
   if(!o.isDirectionalLight||!o.castShadow||o.shadow.mapSize.x===resolution)return
   o.shadow.mapSize.setScalar(resolution);o.shadow.map?.dispose();o.shadow.map=null
  })
 }
 $('leather').onchange=()=>mats.Leather.color.set($('leather').value)
 if(!sound.available)add($('levels'),'p','No recordings included. Vehicle audio is silent.')
 else for(const [k,title] of Object.entries({motor:'Powertrain',air:'Road',horn:'Horn'})){
  if(!(k in sound.volume))continue
  const label=add($('levels'),'label',title),slider=add(label,'input','')
  slider.type='range';slider.value=sound.volume[k]*100;slider.oninput=()=>sound.volume[k]=slider.value/100
 }
 $('file').onchange=()=>{
  const f=$('file').files[0];if(!f)return
  if(musicUrl)URL.revokeObjectURL(musicUrl)
  music.src=musicUrl=URL.createObjectURL(f);playing=true
 }
 const wet=$('weather').getContext('2d')
 function weather(sweep){
  wet.clearRect(0,0,1100,620)
  if(!s.rain||shot==='Studio')return
  wet.strokeStyle=city?'#dcecff3a':'#dcecff70';wet.beginPath()
  for(let i=0;i<560;i++){
   const x=i*733%1100,y=(i*673+s.time*(inside()?18:770))%620
   if(shot==='Driver'&&s.wiper&&x>180&&x<960&&y<365&&y>195-sweep*187)continue
   wet.moveTo(x,y);wet.lineTo(x-1,y+(inside()?3:16))
  }
  wet.stroke()
 }
 let last,elapsed=0,refresh=0,frames=0,period=0
 function renderFrame(now){
  try{frame(now)}catch(error){
   if(!gpu)throw error
   console.error(error)
   location.hash=city?'colombo':'circuit';location.reload()
  }
 }
 function frame(now){
  const frameTime=(now-(last??now))/1000,dt=Math.min(.1,frameTime);last=now
  if(!paused){
   readInput();elapsed+=dt
   while(elapsed>=tick){step(s,input);elapsed-=tick}
   if(s.recordChanged){
    s.recordChanged=false
    if(!save(s))notify('Records are session only · storage unavailable')
   }
   rig.position.set(s.x,.013,s.z);rig.rotation.y=s.yaw
   car.rotation.set(s.motion?s.pitch:0,0,s.motion?s.roll:0)
   for(const p of parts)p.obj.quaternion.fromArray(p.sample.evaluate(s.opening[p.id]||0))
   const sweep=dash.animate(s.time<pressTime?lastKey:'')
   if(shot==='Studio'&&s.gear!=='P')view('Driver')
   updateTrack(s,shot==='Studio',$('quality').value==='eco'||scale<.8);position()
   renderer.toneMappingExposure=shot==='Studio'?.91:s.night?(inside()?1.02:.92):1
   if(city)s.districtCoast=T.MathUtils.smoothstep(s.z,40,280)*(1-T.MathUtils.smoothstep(s.z,850,1110))
   sound.update(s,inside())
   refresh-=dt
   if(refresh<=0){
    refresh=scale<.8?1/15:1/24;ui();dash.displays(shot==='Driver'&&(scale<.8||$('quality').value==='eco'));weather(sweep)
   }
   exteriorReflections()
   dash.reflect(renderer,scene,rig,$('mirrors').checked,inside(),camera.position,$('quality').value==='eco'||scale<.8)
   if(city&&scale<.8&&renderer.isWebGLRenderer){
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.needsUpdate=frames%3===0
   }else renderer.shadowMap.autoUpdate=true
   if(shot==='Studio'&&renderer.isWebGLRenderer&&$('quality').value==='max'){
    photo??=studioPass(renderer,scene,camera)
    photo.draw(s,!s.ready&&!s.boot&&!s.signal&&!s.wiper&&s.time-s.welcome>4)
   }else renderer.render(scene,camera)
   if(frameTime<1){frames++;period+=frameTime}
   if(period>=2){
    const fps=frames/period,old=scale
    $('stats').textContent=(gpu?'WebGPU':'WebGL 2')+' · '+Math.round(fps)+' FPS · '+canvas.width+' × '+canvas.height
    // Spend more of the frame budget on fine labels when inspecting a parked cabin.
    const inspect=s.gear==='P'&&inside()
    const delta=fps<(inspect?30:38)?-.1:fps>51?.05:0
    scale=$('quality').value==='auto'?T.MathUtils.clamp(scale+delta,.5,1):1
    if(old!==scale){resize();if((old<.8)!==(scale<.8))shadows()}
    period=frames=0
   }
  }
  requestAnimationFrame(renderFrame)
 }
 if(!gpu&&location.hash.includes('webgpu'))notify('WebGPU unavailable · using WebGL 2')
 view('Exterior');$('status').hidden=true
 requestAnimationFrame(renderFrame)
}
if(!location.hash){
 $('locations').hidden=false;$('status').hidden=true
 for(const id of ['colombo','circuit'])$(id).onclick=()=>{location.hash=id;location.reload()}
}else drive().catch(e=>{
 console.error(e)
 if(location.hash.includes('webgpu')){location.hash=city?'colombo':'circuit';location.reload();return}
 $('status').textContent='Unable to load the M5. Use a current WebGL 2 browser. '+e.message})
