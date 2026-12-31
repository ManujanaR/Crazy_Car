import * as T from 'three'
import {thaw} from './weather.mjs'

// Rain, snow and dust lying on a car. `film` is (wet, snow, dust): a uniform for the driver's car, one value per copy for all others.
const time={value:0}
// Drops only move and change while it rains.
export const weathering=(s,dt)=>{time.value=(time.value+dt*(.04+s.rainfall))%4000}
export function filmed(mat,own){
 const before=mat.onBeforeCompile,key=mat.customProgramCacheKey(),glass=/^(Glazing|Inner glass|glass)$/.test(mat.name)||mat.userData.glass
 // The driver's windscreen with its black border: the blades clear it. Of the other black parts only the ones outside get snow.
 const trim=own&&/^(Trim 11|Trim 25|Carbon 12)$/.test(mat.name),swept=own?.uWiped&&(glass||trim)
 mat.onBeforeCompile=(shader,renderer)=>{
  before.call(mat,shader,renderer);shader.uniforms.uFilmTime=time;if(own)Object.assign(shader.uniforms,own)
  shader.vertexShader=(own?'uniform mat4 uFilmHome;uniform vec3 uFilm;':'attribute vec3 aFilm;')+'varying vec3 vFilm,vFilmAt;varying mat3 vFilmAxes;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+(own
   ?' vFilm=uFilm;mat4 filmTo=uFilmHome*modelMatrix;vFilmAt=(filmTo*vec4(transformed,1.)).xyz;vFilmAxes=mat3(viewMatrix)*transpose(mat3(uFilmHome));'
   :' vFilm=aFilm;vFilmAt=transformed;vFilmAxes=mat3(modelViewMatrix)*mat3(instanceMatrix);'))
  shader.fragmentShader=`uniform float uFilmTime;${own?'uniform float uFilmOut;':''}varying vec3 vFilm,vFilmAt;varying mat3 vFilmAxes;float filmDull=0.;${swept?`
uniform float uFallen;uniform vec3 uFilmSky;uniform sampler2D uWiped,uWiperRest;uniform vec4 uWiperShaft,uWiperReach;uniform vec2 uWiperMost;
// Snow that has fallen since the blade was here. Same measure as in glass.js
float filmSince(vec2 shaft,vec2 reach,float most,float row,float rough){
 vec2 d=vec2(vFilmAt.x-shaft.x,(vFilmAt.z-shaft.y)*1.166);float r=length(d);if(r<reach.x||r>reach.y)return 999.;
 float a=atan(d.y,d.x)-texture2D(uWiperRest,vec2(r/.75,row)).r;a=mod(a+.5,6.28318)-.5+rough;return a<0.||a>most?999.:uFallen-texture2D(uWiped,vec2(a/1.9,row)).g;
}`:''}
vec3 filmHash(vec2 p){vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9)));return fract(sin(q)*43758.5453);}
float filmNoise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(filmHash(i).x,filmHash(i+vec2(1,0)).x,f.x),mix(filmHash(i+vec2(0,1)).x,filmHash(i+vec2(1,1)).x,f.x),f.y);}
// One drop per cell: how far from its middle in shares of its size, and its height there
vec3 filmBead(vec2 p,float scale,float amount){
 vec2 id=floor(p*scale);float k=floor(uFilmTime*.12+filmHash(id).y*9.);vec3 r=filmHash(id+k*3.7+scale);if(r.z>amount)return vec3(0.);
 vec2 d=(p*scale-id-.32-.36*r.xy)/(.12+.2*fract(r.z*37.));float l=dot(d,d);return l<1.?vec3(d,sqrt(1.-l)):vec3(0.);
}
vec3 filmRun(vec2 p,float scale,float amount){
 float c=floor(p.x*scale);vec3 r=filmHash(vec2(c,scale));float y=(p.y+uFilmTime*.14*(.4+r.x))*3.+r.z*9.,k=floor(y);vec3 q=filmHash(vec2(c,k));if(q.z>amount)return vec3(0.);
 vec2 d=vec2((fract(p.x*scale)-.5-.2*sin(p.y*31.+q.x*20.)*.6)/.22,(fract(y)-.3)*scale/3./(fract(y)>.3?.9:.3));float l=dot(d,d);return l<1.?vec3(d.x,d.y*.4,sqrt(1.-l)):vec3(0.);
}
`+shader.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
 vec3 film=vFilm;
 ${swept?`bool front=vFilmAt.z>.02&&vFilmAt.z<1.25&&abs(vFilmAt.y-1.257+.6*(vFilmAt.z-.6)+.129*vFilmAt.x*vFilmAt.x)<.05;
 ${trim?'if(uFilmOut<.5||!front&&abs(vFilmAt.x)<.9)film=vec3(0.);':''}
 // Snow does not break off along a ruler.
 float rough=(filmNoise(vFilmAt.xz*26.)-.5)*.05;
 if(front)film.y=min(film.y,min(filmSince(uWiperShaft.xy,uWiperReach.xy,uWiperMost.x,.25,rough),filmSince(uWiperShaft.zw,uWiperReach.zw,uWiperMost.y,.75,rough))/30.);`:''}
 if(film.x+film.y+film.z>.01){
  vec3 filmFace=normalize(normal*vFilmAxes),filmSide=abs(filmFace);float filmUp=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);${glass?'filmUp=abs(filmUp);':''}
  bool flatFace=filmSide.y>.5;vec2 fp=flatFace?vFilmAt.xz:filmSide.x>filmSide.z?vFilmAt.zy:vFilmAt.xy;
  float grain=filmNoise(fp*9.)*.6+filmNoise(fp*31.)*.4;
  // Dust gathers low on the doors and behind the wheels.
  float dusty=clamp(film.z*(.3+.75*smoothstep(1.05,.25,vFilmAt.y))*(.65+.7*grain),0.,.86)*(1.-.75*film.x)${glass?'*.6':''};
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.3,.19)*(.8+.4*grain),dusty);roughnessFactor=mix(roughnessFactor,.92,dusty);metalnessFactor*=1.-dusty;filmDull=dusty;
  ${glass?'diffuseColor.a=max(diffuseColor.a,dusty*.8);':''}
  if(film.x>.01${own&&glass?'&&uFilmOut>.5':''}){
   diffuseColor.rgb*=1.-.26*film.x${glass?'*0.':''};roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.16),.8*film.x);
   float px=max(fwidth(fp.x),fwidth(fp.y)),near=1.-smoothstep(.0035,.011,px);
   if(near>0.){
    vec3 b=flatFace?filmBead(fp,30.,film.x*.5):filmRun(fp,24.,film.x*.45);if(b.z<=0.)b=filmBead(fp+.37,58.,film.x*.72);if(b.z<=0.&&px<.005)b=filmBead(fp+.53,104.,film.x*.7);
    if(b.z<=0.&&px<.0025)b=filmBead(fp+.71,190.,film.x*.6);
    if(b.z>0.){
     vec3 lean=flatFace?vec3(b.x,0.,b.y):filmSide.x>filmSide.z?vec3(0.,b.y,b.x):vec3(b.x,b.y,0.);
     vec3 bent=normalize(normal*(b.z+.25)+vFilmAxes*lean*.85);normal=normalize(mix(normal,bent,near));
     #ifdef USE_CLEARCOAT
     clearcoatNormal=normal;
     #endif
     roughnessFactor=mix(roughnessFactor,.04,near);diffuseColor.rgb*=1.-.3*near*(1.-b.z);${glass?'diffuseColor.a=max(diffuseColor.a,.45*near);':''}
    }
   }
  }
  // Snow lies on what faces up, first in patches, and hides the shine below it.
  // Its edge follows one pattern over all faces, so it does not break where a side becomes a top.
  vec2 sp=vFilmAt.xz+vFilmAt.y*vec2(.8,.6);float flake=filmNoise(sp*13.)*.4+filmNoise(sp*47.+3.)*.35+filmNoise(sp*140.+7.)*.25;
  float cover=smoothstep(.36,.74,filmUp+(flake-.5)*.34)*smoothstep(grain*.62,grain*.62+.3,film.y);
  if(cover>.003){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92)*(.93+.1*grain),cover);roughnessFactor=mix(roughnessFactor,.9,cover);metalnessFactor*=1.-cover;filmDull=max(filmDull,cover);${glass?'diffuseColor.a=mix(diffuseColor.a,1.,cover);':''}${swept&&glass?'\n   // From inside the daylight shines through the snow.\n   if(uFilmOut<.5){diffuseColor.rgb*=mix(1.,.25,cover);totalEmissiveRadiance+=uFilmSky*(.8+.3*grain)*cover;}':''}}
 }`).replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
 #ifdef USE_CLEARCOAT
 material.clearcoat*=1.-filmDull;
 #endif`)
 }
 mat.customProgramCacheKey=()=>key+'film'+!!own+!!glass+!!trim+!!swept
 mat.needsUpdate=true;return mat
}
// The driver's own car: its paint, windows, lamps and roof
export function ownFilm(rig,car,more,wiped){
 const film={value:new T.Vector3()},pane={value:new T.Vector3()},home={value:new T.Matrix4()},sky={value:new T.Vector3()},out={value:0},done=new Set()
 const add=m=>{if(!done.has(m)&&/^(Deep metallic blue|Roof paint|Carbon 5|Trim 11|Trim 25|Carbon 12|Glazing|Inner glass|Headlight lens|Tail glass)$/.test(m.name)){done.add(m);filmed(m,{uFilm:/lass|Glazing|Trim/.test(m.name)&&!/^Tail/.test(m.name)?pane:film,uFilmHome:home,uFilmOut:out,uFilmSky:sky,...wiped})}}
 rig.traverse(o=>{for(const m of o.isMesh?[o.material].flat():[])add(m)});more.forEach(add)
 let warm=0
 return (s,inside,dt,light)=>{
  home.value.copy(car.matrixWorld).invert();out.value=+!inside
  const {wet,snow,dust}=s.film;film.value.set(wet,snow,dust)
  // Heating keeps the windows of a running car free, but only after a while.
  warm=s.glassWarm=thaw(warm,s,dt);if(light)sky.value.fromArray(light.horizon).multiplyScalar(.75)
  pane.value.set(wet,snow*(1-warm),dust*(1-.7*warm))
 }
}
