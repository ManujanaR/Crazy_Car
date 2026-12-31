import * as T from 'three'
import {pieces,take} from './parts.js'
import {wiping} from './weather.mjs'
const V=(...v)=>new T.Vector3(...v)
// Measured windshield surface, continued down to the wiper shafts.
const surface=(x,z)=>1.257-.6*(z-.6)-.129*x*x
// How far each blade turns. The one before the driver ends just short of the pillar.
const most=[1.7,1.5]
const axis=V(0,1,.6).normalize(),stretch=1.166
// The model includes both real wipers in their parked position. Turn them about their own shafts and keep them on the glass.
export function wipers(car,s){
 car.updateMatrixWorld()
 const trim=car.getObjectByName('Body').children.find(o=>o.material?.name==='Trim 25')
 const area=new T.Box3(V(-.76,.955,.88),V(.47,1.06,1.116))
 const right=({box:b})=>b.max.x<-.28||b.min.x<-.5||b.max.x<-.04&&b.min.z>1.05
 const arms=[[p=>!right(p),.41,1.09],[right,-.115,1.09]].map(([mine,x,z],i)=>{
  // Taking pieces renumbers the triangles, so search again for each arm.
  const mesh=take(car,trim,pieces(car,trim,area).filter(mine));mesh.name='Wiper'+'LR'[i];mesh.frustumCulled=false;car.add(mesh)
  const position=mesh.geometry.attributes.position,normal=mesh.geometry.attributes.normal,home=position.array.slice(),facing=normal.array.slice()
  let low=0
  for(let j=0;j<home.length;j+=3)if(home[j+2]<1.035)low=Math.min(low,home[j+1]-surface(home[j],home[j+2]))
  return {x,z,position,normal,home,facing,lift:.002-low}
 })
 function turn(w,angle){
  const c=Math.cos(angle),d=Math.sin(angle),n=V(),up=w.lift*Math.min(1,angle/.12)
  for(let i=0;i<w.home.length;i+=3){
   const hx=w.home[i],hy=w.home[i+1],hz=w.home[i+2],x=hx-w.x,z=(hz-w.z)*stretch
   const px=w.x+x*c-z*d,pz=w.z+(x*d+z*c)/stretch
   w.position.setXYZ(i/3,px,surface(px,pz)+hy-surface(hx,hz)+up,pz)
   n.fromArray(w.facing,i).applyAxisAngle(axis,-angle);w.normal.setXYZ(i/3,n.x,n.y,n.z)
  }
  w.position.needsUpdate=w.normal.needsUpdate=true
 }
 // Angle of each parked blade at 32 distances from its shaft, for the water it wipes away
 const blades=arms.map((w,i)=>{
  const rest=Array(32).fill(null)
  for(let j=0;j<w.home.length;j+=3){const x=w.home[j]-w.x,z=(w.home[j+2]-w.z)*stretch,k=Math.min(31,Math.hypot(x,z)/.75*32|0),a=Math.atan2(z,x);const old=rest[k],b=a>0?a-2*Math.PI:a;rest[k]=old?[Math.min(old[0],b),Math.max(old[1],b)]:[b,b]}
  let outer=0;rest.forEach((v,k)=>{if(v)outer=(k+1)*.75/32})
  // Close to the shaft there is only the arm.
  const good=rest.map((v,k)=>v&&k>8?(v[0]+v[1])/2:null),known=good.map((v,k)=>v===null?-1:k).filter(k=>k>=0)
  // The blade is straight, only its measured points jump.
  const full=good.map((v,k)=>v??good[known.reduce((a,b)=>Math.abs(b-k)<Math.abs(a-k)?b:a)])
  return {x:w.x,z:w.z,most:most[i],inner:.09,outer,rest:full.map((_,k)=>{const l=full.slice(Math.max(0,k-3),k+4);return l.reduce((a,b)=>a+b)/l.length})}
 })
 let phase=0,last=0,shown=0
 // One wipe is a full turn of the phase. A negative phase is the pause between intermittent wipes.
 const wipe=()=>{
  const d=T.MathUtils.clamp(s.time-last,0,.1);last=s.time
  const mode=wiping(s)
  if(mode||phase>0){
   phase+=d*(mode===3?6.3:4.2)
   if(phase>=Math.PI*2)phase=mode===1?-12:mode?phase-Math.PI*2:0
  }else phase=0
  const sweep=(1-Math.cos(Math.max(0,phase)))/2
  if(sweep!==shown){shown=sweep;turn(arms[0],sweep*most[0]);turn(arms[1],sweep*most[1])}
  return sweep
 }
 wipe.blades=blades
 return wipe
}
