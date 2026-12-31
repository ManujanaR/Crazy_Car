import * as T from 'three'
import {canvasMap} from './track.js'

// Sky drawn from the colours of the hour: sun, moon, stars and drifting clouds.
export function sky(world,scene,renderer,photo){
 // A plain gradient where custom shaders are not available
 if(!renderer?.isWebGLRenderer){
  let shown
  return (s,l)=>{
   const key=[...l.zenith,...l.horizon].map(v=>Math.round(v*40)).join();if(key===shown)return
   shown=key;world.background?.dispose?.()
   const css=c=>new T.Color(...c).getStyle(),t=canvasMap(64,256,c=>{const g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,css(l.zenith));g.addColorStop(1,css(l.horizon));c.fillStyle=g;c.fillRect(0,0,64,256)})
   t.mapping=T.EquirectangularReflectionMapping;world.background=world.environment=t
  }
 }
 const size=256,noise=new Uint8Array(size*size*4)
 {
  let seed=47;const cell=Float32Array.from({length:4096},()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const at=(x,y,n)=>cell[(x%n+(y%n)*57+n*131)&4095],soft=t=>t*t*(3-2*t)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   let v=0,a=.5
   for(const n of [4,8,16,32,64]){const x=i*n/size,y=j*n/size,p=x|0,q=y|0,f=soft(x-p),g=soft(y-q);v+=a*((at(p,q,n)*(1-f)+at(p+1,q,n)*f)*(1-g)+(at(p,q+1,n)*(1-f)+at(p+1,q+1,n)*f)*g);a*=.5}
   noise.fill(Math.min(255,v*264),4*(i+j*size),4*(i+j*size)+4)
  }
 }
 const map=new T.DataTexture(noise,size,size);map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 const color=()=>({value:new T.Color()}),u={uZenith:color(),uHorizon:color(),uSun:color(),uDir:{value:new T.Vector3()},uClouds:{value:0},uDay:{value:1},uFlash:{value:0},uDrift:{value:new T.Vector2()},uNoise:{value:map},uPhoto:{value:photo}}
 const dome=disc=>{
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({uniforms:{...u,uDisc:{value:disc}},side:T.BackSide,depthTest:false,depthWrite:false,fog:false,
   vertexShader:`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
   fragmentShader:`varying vec3 vDir;uniform vec3 uZenith,uHorizon,uSun,uDir;uniform float uClouds,uDay,uFlash,uDisc;uniform vec2 uDrift;uniform sampler2D uNoise,uPhoto;
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 vec3 d=normalize(vDir);float h=max(d.y,0.),near=max(dot(d,uDir),0.),low=1.-smoothstep(.0,.35,uDir.y),over=smoothstep(.45,1.,uClouds);
 vec3 c=mix(uHorizon,uZenith,pow(max(h-.04,0.)/.96,mix(.5,.72,max(low,over))));
 // The low sun colours its side of the sky, the other side turns blue.
 float side=dot(normalize(d.xz+1e-4),normalize(uDir.xz+1e-4))*.5+.5;
 float dusk=low*smoothstep(-.22,.02,uDir.y)*(1.-over);
 c=mix(c,c*vec3(.72,.86,1.25),dusk*(1.-side)*.8*smoothstep(.05,.4,h));
 c+=uSun*(pow(near,7.)*.22*dusk+pow(near,90.)*.3*(1.-over)*smoothstep(-.12,.02,uDir.y));
 float night=pow(1.-uDay,2.);
 if(night>.02&&d.y>0.){
  vec3 g=floor(d*170.);float r=hash(g);vec3 f=fract(d*170.)-.5;
  c+=vec3(.75,.85,1.)*step(.991,r)*(.35+80.*(r-.991))*smoothstep(.45,.1,length(f))*night*.8*smoothstep(.02,.2,d.y);
  float m=dot(d,-uDir);c+=vec3(.75,.85,1.)*night*(smoothstep(.99965,.9998,m)*1.3*uDisc+pow(max(m,0.),350.)*.22);
 }
 if(d.y>.01){
  vec2 p=d.xz/(d.y+.14);
  float n=texture2D(uNoise,p*.055+uDrift).r*.62+texture2D(uNoise,p*.17+uDrift*1.7).r*.28+texture2D(uNoise,p*.6+uDrift*2.6).r*.1;
  float cover=mix(.66,.16,uClouds),k=smoothstep(cover,cover+.2,n)*smoothstep(.01,.12,d.y);
  float thick=smoothstep(cover+.05,cover+.42,n);
  vec3 bright=mix(uHorizon*1.12+uSun*.16*smoothstep(-.06,.15,uDir.y),uHorizon*.92,over),shade=mix(uHorizon*.62+uZenith*.16,uHorizon*.55,over);
  vec3 cloud=mix(bright,shade,thick)+uSun*pow(near,5.)*.3*dusk*(1.-thick);
  // Fair weather: the clouds of a real sky, more of them as it closes. Bad weather covers them with a drawn layer.
  vec2 e=vec2(fract(atan(d.z,d.x)/6.2832+uDrift.x*.25),asin(min(d.y,1.))/1.5708);
  vec4 real=textureLod(uPhoto,e,0.);
  float fair=smoothstep(mix(.55,.12,smoothstep(0.,.45,uClouds)),.95,real.r)*smoothstep(.0,.05,d.y)*(1.-over);
  vec3 puff=mix(uHorizon*.58+uZenith*.2,uHorizon*1.12+uSun*.2*smoothstep(-.06,.15,uDir.y),smoothstep(.42,.92,real.g))+uSun*pow(near,5.)*.35*dusk;
  c=mix(c,puff,fair*.95);k*=over;
  c=mix(c,cloud,k*mix(.85,.96,over));c+=uFlash*k*thick*vec3(.5,.55,.75);
 }
 c+=uSun*uDisc*smoothstep(.99985,.99996,dot(d,uDir))*9.*(1.-over)*smoothstep(-.03,.0,uDir.y);
 gl_FragColor=vec4(d.y<0.?mix(uHorizon,uHorizon*.55,smoothstep(0.,-.25,d.y)):c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}))
  mesh.frustumCulled=false;mesh.renderOrder=-1000;return mesh
 }
 scene.add(dome(1))
 const room=new T.Scene(),pmrem=new T.PMREMGenerator(renderer);room.add(dome(0))
 let old,key,next=0
 return (s,l,dt)=>{
  u.uZenith.value.setRGB(...l.zenith);u.uHorizon.value.setRGB(...l.horizon);u.uSun.value.setRGB(...l.sun)
  u.uDir.value.set(s.sunAt.x,s.sunAt.y,s.sunAt.z).normalize();u.uClouds.value=s.sky.clouds;u.uDay.value=s.daylight;u.uFlash.value=s.flash
  u.uDrift.value.addScalar(dt*(.0006+.0035*s.sky.wind))
  // Reflections follow in steps: baking them takes a few milliseconds.
  const now=[Math.round(s.sunAt.y*30),Math.round(s.sunAt.x*8),Math.round(s.sky.clouds*9),Math.round(s.sky.rain*4),Math.round(s.sand*4)].join()
  if(now===key||dt&&(s.flash||s.time<next&&old))return
  key=now;next=s.time+1.5
  const map=pmrem.fromScene(room,0,.1,10);world.environment=map.texture;old?.dispose();old=map
 }
}
