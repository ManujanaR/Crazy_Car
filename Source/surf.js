import * as T from 'three'
import {canvasMap,makeRng} from './track.js'
import {terrainY} from './ground.mjs'
import {HALF,line,shore} from './waters.mjs'

// Moving water. The sea, lakes and rivers share one material with different settings; every point knows how deep the water is there.
const clock={uTide:{value:0},uStorm:{value:0},uRipple:{value:0}}
export const flow=(s,dt)=>{clock.uTide.value=(clock.uTide.value+dt)%6283;clock.uStorm.value=.12+.88*s.sky.wind;clock.uRipple.value=s.rainfall}
function ripples(){
 const size=256,rng=makeRng(5),waves=Array.from({length:26},()=>{const a=rng.range(0,6.283),k=Math.ceil(rng.range(1,11));return [Math.round(Math.cos(a)*k),Math.round(Math.sin(a)*k),rng.range(0,6.283),1/(1+k*.35)]})
 const normal=canvasMap(size,size,c=>{
  const img=c.createImageData(size,size)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   let x=0,y=0
   for(const [p,q,f,a] of waves){const s=Math.cos((p*i+q*j)/size*6.28318+f)*a;x+=p*s;y+=q*s}
   const n=4*(i+j*size);img.data.set([128+x*1.5,128+y*1.5,255,255],n)
  }
  c.putImageData(img,0,0)
 })
 normal.colorSpace=T.NoColorSpace;normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.anisotropy=4;return normal
}
let shared
// `run`: speed of the current along u in repeats of the picture a second, `swell`: height of the waves, `clear`: how fast the ground disappears with depth
export function water({deep,shallow,run=0,swell=0,clear=.8,foam=0}){
 const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.07,metalness:0,normalMap:shared??=ripples(),normalScale:new T.Vector2(.42,.42),envMapIntensity:1.15,transparent:true})
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,clock,{uDeep:{value:new T.Color(deep)},uShallow:{value:new T.Color(shallow)},uRun:{value:run},uSwell:{value:swell},uClear:{value:clear},uFoam:{value:foam}})
  // Long waves run towards the shore (falling u), steeper in a storm, and flatten out in the shallows.
  shader.vertexShader='attribute float aDepth;varying float vDepth,vCrest;uniform float uTide,uStorm,uSwell;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 float amp=uSwell*(.12+uStorm)*smoothstep(-.1,3.2,aDepth)*step(aDepth,50.);vec2 wA=vec2(6.2832,0.),wB=vec2(6.2832,6.2832),wC=vec2(12.5664,-6.2832);
 float a1=dot(uv,wA)+uTide*1.1,a2=dot(uv,wB)+uTide*1.37,a3=dot(uv,wC)+uTide*1.9;
 vCrest=(sin(a1)*.5+sin(a2)*.3+sin(a3)*.2);vDepth=aDepth+amp*vCrest+.1*sin(uTide*.55)*step(.001,uSwell);
 if(amp>0.){vec2 slope=(wA*cos(a1)*.5+wB*cos(a2)*.3+wC*cos(a3)*.2)*amp/40.;objectNormal=normalize(vec3(-slope.x*normal.y,1.,-slope.y));}else objectNormal=vec3(0.,1.,0.);`).replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.y+=amp*vCrest;')
  shader.fragmentShader=`varying float vDepth,vCrest;uniform vec3 uDeep,uShallow;uniform float uTide,uStorm,uRun,uSwell,uClear,uFoam,uRipple;
float wHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x),mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x),f.y);}
vec2 wRing(vec2 p,float t){vec2 i=floor(p),d=fract(p)-.5;float h=wHash(i),k=fract(t+h),l=length(d+vec2(h-.5,fract(h*7.)-.5)*.4);return normalize(d+1e-4)*sin((l-k*.5)*50.)*smoothstep(.09,0.,abs(l-k*.5))*(1.-k);}
`+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
 vec2 wa=vNormalMapUv*4.+vec2(uTide*(uRun>0.?uRun:.05),uTide*.031),wb=vNormalMapUv*1.7+vec2(uTide*(uRun>0.?uRun*.6:-.023),-uTide*.02);
 vec3 mapN=texture2D(normalMap,wa).xyz+texture2D(normalMap,wb).xyz-1.;
 // Far away the ripples blend into a rougher surface, otherwise they would flicker.
 float wFar=smoothstep(30.,260.,length(vViewPosition));mapN.xy*=normalScale*(.55+uStorm*.9)*(1.-.75*wFar);
 if(uRipple>.02&&wFar<.4)mapN.xy+=(wRing(vNormalMapUv*90.,uTide*1.3)+wRing(vNormalMapUv*63.+.4,uTide*1.7))*.6*uRipple*(1.-wFar*2.5);
 normal=normalize(tbn*vec3(mapN.xy,1.));
 float hide=1.-exp(-max(vDepth,0.)*uClear);diffuseColor.rgb=mix(uShallow,uDeep,1.-exp(-max(vDepth,0.)*uClear*.55));diffuseColor.a=mix(.25,.98,hide)*smoothstep(0.,.14,vDepth);
 roughnessFactor=mix(roughnessFactor,.2,wFar);
 if(uFoam>0.){
  float lace=wNoise(vNormalMapUv*70.+vec2(uTide*.25,0.))*.55+wNoise(vNormalMapUv*170.-vec2(0.,uTide*.2))*.45;
  // Lines of foam roll up the beach, white caps ride on the crests of a storm, and a river foams along its banks.
  float roll=uSwell>0.?.5+.5*sin(vDepth*4.2+uTide*1.1+lace*2.):.6,edge=smoothstep(uSwell>0.?.55+.95*uStorm:.5,.05,vDepth)*smoothstep(-.02,.08,vDepth);
  float white=smoothstep(.62,.9,lace*.75+edge*roll*.75)*edge+smoothstep(.45,.95,vCrest*.8+lace*.6-.25)*smoothstep(.45,.9,uStorm)*step(.001,uSwell);
  white=clamp(white*uFoam,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.9),white);diffuseColor.a=max(diffuseColor.a,white*.92);roughnessFactor=mix(roughnessFactor,.8,white);
 }`)
 }
 mat.customProgramCacheKey=()=>'water'
 return mat
}
// `way`: 1 where u grows with x, -1 where it falls
function sheet(pos,uv,depth,index,way=1){
 const g=new T.BufferGeometry(),up=new Float32Array(pos.length);for(let i=1;i<up.length;i+=3)up[i]=way
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(up,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aDepth',new T.Float32BufferAttribute(depth,1));g.setIndex(index);return g
}
const across=[-1.75,-1.35,-1.05,-.8,-.4,0,.4,.8,1.05,1.35,1.75].map(v=>v*HALF)
// The part of a river whose middle lies in this square of ground, or nothing
export function riverSheet(r,x0,z0,size,parts){
 const pos=[],uv=[],depth=[],index=[],w=across.length,step=size/parts
 for(let i=0;i<parts;i++){
  const c=line(r,x0+(i+.5)*step);if(c<z0||c>=z0+size||Math.abs(x0+size/2-r.x)>500)continue
  const k=pos.length/3
  for(const x of [x0+i*step,x0+(i+1)*step]){
   const m=line(r,x),lean=(line(r,x+3)-line(r,x-3))/6,l=Math.hypot(1,lean)
   for(const d of across){const X=x-d*lean/l,Z=m+d/l;pos.push(X-x0,r.level,Z-z0);uv.push((x-r.x)/26,d/26);depth.push(r.level-terrainY(X,Z))}
  }
  for(let j=0;j<w-1;j++)index.push(k+j,k+j+1,k+j+w,k+j+1,k+j+w+1,k+j+w)
 }
 return index.length?sheet(pos,uv,depth,index):null
}
const rings=[0,.35,.6,.78,.9,.98,1.06,1.16]
export function lakeSheet(q,x0,z0){
 const n=44,pos=[],uv=[],depth=[],index=[]
 for(const [k,f] of rings.entries())for(let i=0;i<n;i++){
  const a=i/n*Math.PI*2,edge=q.r-shore(q,q.x+Math.sin(a)*q.r,q.z+Math.cos(a)*q.r),X=q.x+Math.sin(a)*edge*f,Z=q.z+Math.cos(a)*edge*f
  pos.push(X-x0,q.level,Z-z0);uv.push(X%26/26+(X-q.x-(X%26-q.x%26))/26,(Z-q.z)/26);depth.push(q.level-terrainY(X,Z))
  if(k){const j=(i+1)%n,b=(k-1)*n,c=k*n;index.push(b+i,c+i,c+j,b+i,c+j,b+j)}
 }
 return sheet(pos,uv,depth,index)
}
// The sea from the shore to the horizon, fine near the beach. `rows`: points of the road.
const out=[9,15,20,25,30,35,40,46,53,61,71,84,102,130,175,240,420,1700]
export function* seaSheet(rows,start){
 const pos=[],uv=[],depth=[],index=[],X=Math.round(start.x/40)*40,Z=Math.round(start.z/40)*40,w=out.length
 for(const [n,a] of rows.entries()){
  for(const d of out){const x=a.x+a.shore*d;pos.push(x-start.x,a.sea,a.z-start.z);uv.push(a.shore*(x-X)/40,(a.z-Z)/40);depth.push(d>200?60:d>135?14:a.sea-terrainY(x,a.z))}
  if(n)for(let j=0;j<w-1;j++){const p=(n-1)*w+j,q=n*w+j;if(a.shore>0)index.push(p,q,p+1,p+1,q,q+1);else index.push(p,p+1,q,p+1,q+1,q)}
  if(n%4===3)yield
 }
 return sheet(pos,uv,depth,index,rows[0].shore)
}
// Falling water: long streaks that rush down in front of the scan
export function falling(){
 const mat=new T.MeshStandardMaterial({color:0xf2f7fa,roughness:.6,transparent:true,depthWrite:false,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,clock);shader.vertexShader='varying vec2 vDrop;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vDrop=uv;')
  shader.fragmentShader=`varying vec2 vDrop;uniform float uTide;
float dHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float dNoise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(dHash(i),dHash(i+vec2(1,0)),f.x),mix(dHash(i+vec2(0,1)),dHash(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float down=sqrt(1.-vDrop.y)*3.2-uTide*.95,veil=dNoise(vec2(vDrop.x*13.,down*2.2))*.55+dNoise(vec2(vDrop.x*34.,down*4.1))*.45,side=smoothstep(0.,.28,vDrop.x)*smoothstep(1.,.72,vDrop.x);
 diffuseColor.a=smoothstep(.32,.72,veil)*side*smoothstep(1.,.93,vDrop.y)*.85;`)
 }
 return mat
}
export function mirrorPool(){
 const pool={value:0},mat=new T.MeshStandardMaterial({color:0x6f7a82,roughness:.03,metalness:.8,transparent:true,envMapIntensity:1.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});mat.userData.pool=pool
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,clock,{uPool:pool})
  shader.vertexShader='varying vec3 vPool;varying vec2 vWithin;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWithin=uv*2.-1.;vPool=position;\n #ifdef USE_INSTANCING\n vPool=(instanceMatrix*vec4(position,1.)).xyz;\n #endif')
  shader.fragmentShader=`varying vec3 vPool;varying vec2 vWithin;uniform float uPool,uTide,uRipple;
float pHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float pNoise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(pHash(i),pHash(i+vec2(1,0)),f.x),mix(pHash(i+vec2(0,1)),pHash(i+vec2(1,1)),f.x),f.y);}
vec2 pRing(vec2 p,float t){vec2 i=floor(p),d=fract(p)-.5;float h=pHash(i),k=fract(t+h),l=length(d+vec2(h-.5,fract(h*7.)-.5)*.4);return normalize(d+1e-4)*sin((l-k*.5)*50.)*smoothstep(.09,0.,abs(l-k*.5))*(1.-k);}
`+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 float deepHere=1.-length(vWithin)+(pNoise(vPool.xz*1.6)-.5)*.7-(1.-uPool)*.95;
 diffuseColor.a=.78*smoothstep(0.,.16,deepHere)*smoothstep(1.,.86,length(vWithin));if(diffuseColor.a<.01)discard;
 vec2 rings=(pRing(vPool.xz*3.1,uTide*1.3)+pRing(vPool.xz*2.3+.4,uTide*1.7))*uRipple*.22*(1.-smoothstep(12.,40.,length(vViewPosition)));
 normal=normalize(normal+mat3(viewMatrix)*vec3(rings.x,0.,rings.y));`)
 }
 mat.customProgramCacheKey=()=>'pool';return mat
}
