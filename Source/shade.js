import * as T from 'three'
// What the cabin sees around it: bright windows between dark pillars by day, strips and screens at night. In car space, +z is the front.
export function surroundings({night,color,glass}){
 const w=256,h=128,data=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat,strip=new T.Color(color),smooth=T.MathUtils.smoothstep
 const band=(v,a,b,soft)=>smooth(v,a-soft,a+soft)*(1-smooth(v,b-soft,b+soft))
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const phi=((i+.5)/w-.5)*2*Math.PI,up=((j+.5)/h-.5)*180,side=Math.atan2(Math.cos(phi),Math.sin(phi))*180/Math.PI,a=Math.abs(side),c=[0,0,0]
  const add=(k,r,g,b)=>{c[0]+=k*r;c[1]+=k*g;c[2]+=k*b}
  const pane=Math.max(band(a,-9,46,3)*band(up,1,31,2),band(a,60,112,3)*band(up,-3,27,2),band(a,120,143,3)*band(up,1,22,2),band(a,161,190,3)*band(up,3,17,2))
  if(night){
   add(.03,.55,.7,1);add(pane*.09,.6,.75,1)
   // Dash strip, door strips, both displays, climate bar and footwells.
   add((band(side,-52,-14,2)*band(up,-15,-12,.7)+band(a,58,125,4)*band(up,-17,-14,.8))*13,strip.r,strip.g,strip.b)
   add(band(side,-14,42,2)*band(up,-10,3,1.5)*1.5,.4,.6,1)
   add(band(side,-14,16,2)*band(up,-20,-16,.8)*4,side>0?.08:1,.12,side>0?1:.12)
   add(band(a,-9,60,14)*band(up,-80,-38,8)*.7,strip.r,strip.g,strip.b)
   add(band(a,120,190,12)*band(up,-20,15,8)*.1,.75,.85,1)
  }else{
   add(.2-.08*smooth(up,-20,10),1,.98,.95)
   const sky=smooth(up,2,14);add(pane*(1.5+4.6*sky),.93+.03*(1-sky),.98,1.04-.14*(1-sky))
   if(glass)add(band(up,58,92,8)*3.2,.92,.98,1.06)
  }
  for(let k=0;k<3;k++)data[4*(i+j*w)+k]=half(c[k]);data[4*(i+j*w)+3]=half(1)
 }
 const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.colorSpace=T.LinearSRGBColorSpace;t.needsUpdate=true
 return t
}
// Soft shadow in the low and covered parts of the cabin, woven carpet on the floor and suede on the headliner.
// shortcut: the shadow follows height and depth, not real light bounces; bake a light map if the cabin layout ever changes.
export function soften(materials){
 const uniforms={uInCar:{value:new T.Matrix4()},uCabinOn:{value:0},uSky:{value:.3},uLamp:{value:new T.Vector2()}}
 for(const m of materials){
  const before=m.onBeforeCompile,key=before.toString()+m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
   before.call(m,shader,renderer);Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='uniform mat4 uInCar;varying vec3 vIn,vFace;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 mat4 toCar=uInCar*modelMatrix;
 #ifdef USE_INSTANCING
 toCar=toCar*instanceMatrix;
 #endif
 vIn=(toCar*vec4(transformed,1.)).xyz;vFace=mat3(toCar)*objectNormal;`)
   shader.fragmentShader=`varying vec3 vIn,vFace;uniform float uCabinOn,uSky;uniform vec2 uLamp;
float speck(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
`+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 bool within=abs(vIn.x)<.86&&vIn.z>-1.55&&vIn.z<1.,cabin=uCabinOn>.5&&within;
 #ifdef CLOTH
 vec3 face=normalize(vFace);
 float carpet=cabin?(1.-smoothstep(.4,.46,vIn.y))*smoothstep(.3,.6,face.y):0.;
 float suede=cabin?smoothstep(1.2,1.26,vIn.y)*smoothstep(.3,.6,-face.y):0.;
 if(carpet+suede>0.){
  // Fade the fibres out where they would be smaller than a pixel.
  vec2 thread=vIn.xz*vec2(330.,250.);float near=1.-smoothstep(.35,1.1,max(fwidth(thread.x),fwidth(thread.y)));
  float pile=mix(.5,speck(thread)*.65+speck(thread*.37+9.)*.35,near),patchy=speck(vIn.xz*60.)*.1+.95;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.078,.08,.085)*(.25+1.5*pile)*patchy,carpet);diffuseColor.rgb*=mix(1.,.72+.56*pile,suede);
  roughnessFactor=mix(roughnessFactor,1.,max(carpet,suede));
 }
 #endif`).replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
 if(cabin)irradiance*=uSky;`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 if(within&&uLamp.x+uLamp.y>0.){
  // Two warm map lamps in the roof, each aimed at its own seat.
  vec3 n=normalize(vFace);
  for(int i=0;i<2;i++){
   float side=i==0?1.:-1.,on=i==0?uLamp.x:uLamp.y;vec3 to=vec3(side*.06,1.3,.24)-vIn;float d=length(to);to/=d;
   float beam=smoothstep(.55,.97,dot(-to,normalize(vec3(side*.42,-1.,-.32))));
   reflectedLight.directDiffuse+=on*vec3(1.,.74,.45)*diffuseColor.rgb*(max(dot(n,to),0.)*(.1+.9*beam)*.75+.03)/(d*d+.08);
  }
 }
 if(cabin){
  float open=mix(.5,1.,smoothstep(.34,1.,vIn.y));
  open*=1.-.42*smoothstep(.34,.6,vIn.z)*(1.-smoothstep(.7,.84,vIn.y));
  // The gaps beside the seats and the tunnel stay dark.
  open*=1.-.45*(1.-smoothstep(.5,.66,vIn.y))*smoothstep(.03,.0,abs(abs(abs(vIn.x)-.41)-.27)-.035);
  reflectedLight.indirectDiffuse*=open;float mirror=mix(open,1.,.25);
  // The dash hides most of the windshield from the low console.
  mirror*=1.-.72*(1.-smoothstep(.78,.86,vIn.y))*smoothstep(.5,.9,normalize(vFace).y);
  reflectedLight.indirectSpecular*=mirror;
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect*=mirror;
  #endif
 }`)
  }
  m.customProgramCacheKey=()=>key+'cabin'
  if(m.name==='Upholstery')m.defines={...m.defines,CLOTH:1}
  m.needsUpdate=true
 }
 return uniforms
}
