import {laybys,local,spot,survey} from './course.mjs'
import {stops} from './stops.mjs'
import {carve,waterAt} from './waters.mjs'

// Shape of the ground, shared by the drawing and the physics.
function hash2(ix,iz){
 let n=Math.imul(ix,374761393)+Math.imul(iz,668265263)
 n=(n^(n>>>13))|0;n=Math.imul(n,1274126177)
 return ((n^(n>>>16))>>>0)/4294967296
}
export function noise2(x,z){
 const ix=Math.floor(x),iz=Math.floor(z)
 let fx=x-ix,fz=z-iz
 fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz)
 const a=hash2(ix,iz),b=hash2(ix+1,iz),c=hash2(ix,iz+1),d=hash2(ix+1,iz+1)
 return (a+(b-a)*fx)+(c-a+(a-b-c+d)*fx)*fz
}
export function fbm(x,z,oct=4){
 let sum=0,amp=.5,freq=1,norm=0
 for(let i=0;i<oct;i++){sum+=amp*noise2(x*freq,z*freq);norm+=amp;amp*=.5;freq*=2.03}
 return sum/norm
}
export function ridge(x,z,oct=4){
 let sum=0,amp=.5,freq=1,norm=0
 for(let i=0;i<oct;i++){const v=1-Math.abs(noise2(x*freq,z*freq)*2-1);sum+=amp*v*v;norm+=amp;amp*=.5;freq*=2.07}
 return sum/norm
}
export const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}

// --- Ground height: a flat road corridor between wooded foothills ---
export const ground=-.028
// Distance to the nearest road or parking area at the place terrainY was last asked about
const edge={d:0}
// Position in the frame of a parking area close by.
function area(x,z){
 const l=laybys.find(l=>(l.x-x)**2+(l.z-z)**2<40000)
 return l&&{...local(l,x,z),y:l.y,deep:stops[l.stop].deep}
}
export function inPit(x,z,pad=0){const q=area(x,z);return !!q&&q.x>-q.deep-pad&&q.x<2+pad&&q.z>-56-pad&&q.z<66+pad}
export function terrainY(x,z){return carve(x,z,land(x,z))}
function land(x,z){
 const {d,field,hill,town,desert,coast,out}=survey(x,z)
 const q=area(x,z),pit=q?Math.hypot(Math.max(0,-q.deep-q.x,q.x-2),Math.max(0,-56-q.z,q.z-66)):Infinity
 // Far from the road the nearest stretch may already climb: a stop keeps its own height.
 if(pit<d)spot.y=q.y
 const {y}=spot
 const eff=Math.min(d,pit),blend=smooth(16+17*town,29+31*town,eff)
 // Close by the ground follows the road, in town as far as its buildings reach, further out it runs smoothly between all stretches. Under the road it keeps clear of the surface.
 const base=y+(field-y)*blend+ground-.1*(1-smooth(5,9,eff))
 edge.d=eff
 if(eff<=11)return base
 // Shallow drainage ditch just off the shoulder (11.0..13.8 m)
 const ditch=-.28*(1-town)*Math.sin(Math.min(1,(eff-11)/2.8)*Math.PI)
 // Mossy roadside embankment & undulating foothills, lower on a hill road for the view
 const bank=smooth(13.2,28,eff)*(1.4+fbm(x*.018,z*.018,3)*4.8)*(1-hill*.8)*(1-town)*(1-desert*.6)*(1-coast*.5)*(1-out)
 const hills=smooth(28,135,eff)*(fbm(x*.006+4.2,z*.006-1.7,4)*24+ridge(x*.0038,z*.0038,3)*14)*(1-hill*.6)*(1-town*.9)*(1-desert*.75)*(1-out)
 return base+ditch+bank+hills
}
// The ground is drawn as flat triangles between points TILE/CELLS apart. The wheels stand on exactly those.
export const TILE=100,CELLS=14
const step=TILE/CELLS,nodes=new Map()
function node(i,j){
 const k=i+','+j
 // A choice at a crossing can change ground far away, so old points are not kept for long.
 if(!nodes.has(k)){if(nodes.size>64)nodes.clear();nodes.set(k,terrainY(i*step,j*step))}
 return nodes.get(k)
}
export function height(x,z){
 terrainY(x,z)
 const {d}=edge,{y}=spot
 if(d<9)return y
 const u=x/step,v=z/step,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,b=node(i+1,j),c=node(i,j+1)
 let h
 if(f+g<1){const a=node(i,j);h=a+f*(b-a)+g*(c-a)}
 else{const e=node(i+1,j+1);h=e+(1-f)*(c-e)+(1-g)*(b-e)}
 return y+(h-y)*smooth(9,11,d)
}
// How deep the water is over ground of this height: sea, river or lake. The road above a river is dry.
export function waterDepth(x,z,y){
 survey(x,z);if(spot.d<9)return 0
 const level=waterAt(x,z,6)??(spot.sea!==undefined&&spot.out>.4?spot.sea:undefined)
 return level===undefined?0:Math.max(0,level-y)
}
// Where somebody on foot stands, or undefined: the water is too deep there.
export function footing(x,z){
 const y=height(x,z);survey(x,z)
 return waterDepth(x,z,y)>.6?undefined:y
}
// A town street has fences. Elsewhere only a steep drop or the sea is worth a guardrail.
export function railed(p,side){
 return p.bridge||((p.rails??={})[side]??=p.town>.5||survey(p.x+side*40*p.nx,p.z+side*40*p.nz).field<p.y-5)
}
