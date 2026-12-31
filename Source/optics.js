import * as T from 'three'
import {lit} from './physics.mjs'
import {canvasMap} from './track.js'
const V=(...v)=>new T.Vector3(...v)
export function optics(car,s){
 const mirrors=[],lamps=[],beams=[],flares=[],halos=[]
 const soft=canvasMap(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ffffffcb');g.addColorStop(.23,'#ffffff39');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 car.updateMatrixWorld()
 car.traverse(o=>{
  if(!o.isMesh)return
  const name=o.material.name
  if(name.startsWith('Optic')){
   lamps.push(o)
   // Tone mapping turns bright red into orange. The light guides are also thicker on the real car.
   o.material.toneMapped=false
   const grow=name.includes('Tail')?.0042:name.includes('Stop')?.003:name.includes('Grille')?.0012:name.includes('Day')?.0025:0
   if(grow){
    const p=o.geometry.attributes.position,n=o.geometry.attributes.normal
    for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*grow,p.getY(i)+n.getY(i)*grow,p.getZ(i)+n.getZ(i)*grow)
    if(!/Stop/.test(name)){
     // A faint wider shell keeps the outline whole at a distance.
     const wide=o.geometry.clone(),q=wide.attributes.position
     for(let i=0;i<q.count;i++)q.setXYZ(i,q.getX(i)+n.getX(i)*.008,q.getY(i)+n.getY(i)*.008,q.getZ(i)+n.getZ(i)*.008)
     const glow=new T.Mesh(wide,new T.MeshBasicMaterial({color:o.material.emissive,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
     o.add(glow);halos.push(glow)
    }
   }
   if(/Day|Tail|Projector/.test(name)){
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i+=99){
     const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,color:o.material.emissive,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
     sprite.position.fromBufferAttribute(p,i);sprite.position.z+=name.includes('Tail')?-.012:.012
     sprite.scale.setScalar(name.includes('Projector')?.22:.115)
     o.add(sprite);flares.push(sprite)
    }
   }
  }
  if(!name.startsWith('Mirror')){
   if(!o.material.transparent&&/^(Body|Bench|Driver|Passenger|Trunk|RearLeft|RearRight|FrontLeft|FrontRight)$/.test(o.parent.name)){
    o.userData.reflectInMirrors=true
   }
   return
  }
  const side=name==='MirrorLeft'?1:name==='MirrorRight'?-1:0
  const g=o.geometry,p=g.attributes.position
  g.computeBoundingBox()
  const center=g.boundingBox.getCenter(V()),size=g.boundingBox.getSize(V()),uv=[]
  for(let i=0;i<p.count;i++)uv.push(.5+(p.getX(i)-center.x)/size.x,.5+(p.getY(i)-center.y)/size.y)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const aspect=Math.hypot(size.x,size.z)/size.y
  const rt=new T.WebGLRenderTarget(side?528:864,side?366:224)
  const cam=new T.PerspectiveCamera(side?30:8,aspect,.05,1500)
  cam.layers.enable(3)
  const original=o.material,live=new T.MeshBasicMaterial({map:rt.texture,side:T.DoubleSide,toneMapped:true})
  // Set the normal for a driver's-eye adjustment, then reflect the current eye ray in door space.
  const eye=o.worldToLocal(V(.388,1.237,-.235)).sub(center).normalize()
  const normal=eye.add(V(side*.21,side?-.07:.014,-1).normalize()).normalize()
  mirrors.push({o,cam,rt,center,normal,original,live})
 })
 const back=new T.WebGLRenderTarget(1536,512)
 const reverseCam=new T.PerspectiveCamera(54,2.25,.05,1500)
 const overhead=new T.OrthographicCamera(-3.075,3.075,4.1,-4.1,.1,14)
 overhead.layers.enable(1)
 // Shaped low beam with a soft shoulder and a sharp upper cutoff.
 const lowMap=canvasMap(512,512,c=>{
  const g=c.createLinearGradient(0,0,0,512)
  for(const [t,v] of [[0,'#000'],[.416,'#030303'],[.436,'#fafafa'],[.49,'#fff'],[.61,'#a7a7a7'],[1,'#353535']])g.addColorStop(t,v)
  c.fillStyle=g;c.fillRect(0,0,512,512)
 })
 const highMap=canvasMap(512,512,c=>{
  const g=c.createRadialGradient(256,256,12,256,256,256)
  g.addColorStop(0,'#fff');g.addColorStop(.5,'#c1c1c1');g.addColorStop(1,'#747474')
  c.fillStyle=g;c.fillRect(0,0,512,512)
 })
 const reverseLight=new T.SpotLight(0xfff5de,0,11,.85,.75,1.5)
 reverseLight.position.set(0,.86,-2.49);reverseLight.target.position.set(0,-1,-6)
 car.add(reverseLight,reverseLight.target)
 for(const side of [1,-1]){
  const light=new T.SpotLight(0xe0edff,0,95,.35,.64,1.7)
  light.position.set(.65*side,.72,2.52);light.target.position.set(2*side,-2,29)
  car.add(light,light.target);beams.push(light)
 }
 let cursor=0,nextUpdate=0,wasInside=false
 function reflect(renderer,scene,rig,enabled,inside,eye,economy){
  for(const m of mirrors)m.o.material=inside&&enabled?m.live:m.original
  if(!inside||!enabled&&s.gear!=='R'){wasInside=false;return}
  if(economy&&wasInside&&s.time<nextUpdate&&nextUpdate-s.time<.1)return
  wasInside=true;nextUpdate=s.time+(economy?1/20:1/30)
  const shadow=renderer.shadowMap.autoUpdate
  // Keep the reverse beam in the scene while excluding the vehicle from the feed.
  renderer.shadowMap.autoUpdate=false
  try{
   if(enabled){
    const m=mirrors[cursor++%mirrors.length],{cam,o,center,normal}=m
    m.live.color.setScalar(s.rain&&m.original.name==='MirrorCenter'&&!s.rearHeat?.73:1)
    cam.position.copy(o.localToWorld(center.clone()))
    const ray=cam.position.clone().sub(eye).normalize().reflect(normal.clone().transformDirection(o.matrixWorld))
    cam.lookAt(cam.position.clone().add(ray))
    if(m.original.name!=='MirrorCenter'){
     const [yaw,pitch]=s.mirrors[m.original.name==='MirrorLeft'?0:1]
     cam.rotateY(yaw);cam.rotateX(pitch)
    }
    renderer.setRenderTarget(m.rt);renderer.render(scene,cam)
   }
   if(s.gear==='R'){
    reverseCam.position.copy(rig.localToWorld(V(0,.91,-2.5)))
    reverseCam.rotation.set(-.28+rig.rotation.x,s.yaw,0,'YXZ')
    back.viewport.set(0,0,1152,512)
    renderer.setRenderTarget(back);renderer.render(scene,reverseCam)
    overhead.position.copy(rig.localToWorld(V(0,5.6,0)))
    overhead.up.set(Math.sin(s.yaw),0,Math.cos(s.yaw));overhead.lookAt(rig.position)
    back.viewport.set(1152,0,384,512)
    back.scissor.copy(back.viewport);back.scissorTest=true
    try{
     renderer.setRenderTarget(back);renderer.render(scene,overhead)
    }finally{
     back.scissorTest=false;back.viewport.set(0,0,1536,512)
    }
   }
  }finally{
   renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadow
  }
 }
 function animate(){
  const welcome=Math.max(0,1-(s.time-s.welcome)/4)
  const on=lit(s),high=on&&s.high
  const intensity={Grille:on?1.9:welcome,Day:s.ready?2.2:welcome*1.5,Projector:on?(high?7:4):0,Tail:on?1.8:welcome,Stop:s.brake>.12?4:0,Reverse:s.gear==='R'?3:0}
  for(const o of lamps){
   const m=o.material,k=m.name.slice(5,-1),blink=((s.signal&(m.name.endsWith('L')?1:2))&&Math.floor(s.time*3)%2===0)||s.time<s.wink&&Math.floor((s.wink-s.time)*2.5)%2===0
   const broken=s.damage.lamps[(/Tail|Stop|Rear|Reverse/.test(k)?2:0)+ +m.name.endsWith('R')]
   m.emissiveIntensity=broken?0:k.startsWith('Turn')?(blink?3:0):k==='Day'&&blink?0:k==='Stop'&&s.fog&&on&&m.name.endsWith('L')?4:intensity[k]
  }
  for(const h of halos)h.material.opacity=Math.min(.34,h.parent.material.emissiveIntensity*(s.night?.13:.05))
  for(const f of flares)f.material.opacity=Math.min(.52,f.parent.material.emissiveIntensity*(s.night?.18:.066))
  reverseLight.intensity=s.gear==='R'?43:0
  for(const [i,b] of beams.entries()){
   b.map=high?highMap:lowMap
   b.intensity=on&&!s.damage.lamps[i]?(high?3150:1240):0;b.distance=high?160:78;b.angle=high?.22:.39
   b.target.position.y=high?-.12:-.93
  }
 }
 return {animate,reflect,back:back.texture}
}
