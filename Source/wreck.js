import * as T from 'three'
import {canvasMap} from './track.js'
import {origin} from './course.mjs'
import {spread,wheelAt} from './damage.mjs'
import {engineBay,pieces} from './engine.js'
import {fires} from './fire.js'
import {marks as trails} from './marks.js'
const {abs,max,min,sin,sign,hypot,PI}=Math,smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp,V=(...p)=>new T.Vector3(...p),chance=(a,b)=>{const v=abs(sin(a*12.9898+b*78.233))*43758.5453;return v-Math.floor(v)}
// Sharp creases: a zigzag instead of a wave
const crease=x=>abs((x/PI%2+2)%2-1)*2-1

const soft=x=>{const c=crease(x);return c*(1.5-.5*c*c)}
// How far a crash pushes the point (x,y,z) of the car. The field is continuous, so parts that touch stay together,
// and it fades out before the seats: the cabin is the stiff part of the car.
// Every material gives way in its own manner. 'body': long soft buckles. 'hood': one sheet that folds up along a line. 'plastic': moves without folds.
export function crush(hit,x,y,z,out,kind='body'){
 out.set(0,0,0)
 const q=hit.seed*50
 if(hit.top){
  // The roof sinks in on one side and pulls the pillars with it.
  const w=smooth(y,.98,1.38)*(1-smooth(abs(x-hit.x),.35,1.25))*(1-smooth(abs(z-hit.z),.5,1.6)),push=hit.depth*w
  return push<1e-4?out:out.set(-sign(hit.x)*push*.45,-push*(1+.22*soft(z*5+x*3+q)),push*.15*soft(x*4+q))
 }
 const front=abs(hit.nz)>.75,dx=x-hit.x,dz=z-hit.z,deep=dx*hit.nx+dz*hit.nz,aside=abs(dx*hit.nz-dz*hit.nx),long=1.35*abs(hit.nz)+.6*abs(hit.nx),fade=front?hit.wide<.8?.42:.6:.85
 if(kind==='hood'&&hit.nz<-.75){
  // The front edge goes back, the sheet rises along a slanting fold and the hinges at the windscreen hold.
  const [low,high]=hit.band,push=hit.depth*(1-smooth(aside,hit.wide*.45,hit.wide*.45+fade))*(high<1?.75:1),t=clamp((2.46-z)/1.5,0,1)
  if(push<1e-4)return out
  const c=clamp(.46+.2*(hit.seed-.5)+x*.16*(hit.seed>.5?1:-1),.25,.7),up=t<c?t/c:(1-t)/(1-c),round=up*(1.35-.35*up*up),h=Math.sqrt(push)*.34,t2=clamp(t/.22,0,1)
  return out.set(push*.05*soft(z*5+q),h*round+push*.12*x*(hit.seed-.5)*(1-t)*4-push*.16*(1-t2)*(1-t2)+push*.035*soft(x*7+z*4+q),-push*(1-t)*(1-.12*up))
 }
 if(deep>long||aside>hit.wide*.45+fade)return out
 const [low,high]=hit.band,w=(1-smooth(aside,hit.wide*.45,hit.wide*.45+fade))*(.25+.75*smooth(y,low-.3,low+.05))*(1-.85*smooth(y,high-.05,high+.4))
 const left=deep<0?1:1-deep/long,push=hit.depth*w*left
 if(push<1e-4)return out
 const k=kind==='plastic'?.25:1,mid=sin(PI*left)
 // Folds in the metal, different in every crash: a few long ones, and one sharp line where a door is pushed in.
 const fold=push*k*(front?.1*soft(deep*7.5+aside*2.5+q)+.07*soft(aside*5.5-y*5+q*1.7)+.03*crease(deep*19+y*11+q*2.3):.12*soft(y*8+aside*.8+q)+.03*crease(aside*6+y*9+q))
 const lift=push*(y>.62?(hit.nz>.75?.5:.16)*mid:-.16*left)+fold*.6
 out.set((push+fold)*hit.nx+fold*.3*hit.nz,lift,(push+fold)*hit.nz-fold*.3*hit.nx)
 // The wings buckle outwards over the wheels.
 if(front&&abs(x)>.55)out.x+=sign(x)*push*k*mid*(.2+.1*soft(y*6+q))*smooth(abs(x),.55,.85)
 return out
}
export function wreck(car,rig,s,scene,paintwork){
 const rootOf=o=>{while(o.parent&&o.parent!==car)o=o.parent;return o.name},trail=trails(scene)
 const wheels=['FL','FR','RL','RR'].map(k=>['Wheel','Brake'].map(n=>rig.getObjectByName(n+k)).filter(Boolean)),homes=wheels.map(l=>l.map(o=>o.position.clone()))
 const saved=new Map(),p=V(),q=V(),d=V(),e=V(),n=V(),row=[V(),V(),V()],hidden=/^Wiper/
 let seen=0,shown=s.damage,work=[]
 const under=engineBay(car),blaze=fires(car,rig,s,scene)
 // The cabin, trim and tyres go black as the fire passes through. Collected when it starts, so the chosen colours come back after a repair.
 let sooty=null,sooted=0
 const soot=D=>{
  const far=spread(D);if(far===sooted)return
  if(!sooty){sooty=new Map();car.traverse(o=>{for(const m of o.isMesh?[o.material].flat():[])if(m.color&&m!==bay.material&&m!==paintwork&&!m.transparent)sooty.set(m,[m.color.clone(),m.emissiveIntensity,m.roughness])})}
  for(const [m,[c,shine,smooth]] of sooty){const left=1-min(1,far*1.3);m.color.copy(c).multiplyScalar(.07+.93*left);if(m.emissive)m.emissiveIntensity=shine*left;if(smooth!==undefined)m.roughness=smooth+(.95-smooth)*(1-left)}
  sooted=far;if(!far)sooty=null
 }
 let bay;car.traverse(o=>{if(o.isMesh&&o.material.name==='M power')bay=o})
 const loose=pieces(bay),bayColor=bay.material.color.clone(),turn=new T.Quaternion(),one=new T.Matrix4(),two=new T.Matrix4(),unit=V(0,.5,1.85)
 {const toCar=car.matrixWorld.clone().invert().multiply(bay.matrixWorld);for(const l of loose.list){l.home=l.box.getCenter(V()).applyMatrix4(toCar);l.at=l.home.clone();l.big=l.box.getSize(V()).length()}}
 const isUnit=c=>abs(c.x)<.47&&c.z>1.1&&c.z<1.9,isCover=c=>abs(c.x)<.26&&c.z>1.22&&c.z<1.86&&c.y>.875
 // Hard parts keep their shape: they shift, turn and tilt. The engine moves as one block, and only after everything before it is crushed.
 function shove(hit,c,k,whole,out){
  if(whole){crush(hit,unit.x,unit.y,unit.z,d);d.multiplyScalar(.5);d.y*=.3;turn.setFromEuler(new T.Euler(-d.z*.5,d.x*.5,(hit.seed-.5)*d.length()));out.makeTranslation(unit.x+d.x,unit.y+d.y,unit.z+d.z).multiply(two.makeRotationFromQuaternion(turn)).multiply(two.makeTranslation(-unit.x,-unit.y,-unit.z));return d.length()}
  crush(hit,c.x,c.y,c.z,d);const far=d.length(),a=far*1.7
  turn.setFromEuler(new T.Euler((chance(k,hit.seed)-.5)*2*a,(chance(k,hit.seed+1)-.5)*2*a,(chance(k,hit.seed+2)-.5)*2*a))
  out.makeTranslation(c.x+d.x,c.y+d.y,c.z+d.z).multiply(two.makeRotationFromQuaternion(turn)).multiply(two.makeTranslation(-c.x,-c.y,-c.z));return far
 }
 // Bending takes about 0.1 s in all, so it pauses every few milliseconds and goes on in the next picture.
 function* bend(hit){
  let since=performance.now()
  rig.updateMatrixWorld(true)
  const inverse=car.matrixWorld.clone().invert(),to=new T.Matrix4(),back=new T.Matrix4(),box=new T.Box3(),done=new Set(),reach=new T.Box3(V(-1.2,0,-2.8),V(1.2,1.7,2.8))
  // Only what lies within reach of the crush
  if(hit.top){reach.min.set(-1.2,.9,hit.z-1.7);reach.max.z=hit.z+1.7}
  else if(abs(hit.nz)>.75)hit.nz<0?reach.min.z=hit.z-1.5:reach.max.z=hit.z+1.5
  if(abs(hit.nx)>.75){reach.min.z=hit.z-hit.wide*.5-1.1;reach.max.z=hit.z+hit.wide*.5+1.1}
  shatter(hit);yield;since=performance.now();rig.updateMatrixWorld(true);inverse.copy(car.matrixWorld).invert()
  const all=[];for(const o of car.children)if(!Object.values(hung).includes(o))o.traverse(o=>all.push(o))
  for(const o of all){
   const g=o.geometry,position=g?.attributes.position
   if(!o.isMesh||o.isInstancedMesh||!position||hidden.test(o.name)||o.userData.bag||o.userData.hard||o.userData.unit||done.has(position))continue
   if(performance.now()-since>7){yield;since=performance.now();rig.updateMatrixWorld(true);inverse.copy(car.matrixWorld).invert()}
   to.multiplyMatrices(inverse,o.matrixWorld);g.boundingBox??g.computeBoundingBox()
   if(!box.copy(g.boundingBox).applyMatrix4(to).intersectsBox(reach))continue
   done.add(position);back.copy(to).invert()
   const normal=g.attributes.normal,first=saved.get(position)
   if(o===bay){
    // The big liner folds, every other piece moves whole.
    const moves=loose.list.map((l,k)=>{if(l.big>1.2)return null;const m=new T.Matrix4(),far=shove(hit,l.at,k,isUnit(l.at),m);if(far<.002)return false;l.at.applyMatrix4(m);l.moved=(l.moved||0)+far;return m.premultiply(back).multiply(to)})
    if(!first)saved.set(position,[position.array.slice(),normal.array.slice(),normal])
    for(let i=0;i<position.count;i++){
     const m=moves[loose.of[i]]
     if(m){p.fromBufferAttribute(position,i).applyMatrix4(m);position.setXYZ(i,p.x,p.y,p.z);n.fromBufferAttribute(normal,i).transformDirection(m);normal.setXYZ(i,n.x,n.y,n.z)}
     else if(m===null){p.fromBufferAttribute(position,i).applyMatrix4(to);crush(hit,p.x,p.y,p.z,d);p.add(d).applyMatrix4(back);position.setXYZ(i,p.x,p.y,p.z)}
    }
    position.needsUpdate=normal.needsUpdate=true;continue
   }
   let moved=false,keep=first;const kind=rootOf(o)==='Hood'?'hood':/^(Trim|Lamp|Reflector|Optic|Headlight|Tail)/.test(o.material.name)?'plastic':'body'
   for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(to);crush(hit,p.x,p.y,p.z,d,kind)
    if(!d.x&&!d.y&&!d.z)continue
    if(!keep){keep=[position.array.slice(),normal?.array.slice(),normal];saved.set(position,keep)}
    moved=true
    if(normal){
     // The surface turns with the folds: differences of the pushed field in three directions.
     const h=.012;n.fromBufferAttribute(normal,i).transformDirection(to)
     for(const [k,r] of row.entries()){q.copy(p).setComponent(k,p.getComponent(k)+h);crush(hit,q.x,q.y,q.z,e,kind);r.copy(e).sub(d).divideScalar(h);r.setComponent(k,r.getComponent(k)+1)}
     e.set(0,0,0).addScaledVector(q.crossVectors(row[1],row[2]),n.x);e.addScaledVector(q.crossVectors(row[2],row[0]),n.y);e.addScaledVector(q.crossVectors(row[0],row[1]),n.z)
     if(e.lengthSq()>1e-6){e.normalize().transformDirection(back);normal.setXYZ(i,e.x,e.y,e.z)}
    }
    p.add(d).applyMatrix4(back);position.setXYZ(i,p.x,p.y,p.z)
   }
   if(moved){position.needsUpdate=true;if(normal)normal.needsUpdate=true}
  }
  wheels.forEach((l,i)=>l.forEach((o,j)=>{crush(hit,homes[i][j].x,.36,homes[i][j].z,d);o.position.x+=d.x*.8;o.position.z+=d.z*.8}))
  for(const [k,m] of under.entries())if(m.userData.hard||m.userData.unit){
   m.geometry.boundingBox??m.geometry.computeBoundingBox();m.updateMatrix();const c=m.geometry.boundingBox.getCenter(V()).applyMatrix4(m.matrix)
   shove(hit,c,k+900,!!m.userData.unit,one);m.matrix.premultiply(one).decompose(m.position,m.quaternion,m.scale)
  }
  yield
  if(abs(hit.nz)>.5)yield* tearOff(hit)
 }
 // --- Pieces that come off: real triangles of the body, taken out of the car and thrown on the road ---
 const cut=new Map(),chunks=[]
 function take(o,tris,middle,first){
  const g=o.geometry,I=g.index.array,map=new Map(),index=[],out=new T.BufferGeometry(),m=one.copy(car.matrixWorld).invert().multiply(o.matrixWorld)
  if(!cut.has(g))cut.set(g,I.slice())
  for(const t of tris){for(let j=0;j<3;j++){const v=I[t*3+j];if(!map.has(v))map.set(v,map.size);index.push(map.get(v))}I[t*3+1]=I[t*3+2]=I[t*3]}
  g.index.needsUpdate=true
  for(const [name,a] of Object.entries(g.attributes)){
   const b=new Float32Array(map.size*a.itemSize);for(const [v,i] of map)for(let c=0;c<a.itemSize;c++)b[i*a.itemSize+c]=first&&name==='position'?first[0][v*3+c]:first?.[1]&&name==='normal'?first[1][v*3+c]:a.getComponent(v,c)
   out.setAttribute(name,new T.BufferAttribute(b,a.itemSize))
  }
  out.setIndex(index);out.applyMatrix4(m);out.translate(-middle.x,-middle.y,-middle.z)
  const mesh=new T.Mesh(out,o.material);mesh.castShadow=true
  // Like the car, its parts stay out of the reflections: showing them there needs new graphics programs in the middle of a crash.
  mesh.layers.mask=o.layers.mask;return mesh
 }
 function toss(obj,at,hit,extra={}){
  const co=Math.cos(s.yaw),si=sin(s.yaw),r=Math.random,push=hit.force*(.12+.2*r()),vx=s.lateral*.5-hit.nx*push+(at.x-hit.x)*3+(r()-.5)*2,vz=s.v*.5-hit.nz*push+(r()-.5)*2
  obj.rotation.set(0,s.yaw,0,'YXZ');scene.add(obj)
  if(chunks.length>22)drop(chunks.shift())
  chunks.push({obj,x:s.x+at.x*co+at.z*si,z:s.z+at.z*co-at.x*si,y:s.y+at.y,vx:vx*co+vz*si,vz:vz*co-vx*si,vy:1.2+r()*2.6,ground:s.y+at.z*s.slope+at.x*s.bank+.05,turn:[(r()-.5)*9,(r()-.5)*7,(r()-.5)*9],...extra})
 }
 function drop(c){c.obj.removeFromParent();c.obj.traverse(o=>{if(o.isMesh&&!c.wheel)o.geometry.dispose()})}
 function* tearOff(hit){
  const front=hit.nz<0,D=s.damage,deep=front?D.front:D.rear
  // The engine cover and small loose pieces of the bay
  if(front&&deep>.2){
   const I=bay.geometry.index.array,groups=new Map()
   for(let t=0;t<I.length/3;t++){
    if(I[t*3]===I[t*3+1])continue
    const k=loose.of[I[t*3]],l=loose.list[k],key=deep>.33&&isCover(l.home)&&l.big<1.2?'cover':l.big<.45&&l.big>.05&&l.moved>.12&&chance(k,hit.seed)<.3?k:null
    if(key===null)continue
    if(!groups.has(key)){if(groups.size>6)continue;groups.set(key,{tris:[],l})}groups.get(key).tris.push(t)
   }
   for(const [key,{tris,l}] of groups)toss(take(bay,tris,l.at),l.at,hit,key==='cover'?{vy:4.2}:{})
   yield
  }
 }
 // --- Whole parts. Every triangle of the front and rear end belongs to a part that breaks loose as one piece ---
 const parts={},hung={}
 function sort(o,root,x,y,z){
  const m=o.material.name,side=x>0?'L':'R'
  if(root==='Trunk')return /^MAT_Carbon/.test(m)?'plateRear':null
  if(root!=='Body')return null
  if(z>1.85){
   if(/^MAT_Carbon/.test(m))return 'plate'
   if(abs(x)>.49&&y>.58&&/^(Lamp housings|Headlight lens|Reflector|Optic(Day|TurnFront|Projector))/.test(m))return 'lamp'+side
   if(z>2.38&&(/^(Lamp housings|OpticGrille|Glazing)|Badge/.test(m)||m==='Trim 25'&&abs(x)<.51&&y>.5))return 'grille'
   if(m==='Carbon 40'&&y<.22)return 'splitter'
   if(z>2.02&&y<.84&&/^(Deep metallic blue|Trim)/.test(m))return 'bumper'
  }
  if(z<-1.95){
   if(y>.8&&/^(Lamp housings|Tail glass|Optic(Tail|Stop|TurnRear))/.test(m))return 'tail'+side
   if(z<-2.04&&y<.74&&/^(Deep metallic blue|Trim|Tail glass|Lamp housings)/.test(m))return 'bumperRear'
  }
  return null
 }
 {
  const inverse=car.matrixWorld.clone().invert(),to=new T.Matrix4(),a=V(),b=V(),c=V()
  car.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||!o.geometry.index||o===bay||under.includes(o)||o.userData.bag)return
   const root=rootOf(o);if(root!=='Body'&&root!=='Trunk')return
   const P=o.geometry.attributes.position,I=o.geometry.index.array;to.multiplyMatrices(inverse,o.matrixWorld)
   for(let t=0;t<I.length/3;t++){
    a.fromBufferAttribute(P,I[t*3]).applyMatrix4(to);if(a.z<1.8&&a.z>-1.9)continue
    a.add(b.fromBufferAttribute(P,I[t*3+1]).applyMatrix4(to)).add(c.fromBufferAttribute(P,I[t*3+2]).applyMatrix4(to)).divideScalar(3)
    const name=sort(o,root,a.x,a.y,a.z);if(!name)continue
    const by=parts[name]??=new Map();if(!by.has(o))by.set(o,[]);by.get(o).push(t)
   }
  })
 }
 // Plastic springs back: a part that breaks off keeps nearly its own shape.
 function loosen(name,at,seed){
  const group=new T.Group();group.name=name
  for(const [o,tris] of parts[name]||[]){const m=take(o,tris,at,saved.get(o.geometry.attributes.position));warp(m.geometry,seed);group.add(m)}
  return group
 }
 function warp(g,seed){
  const P=g.attributes.position
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i);P.setXYZ(i,x,y+.035*sin(x*3+seed*20),P.getZ(i)+.07*sin(x*2.2+seed*30)+.03*sin(y*7+x*4))}
 }
 const middles={bumper:[0,.45,2.2],bumperRear:[0,.45,-2.3],splitter:[0,.15,2.3],plate:[0,.42,2.53],plateRear:[0,.76,-2.4],grille:[0,.66,2.45],lampL:[.7,.75,2.15],lampR:[-.7,.75,2.15],tailL:[.74,.91,-2.2],tailR:[-.74,.91,-2.2]}
 const lost=new Set()
 function shed(name,hit){
  if(lost.has(name))return;lost.add(name)
  const at=V(...middles[name]),obj=loosen(name,at,hit.seed),large=/bumper/.test(name)
  at.z+=hit.nz*hit.depth*.7
  if(obj.children.length)toss(obj,at,hit,large||name==='splitter'?{flat:large?(name==='bumper'?-1:1)*(.9+hit.seed*.6):.05,half:large?.16:.04,vy:.9,turn:[1.5,(hit.seed-.5)*3,(hit.seed-.5)*1.5]}:{})
 }
 // One end still holds, the other swings out and scrapes over the road.
 function hang(name,hit){
  if(lost.has(name)||hung[name])return
  const side=abs(hit.x)>.2?-sign(hit.x):hit.seed>.5?1:-1,at=V(...middles[name]);at.x=side*.86
  const obj=loosen(name,at,hit.seed),way=name==='bumper'?1:-1
  obj.position.copy(at);obj.position.z+=hit.nz*hit.depth*(hit.wide>1?.75:.3);obj.rotation.set(way*-.1,side*way*(.16+.16*hit.seed),side*.065);car.add(obj);hung[name]=obj
 }
 function letGo(name,hit){
  const obj=hung[name];if(!obj)return;delete hung[name];lost.add(name);const at=obj.position.clone();obj.removeFromParent();obj.position.set(0,0,0)
  toss(obj,at,hit,{flat:name==='bumper'?-1.2:1.2,half:.16,vy:.8,turn:[1.5,1,.5]})
 }
 // Which parts break: decided by the crushed length and by where the blow landed.
 function shatter(hit){
  if(hit.top||abs(hit.nz)<.6)return
  const D=s.damage,front=hit.nz<0,deep=front?D.front:D.rear,near=x=>abs(x-hit.x)<hit.wide*.5+.45,name=front?'bumper':'bumperRear'
  if(front){
   if(deep>.1)shed('splitter',hit)
   if(deep>.22&&near(0))shed('grille',hit)
   for(const [i,k] of ['lampL','lampR'].entries())if(D.lamps[i]&&deep>.17&&near(i?-.7:.7))shed(k,hit)
  }else for(const [i,k] of ['tailL','tailR'].entries())if(D.lamps[i+2]&&deep>.2&&near(i?-.7:.7))shed(k,hit)
  if(deep>.15&&near(0))shed(front?'plate':'plateRear',hit)
  if(deep>.33){if(hung[name])letGo(name,hit);else shed(name,hit)}else if(deep>.13)hang(name,hit)
 }
 // Thrown pieces fall, tumble and stay. A wheel rolls on until it is slow, then tips over.
 function fly(dt){
  for(const c of chunks){
   if(c.wheel&&!c.rest){
    const v=hypot(c.vx,c.vz),k=max(0,1-dt*(v>2?.35:1.2));c.vx*=k;c.vz*=k;c.x+=c.vx*dt;c.z+=c.vz*dt;c.vy-=9.81*dt;c.y+=c.vy*dt
    if(v<1.6)c.tip=min(PI/2,(c.tip||.03)*(1+dt*5))
    const low=c.ground+.36*Math.cos(c.tip||0)+.13*sin(c.tip||0);if(c.y<low){c.y=low;c.vy=c.vy<-1?-.35*c.vy:0}
    c.roll+=v/.36*dt;c.obj.rotation.set(c.roll,Math.atan2(c.vx,c.vz),c.tip||0,'YZX');if(c.tip>=PI/2&&v<.3)c.rest=true
   }else if(!c.rest){
    c.vy-=9.81*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;c.y+=c.vy*dt;c.obj.rotation.x+=c.turn[0]*dt;c.obj.rotation.y+=c.turn[1]*dt;c.obj.rotation.z+=c.turn[2]*dt
    const low=c.ground+(c.half||0);if(c.y<low){c.y=low;c.vy=c.vy<-1.4?-.28*c.vy:0;c.vx*=.55;c.vz*=.55;c.turn=c.turn.map(v=>v*.5);if(!c.vy){if(c.flat===undefined||abs(c.obj.rotation.x-c.flat)+abs(c.obj.rotation.z)<.03)c.rest=true}}
    // Large parts come to lie flat.
    if(c.flat!==undefined&&c.y<low+.25){const k=1-Math.exp(-dt*7),r=c.obj.rotation;r.x+=(c.flat-r.x)*k;r.z+=(0-r.z)*k}
   }
   c.obj.position.set(c.x-origin.x,c.y,c.z-origin.z)
  }
 }
 function loseWheel(i){
  const [w]=wheels[i],twin=w.clone();w.visible=false
  twin.position.set(0,0,0);toss(twin,V(homes[i][0].x+.15*sign(homes[i][0].x),.4,homes[i][0].z),s.damage.hits.at(-1),{wheel:true,roll:0});const c=chunks.at(-1),co=Math.cos(s.yaw),si=sin(s.yaw),v=max(3,abs(s.v)*.6+4)
  c.vx=si*v+co*sign(homes[i][0].x)*1.6;c.vz=co*v-si*sign(homes[i][0].x)*1.6;c.ground=s.y
 }
 // A torn-off mirror folds into the door and disappears.
 const torn=[false,false]
 function tear(side){
  torn[side]=true;const way=side?-1:1,door=car.getObjectByName(side?'FrontRight':'FrontLeft'),inverse=car.matrixWorld.clone().invert()
  door.traverse(o=>{
   if(!o.isMesh||!o.geometry.attributes.position)return
   const g=o.geometry,position=g.attributes.position,to=inverse.clone().multiply(o.matrixWorld),back=to.clone().invert()
   for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(to)
    if(p.x*way<.845||p.y<.955||p.z<.3||p.z>1)continue
    if(!saved.has(position))saved.set(position,[position.array.slice(),g.attributes.normal?.array.slice(),g.attributes.normal])
    p.set(.84*way,.97,.74).applyMatrix4(back);position.setXYZ(i,p.x,p.y,p.z)
   }
   position.needsUpdate=true
  })
 }
 // --- Bare metal and scratches in the paint ---
 const marks=Array.from({length:8},()=>new T.Vector4(0,0,1,0)),u={uMarks:{value:marks},uScratch:{value:new T.Vector2()},uShell:{value:new T.Matrix4()},uBurn:{value:0}}
 {
  const before=paintwork.onBeforeCompile
  paintwork.onBeforeCompile=(shader,renderer)=>{
   before.call(paintwork,shader,renderer);Object.assign(shader.uniforms,u)
   shader.vertexShader='uniform mat4 uShell;varying vec3 vShell;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vShell=(uShell*modelMatrix*vec4(transformed,1.)).xyz;')
   shader.fragmentShader=`varying vec3 vShell;uniform vec4 uMarks[8];uniform vec2 uScratch;uniform float uBurn;
float chip(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
float flake(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(chip(i),chip(i+vec2(1,0)),f.x),mix(chip(i+vec2(0,1)),chip(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 {
  float harm=0.;
  for(int i=0;i<8;i++)if(uMarks[i].w>0.)harm=max(harm,uMarks[i].w*(1.-smoothstep(uMarks[i].z*.35,uMarks[i].z,distance(vShell.xz,uMarks[i].xy))));
  float flank=(vShell.x>0.?uScratch.x:uScratch.y)*smoothstep(.82,.9,abs(vShell.x))*smoothstep(.3,.42,vShell.y)*smoothstep(.95,.8,vShell.y);
  if(harm+flank>.01){
   // Long thin scratches down to the primer, a dull scuffed haze around them, and bare metal in the deepest ones
   // Across the scratches: height on the sides, width on the bonnet. Lines finer than a pixel fade to their average.
   vec3 lie=normalize(cross(dFdx(vShell),dFdy(vShell)));float wave=flake(vShell.zy*vec2(1.7,3.))*.05;
   vec2 along=vec2(vShell.z+vShell.x*.6,mix(vShell.y,vShell.x*1.1+vShell.z*.25,smoothstep(.5,.8,abs(lie.y)))+wave);float size=fwidth(along.y),clear=1.-smoothstep(.25,.8,size*150.);
   float fine=flake(vec2(along.x*.9+3.,along.y*210.))*.6+flake(vec2(along.x*2.1,along.y*95.))*.4,band=flake(vec2(along.x*.7+9.,along.y*17.));
   float cross2=mix(.5,flake(vec2((vShell.x+vShell.y*.5)*3.,(vShell.y-vShell.x*.7+vShell.z*.4)*130.)),clear);fine=mix(.5,fine,clear);
   float side=flank*smoothstep(.35,.75,band),front=harm*smoothstep(.3,.8,flake(vShell.zy*vec2(7.,9.)+vShell.x*6.));
   float cut=max(smoothstep(.98-side*.55,1.06-side*.45,fine+.22*band),smoothstep(1.-front*.4,1.04-front*.3,cross2)),haze=clamp(max(side,front)*.4,0.,.4),bare=smoothstep(.6,1.,cut)*step(.5,band);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.55+vec3(.05),haze);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.2,.205,.21),vec3(.42,.43,.45),bare),cut*.85);roughnessFactor=mix(roughnessFactor,.62,max(haze,cut));
  }
  // Paint burns off from the engine bay outwards.
  float burnt=smoothstep(.0,.25,uBurn*1.5-(1.-smoothstep(.75,1.9,vShell.z))-.25*flake(vShell.xz*6.)-.2*smoothstep(.75,.4,vShell.y));
  if(burnt>0.){
   vec2 lay=vShell.xz+vShell.yx*vec2(.8,.6);float spot=flake(lay*7.)*.6+flake(lay*19.)*.4,fine=flake(lay*70.),blister=smoothstep(0.,.35,burnt)*(1.-smoothstep(.5,.95,burnt)),old=smoothstep(.45,1.,uBurn)*smoothstep(.55,1.9,vShell.z);
   vec3 char=mix(vec3(.009),vec3(.03,.026,.024),fine),ash=mix(vec3(.17,.165,.16),vec3(.085,.043,.024),smoothstep(.3,.75,spot+.3*fine-.1));
   vec3 done=mix(char,ash,old*smoothstep(.25,.6,spot*.6+fine*.4));
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(done,vec3(.1,.05,.022)*(.5+fine),blister),burnt);roughnessFactor=mix(roughnessFactor,.95,burnt);}
 }`)
  }
  paintwork.customProgramCacheKey=()=>before.toString()+'wreck';paintwork.needsUpdate=true
 }
 // --- Tyres without air: the part below the road spreads sideways. Worked out relative to the car alone, so speed cannot pull the tyre off its rim ---
 const letters=wheels.map(([w])=>w.getObjectByName('Lettering')||{}),rubber=new T.MeshStandardMaterial({color:0x0c0c0d,roughness:.95,side:T.DoubleSide})
 const flats=wheels.map(([wheel],i)=>{
  const tire=wheel.children.find(o=>o.material?.name==='Tire')||wheel,w={uFlat:{value:0},uRag:{value:0},uX:{value:new T.Vector4()},uY:{value:new T.Vector4()},uUp:{value:V()},uSide:{value:V()}},m=tire.material=tire.material.clone()
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,w)
   shader.fragmentShader='uniform float uRag;varying vec3 vTyre;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(uRag>.05){float a=atan(vTyre.y,vTyre.z),h=fract(sin(floor(a*2.4+vTyre.x*2.)*12.9)*43758.5),e=.09*sin(a*31.+vTyre.x*40.)+.06*sin(a*53.);if(length(vTyre.yz)>.272&&(h*.85+e+.1<uRag||uRag>.985))discard;}`)
   shader.vertexShader='varying vec3 vTyre;uniform float uFlat,uRag;uniform vec4 uX,uY;uniform vec3 uUp,uSide;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vTyre=position;
 if(uRag>.05)transformed.x+=uRag*.05*sin(atan(position.y,position.z)*5.)*smoothstep(.27,.36,length(position.yz));
 if(uFlat>.01){float low=max(0.,.004-dot(uY,vec4(position,1.)));transformed+=uUp*low+uSide*sign(dot(uX,vec4(position,1.)))*(low*.9+.03*uFlat*smoothstep(-.02,.12,.15-dot(uY,vec4(position,1.))));}`)
  }
  m.customProgramCacheKey=()=>'flat'
  const place=new T.Matrix4()
  return {uniforms:w,update(){
   wheel.updateMatrix();place.copy(wheel.matrix);if(tire!==wheel){tire.updateMatrix();place.multiply(tire.matrix)}
   const e=place.elements;w.uX.value.set(e[0],e[4],e[8],e[12]-wheel.position.x);w.uY.value.set(e[1],e[5],e[9],e[13])
   place.invert();const f=place.elements;w.uUp.value.set(f[4],f[5],f[6]);w.uSide.value.set(f[0],f[1],f[2])
  }}
 })
 // --- Cracks spread from the point of the blow over the windscreen or the rear window ---
 const cracks=[null,null]
 function crackSheet(rear){
  const pos=[],uv=[],inverse=car.matrixWorld.clone().invert(),a=V(),b=V(),c=V()
  car.traverse(o=>{
   if(!o.isMesh||o.material.name!=='Glazing'||o.parent.name!=='Body')return
   const g=o.geometry,P=g.attributes.position,I=g.index?.array,to=inverse.clone().multiply(o.matrixWorld)
   for(let i=0;i<(I?I.length:P.count);i+=3){
    ;[a,b,c].forEach((v,k)=>v.fromBufferAttribute(P,I?I[i+k]:i+k).applyMatrix4(to))
    const z=(a.z+b.z+c.z)/3,y=(a.y+b.y+c.y)/3
    q.crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize()
    if(y<.86||z>1.2||abs(q.x)>.65||(rear?z>-1:z<.1))continue
    for(const v of [a,b,c]){pos.push(v.x,v.y+.004,v.z+(rear?-.002:.003));uv.push(v.x/1.5+.5,rear?(-v.z-1)/.95:(v.z-.1)/1)}
   }
  })
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const seed=s.damage.crackSeed||.5;let k=seed*1e6;const r=()=>(k=(k*16807+11)%2147483647)/2147483647
  const map=canvasMap(1024,1024,x=>{
   const cx=1024*(.25+.5*r()),cy=1024*(.3+.4*r()),rays=16+r()*14|0,ends=[]
   x.strokeStyle='#eef6ff';x.lineCap='round'
   for(let i=0;i<rays;i++){
    let ang=i/rays*2*PI+(r()-.5)*.25,px=cx,py=cy;const path=[[cx,cy]],long=5+r()*17
    x.lineWidth=.8+r()*1.8;x.beginPath();x.moveTo(px,py)
    for(let j=0;j<long;j++){ang+=(r()-.5)*.35;px+=Math.cos(ang)*(20+r()*22);py+=sin(ang)*(20+r()*22);x.lineTo(px,py);path.push([px,py])}
    x.stroke();ends.push(path)
   }
   // Rings between neighbouring cracks, close together near the blow
   for(let j=1;j<13;j++)for(let i=0;i<rays;i++){const A=ends[i][j],B=ends[(i+1)%rays][j];if(!A||!B||r()<j*.06)continue;x.lineWidth=.6+r();x.beginPath();x.moveTo(...A);x.quadraticCurveTo((A[0]+B[0])/2+r()*10,(A[1]+B[1])/2+r()*10,...B);x.stroke()}
   const fog=x.createRadialGradient(cx,cy,0,cx,cy,110);fog.addColorStop(0,'#f2f8ffd8');fog.addColorStop(.5,'#eaf3ff50');fog.addColorStop(1,'#eaf3ff00');x.fillStyle=fog;x.fillRect(0,0,1024,1024)
  })
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}));mesh.userData.bag=true;mesh.layers.set(1);car.add(mesh);return mesh
 }
 // --- Airbags ---
 const cloth=new T.MeshStandardMaterial({color:0xc9c7c0,roughness:.96,side:T.DoubleSide,vertexColors:true})
 // Sewn fabric: round cushions with a seam ring and folds, curtains made of upright tubes. Folds are shaded into the colour because the cabin light is soft.
 function sewn(curtain){
  const g=new T.SphereGeometry(1,72,48),P=g.attributes.position,color=[]
  for(let i=0;i<P.count;i++){
   p.fromBufferAttribute(P,i);let shade
   if(curtain){const tube=abs(sin(p.z*PI*3.5)),long=Math.cbrt(p.z),high=Math.sign(p.y)*Math.pow(abs(p.y),.45);p.set(p.x*(.45+.55*tube),high,long*.5+p.z*.5);shade=.5+.5*Math.sqrt(tube)}
   else{
    const r=hypot(p.x,p.y),a=Math.atan2(p.y,p.x),fold=sin(a*11+2*sin(a*3))*smooth(r,.35,.95),ring=Math.exp(-(((r-.5)/.022)**2)),crease=.5*sin(p.x*9+4*sin(p.y*5))*sin(p.y*7+1)
    p.multiplyScalar(1+.035*fold+.02*crease-.03*ring);shade=.86+.14*fold+.08*crease-.3*ring-.3*smooth(r,.72,1)
   }
   shade*=.8+.2*p.y;P.setXYZ(i,p.x,p.y,p.z);color.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeVertexNormals();return g
 }
 const cushion=sewn(false),curtain=sewn(true)
 const bags=[['front',.395,.985,.27,.29,.29,.17,.95,.36],['front',-.39,1,.47,.29,.25,.24,.93,.68],['left',.665,1.2,-.3,.055,.16,.82,1.33,-.3],['right',-.665,1.2,-.3,.055,.16,.82,1.33,-.3]].map(([kind,x,y,z,w,h,l,y0,z0])=>{
  const m=new T.Mesh(kind==='front'?cushion:curtain,cloth);m.userData={bag:true,kind,size:[w,h,l],y,z,y0,z0};m.position.set(x,y,z);m.visible=false;m.castShadow=m.receiveShadow=true;m.layers.set(1);if(kind==='front'&&x>0)m.rotation.x=.35;car.add(m);return m
 })
 // --- Bits on the road ---
 const count=360,bits=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshStandardMaterial({roughness:.4,metalness:.2}),count),list=Array.from({length:count},()=>null),dummy=new T.Object3D(),tint=new T.Color()
 bits.frustumCulled=false;bits.castShadow=true;for(let i=0;i<count;i++)bits.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));bits.setColorAt(0,tint);scene.add(bits);let next=0,flying=false
 function scatter(hit,news){
  const co=Math.cos(s.yaw),si=sin(s.yaw),glass=/glass|window|Wind|light/i.test(news)?.5:.2
  for(let i=0,many=min(150,4+hit.force*9);i<many;i++){
   const r=Math.random,kind=r()<glass?0:r()<.14?1:2,x=hit.x+(r()-.5)*hit.wide*.8*abs(hit.nz),z=hit.z+(r()-.5)*hit.wide*.8*abs(hit.nx),out=hit.force*(.1+.35*r())
   const vx=s.lateral*.6-hit.nx*out+(r()-.5)*3,vz=s.v*.6-hit.nz*out+(r()-.5)*3,size=(kind?.015+.085*r()**3:.006+.007*r())
   list[next]={x:s.x+x*co+z*si,z:s.z+z*co-x*si,y:s.y+.35+r()*.5,vx:vx*co+vz*si,vz:vz*co-vx*si,vy:1+r()*3,ground:s.y,spin:[r()*6,r()*6,r()*6],turn:8*(r()-.5),size:[size,size*(kind?.18:.8),size*(1+r()*(kind?1.6:.2))]}
   bits.setColorAt(next,kind===0?tint.set(0xbfd8dd):kind===1?tint.copy(paintwork.color):tint.set(0x15161a));next=(next+1)%count
  }
  bits.instanceColor.needsUpdate=true;flying=true
  if(hit.force>3)blaze.sparks({x:s.x+hit.x*co+hit.z*si,z:s.z+hit.z*co-hit.x*si,y:s.y+.5},min(50,hit.force*4|0),si*s.v*.5,co*s.v*.5)
 }
 function restore(){
  for(const [k,o] of Object.entries(hung)){drop({obj:o});delete hung[k]}lost.clear()
  for(const [g,I] of cut){g.index.array.set(I);g.index.needsUpdate=true}cut.clear();chunks.splice(0).forEach(drop)
  for(const l of loose.list){l.at.copy(l.home);l.moved=0}
  for(const m of under){m.position.set(0,0,0);m.quaternion.identity()}
  for(const m of bags)m.userData.puffed=false
  for(const [w] of wheels)w.visible=true
  // Pieces of the car can share their points, so shapes are kept by list of points.
  for(const [at,[a,b,normal]] of saved){at.array.set(a);at.needsUpdate=true;if(b){normal.array.set(b);normal.needsUpdate=true}}
  work=[];saved.clear();torn.fill(false);seen=0;marks.forEach(m=>m.set(0,0,1,0));wheels.forEach((l,i)=>l.forEach((o,j)=>{o.position.copy(homes[i][j]);o.rotation.z=0}))
  cracks.forEach((m,i)=>{if(m){m.removeFromParent();m.geometry.dispose();m.material.map.dispose();m.material.dispose();cracks[i]=null}})
  list.fill(null);bits.visible=flying=false
 }
 const lean={y:0,pitch:0,roll:0},drops=[0,0,0,0],strips=[0,0,0,0]
 // Drawn once at no size while the game loads, so that the first crash does not wait for the graphics card.
 let at=[NaN,NaN],warm=3,warmth=3,drip=0
 for(const m of under)m.visible=true
 for(const m of bags){m.visible=true;m.scale.setScalar(1e-5)}
 return {lean,
  // Called with the car already at its place in the picture
  update(dt,now,camera){
   const D=s.damage
   if(D!==shown){restore();shown=D}
   while(seen<D.count){
    const hit=D.hits[D.hits.length-(D.count-seen)]
    if(hit){work.push(bend(hit));marks[seen%8].set(hit.x+hit.nx*hit.depth,hit.z+hit.nz*hit.depth,.3+hit.wide*.35+hit.depth,min(1,.45+hit.depth*1.3));scatter(hit,D.news.join())}
    seen++
   }
   if(work.length&&work[0].next().done)work.shift()
   if(!work.length)D.mirrors.forEach((v,i)=>{if(v&&!torn[i])tear(i)})
   D.screens.forEach((v,i)=>{if(v&&!cracks[i]&&!work.length)cracks[i]=crackSheet(!!i);if(cracks[i]){cracks[i].material.opacity=.35+.5*v;cracks[i].material.color.setScalar(.12+.88*s.daylight)}})
   u.uScratch.value.set(...D.scratch);u.uShell.value.copy(car.matrixWorld).invert()
   let y=0,pitch=0,roll=0
   wheels.forEach((l,i)=>{
    const {flat,bend,toe,off}=D.wheels[i],f=flats[i],u=f.uniforms.uFlat,{rag}=D.wheels[i];u.value=off?0:u.value+clamp(+flat-u.value,-1,dt*1.2)
    if(off&&l[0].visible&&!work.length)loseWheel(i)
    const drop=drops[i]=off?.2:(.068+.018*rag)*u.value;y-=drop/4;pitch+=drop/6*(i<2?1:-1);roll-=drop/3.4*(i%2?-1:1)
    l.forEach((o,j)=>{if(bend){o.rotation.y+=toe*1.6;if(!j)o.rotation.z=bend*.09}})
    f.uniforms.uRag.value=rag;letters[i].visible=rag<.12
    // Strips of rubber fly off, then the rim itself grinds along.
    if(!flat)strips[i]=0
    while(strips[i]<4&&rag>.2+strips[i]*.22){
     strips[i]++;const g=new T.CylinderGeometry(.35,.35,.13+.12*Math.random(),9,1,true,0,.7+Math.random()),strip=new T.Group();g.rotateZ(PI/2);g.translate(0,0,-.3);strip.add(new T.Mesh(g,rubber));toss(strip,V(homes[i][0].x,.3,homes[i][0].z-.3),{x:homes[i][0].x,nx:0,nz:0,force:2},{vy:1.5+Math.random()*2})
    }
    if(rag>.8&&!off&&abs(s.v)>2&&!D.flip&&Math.random()<dt*28){const co=Math.cos(s.yaw),si=sin(s.yaw),{x,z}=homes[i][0];blaze.sparks({x:s.x+x*co+z*si,z:s.z+z*co-x*si,y:s.y+.02},3,si*s.v*.45,co*s.v*.45)}
    f.update()
    // The brake disc grinds over the road.
    if(off&&abs(s.v)>1.5&&Math.random()<dt*50){const co=Math.cos(s.yaw),si=sin(s.yaw),{x,z}=homes[i][0];blaze.sparks({x:s.x+x*co+z*si,z:s.z+z*co-x*si,y:s.y+.03},3,si*s.v*.4,co*s.v*.4)}
   })
   // The body leans, the other wheels stay on the road.
   wheels.forEach((l,i)=>l.forEach((o,j)=>{const [a,b]=wheelAt[i];o.position.y=homes[i][j].y-(D.wheels[i].off?0:drops[i])-(D.flip||D.wheels[i].off?0:clamp(y-a*pitch+b*roll,-.13,.13))}))
   Object.assign(lean,{y,pitch,roll});trail(s)
   if(warm)warm--
   else for(const m of bags){
    const on=D.bags[m.userData.kind];m.visible=!!on;if(!on)continue
    // Bursts out of its cover, overshoots, then goes limp.
    const {size:[w,h,l],y,z,y0,z0}=m.userData,t=max(0,now-D.bagTime-.012),side=m.userData.kind!=='front',out=min(1,t/.055),fill=out*(1+.16*sin(min(1,t/.13)*PI)*(1-out*.4)),limp=smooth(t,.35,2.4),empty=smooth(t,2.6,7),flap=(1-limp)*.05*sin(t*160)*Math.exp(-t*14)
    const wide=.06+.94*Math.pow(fill,1.5)
    m.scale.set(w*(side?fill:wide)*(1-(side?.1:.3)*limp-(side?0:.22)*empty),h*wide*(1+flap)*(1-(side?.1:.3)*limp-(side?0:.22)*empty),l*(side?wide:.2+.8*fill)*(1-(side?0:.55)*limp-(side?0:.25)*empty))
    m.position.y=y0+(y-y0)*out-(side?0:.13*limp+.1*empty);m.position.z=z0+(z-z0)*fill
    if(!m.userData.puffed&&t>.03){m.userData.puffed=true;blaze.powder(z,m.position.x,y+.05);blaze.powder(z,m.position.x*.8,y+.1)}
   }
   for(const m of under)m.visible=warmth>0||(/^Underbody|^Exhaust/.test(m.name)?!!D.flip:/^Rear|Silencer/.test(m.name)?D.rear>.04:D.front>.04||D.hood||s.opening.Hood>0)
   if(warmth)warmth--
   soot(D);u.uBurn.value=D.burn;bay.material.color.copy(bayColor).multiplyScalar(1-.85*min(1,D.burn*2))
   // Drops fall from the broken part.
   drip+=dt*((D.oil&&D.oilLevel>0?7*D.oil+2:0)+(D.leak&&D.coolant>0?8*D.leak+2:0))
   for(;drip>1;drip--){
    const oil=D.oil&&D.oilLevel>0&&(!D.leak||D.coolant<=0||Math.random()<.5),a=(oil?1.5:2-D.front)+(Math.random()-.5)*.12,b=(oil?-.12:.2)+(Math.random()-.5)*.1,co=Math.cos(s.yaw),si=sin(s.yaw)
    list[next]={x:s.x+a*si+b*co,z:s.z+a*co-b*si,y:s.y+.2,vx:si*s.v,vz:co*s.v,vy:0,ground:s.y,spin:[0,0,0],turn:0,size:[.007,.014,.007],drop:true};bits.setColorAt(next,oil?tint.set(0x120c06):tint.set(0x4fa07c));bits.instanceColor.needsUpdate=true;next=(next+1)%count;flying=true
   }
   fly(dt);blaze.update(camera,dt)
   if(flying||bits.visible&&(at[0]!==origin.x||at[1]!==origin.z)){
    at=[origin.x,origin.z];flying=false;bits.visible=true
    list.forEach((b,i)=>{
     if(b?.drop&&b.y<=b.ground+.01)b=list[i]=null
     if(!b){dummy.scale.setScalar(0);dummy.updateMatrix();bits.setMatrixAt(i,dummy.matrix);return}
     if(b.y>b.ground+.01||b.vy>0){
      flying=true;b.vy-=9.81*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.spin[0]+=b.turn*dt;b.spin[1]+=b.turn*.7*dt
      if(b.y<b.ground+.01){b.y=b.ground+.01;b.vy=b.vy<-1.5?-.3*b.vy:0;b.vx*=.5;b.vz*=.5;if(!b.vy)b.spin[0]=b.spin[2]=0}
     }
     dummy.position.set(b.x-origin.x,b.y,b.z-origin.z);dummy.rotation.set(...b.spin);dummy.scale.set(...b.size);dummy.updateMatrix();bits.setMatrixAt(i,dummy.matrix)
    });bits.instanceMatrix.needsUpdate=true
   }
  }}
}
