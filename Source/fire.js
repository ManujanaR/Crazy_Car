import * as T from 'three'
import {bank,canvasMap,loadEmbeddedTexture} from './track.js'
import {spread} from './damage.mjs'
import {cloud} from './dust.js'
import {origin} from './course.mjs'
const noise=`float grain(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
float cloudy(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+vec2(1,1)),f.x),f.y);}
float turbulent(vec2 p){return cloudy(p)*.5+cloudy(p*2.1+7.)*.28+cloudy(p*4.3+3.)*.15+cloudy(p*8.7)*.07;}
`
// Flames, dark smoke, sparks, the white powder of the airbags, and the puddles under a broken car
export function fires(car,rig,s,scene){
 const flame=canvasMap(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,31);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffffc0');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)})
 const uTime={value:0}
 // Filmed flames and smoke, 64 pictures each (Unity Labs, CC0)
 const burning=new T.MeshBasicMaterial({map:loadEmbeddedTexture(bank.flame),vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false})
 // The film ends flat at the bottom: fade it, so no flame stands on a hard edge.
 burning.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n float foot=fract(vMapUv.y*4.);diffuseColor.a*=smoothstep(.04,.2,foot);')}
 const billow=new T.MeshLambertMaterial({map:loadEmbeddedTexture(bank.wisp),vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide})
 billow.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',' vec4 wisp=texture2D(map,vMapUv);diffuseColor.a*=min(1.,wisp.a*1.5);diffuseColor.rgb*=.4+wisp.r*4.;')}
 const flames=cloud(scene,200,burning,[16,4,34]),embers=cloud(scene,90,new T.MeshBasicMaterial({map:flame,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false})),smoke=cloud(scene,300,billow,[8,8,16])
 // Light of the fire on the ground
 const glow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:flame,color:0xff7a22,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));glow.visible=false;scene.add(glow)
 // The small lamp under the dash lights the engine bay while it burns: one more lamp would slow down every surface.
 let lamp;car.traverse(o=>{if(o.isPointLight)lamp=o})
 const home=lamp&&{at:lamp.position.clone(),far:lamp.distance}
 const wobble=new T.PlaneGeometry(2.7,2.7).rotateX(-Math.PI/2)
 // The edge of a puddle follows the ground, so neighbouring puddles run together; small drops lie around it. Wet roads bring out the rainbow of thin oil.
 const uWet={value:0},pool=new T.MeshStandardMaterial({roughness:.16,metalness:0,envMapIntensity:.3,transparent:true,opacity:.93,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
 pool.onBeforeCompile=shader=>{
  shader.uniforms.uWet=uWet
  shader.vertexShader='varying vec4 vPool;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPool=vec4(position.xz,(instanceMatrix*vec4(position,1.)).xz);')
  shader.fragmentShader='varying vec4 vPool;uniform float uWet;\n'+noise+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {
  float r=length(vPool.xy),edge=1.-r+(turbulent(vPool.zw*7.)-.5)*.75+(turbulent(vPool.zw*26.)-.5)*.2;
  vec2 cell=fract(vPool.zw*11.)-.5;float drop=grain(vPool.zw*11.)>.9&&r<1.3?smoothstep(.34,.24,length(cell)):0.;
  float body=max(smoothstep(-.03,.05,edge),drop),oil=step(diffuseColor.g,.02);
  vec3 bow=.5+.5*cos(6.283*(turbulent(vPool.zw*3.)*3.+vec3(0.,.33,.67)));
  diffuseColor.rgb+=bow*bow*.1*uWet*oil*smoothstep(.35,.7,turbulent(vPool.zw*1.7+4.));diffuseColor.a*=body;if(diffuseColor.a<.01)discard;
 }`).replace('#include <opaque_fragment>','outgoingLight*=.32;\n#include <opaque_fragment>')
 }
 const count=90,wet=new T.InstancedMesh(wobble,pool,count),o=new T.Object3D(),tone={oil:new T.Color(0x0a0705),coolant:new T.Color(0x2f6b52)}
 wet.frustumCulled=false;wet.receiveShadow=true;wet.renderOrder=1;for(let i=0;i<count;i++){wet.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));wet.setColorAt(i,tone.oil)}scene.add(wet)
 const R=Math.random,place=(a,b,y)=>{const co=Math.cos(s.yaw),si=Math.sin(s.yaw);return {x:s.x+a*si+b*co,z:s.z+a*co-b*si,y:s.y+y+a*s.slope+b*s.bank}},go=()=>({vx:Math.sin(s.yaw)*s.v*.4,vz:Math.cos(s.yaw)*s.v*.4})
 let due=0,puff=0,warm=3,since=0,popped=0
 return {
  sparks(at,many,vx=0,vz=0){for(let i=0;i<many;i++)embers.add({...at,vx:vx+(R()-.5)*7,vy:1+R()*3.5,vz:vz+(R()-.5)*7,g:9.8,life:.25+R()*.55,size:.012+R()*.014,grow:0,tone:[3,1.7,.5],strength:1})},
  powder(a,b,y){for(let i=0;i<9;i++)smoke.add({...place(a+(R()-.5)*.3,b+(R()-.5)*.35,y+(R()-.5)*.2),vx:(R()-.5)*.8+go().vx*2.4,vy:.1+R()*.3,vz:(R()-.5)*.8+go().vz*2.4,life:2+R()*2.5,size:.07+R()*.08,grow:2.2,tone:[.85,.84,.8],strength:.13})},
  update(camera,dt){
   const D=s.damage,f=D.fire,far=spread(D),front=2.15-D.front,wind=s.sky.wind*1.6
   uTime.value=s.time
   if(D.smolder||D.burn){
    puff+=dt*(D.smolder?20:f?18+30*f+14*far:D.burn?9*(1.1-Math.min(1,(since+=dt)/90)):0);if(f)since=0
    for(;puff>1;puff--){
     // Thin white first, then grey, black over a big fire and grey-white again from the burnt wreck
     const thick=f>.3,dark=thick?.05+.09*R():f?.42-.8*f:D.smolder?.8-.03*D.smolder+.1*R():.55+.15*R(),edge=R()<.5?front-.05:front-1.25,cabin=R()<far*.7
     const at=cabin?place(.6-R()*2.4*Math.max(.3,far),(R()-.5)*1.3,1.3+f*.7):f>.25?place(front-R()*1.2,(R()-.5)*1.4,.95+f*1.1):R()<.5?place(edge,(R()-.5)*1.5,.8):place(front-R()*1.2,(R()<.5?-1:1)*.78,.84)
     smoke.add({...at,vx:go().vx+(R()-.5)*.5+wind,vy:.7+R()*.6+f*1.9,vz:go().vz+(R()-.5)*.5+wind*.35,life:1.8+R()*1.6+f*3,size:.16+R()*.14+f*.5,grow:2.6+f*2.2,tone:[dark,dark*.97,dark*.94],strength:thick?.95:D.smolder?.5:.4})
    }
   }
   if(f>0){
    due+=dt*(9+34*f+52*far)
    for(;due>1;due--){
     // Out of the gaps round the bonnet, the wheel arches and burning oil on the ground, later out of the windows and over the whole car
     const way=R(),side=R()<.5?1:-1,cabin=R()<far*.62,low=!cabin&&way<.2&&f>.3,arch=!cabin&&!low&&way<.2+.25*f
     const deep=R()*(.6+2.5*far),big=(cabin?.3+.42*far:low?.14+.12*f:arch?.16+.2*f:.1+.42*f)*(.65+.6*R())
     const at=cabin?R()<.55?place(.75-deep,side*(.62+R()*.2),.85+R()*.1):place(.8-deep,(R()-.5)*1.1,.95+R()*.35*far):low?place(front-.3-R()*1.6,(R()-.5)*1.7,.02):arch?place((R()<far*.5?-1.4:1.6)+(R()-.5)*.5,side*(.84+R()*.1),.35+R()*.2):place(front-R()*(.3+1.1*f),(R()<.5-.4*f?side*.72:(R()-.5)*(.6+.9*f)),.72+R()*.1)
     // The squares stand on the spot they burn from; the film itself makes the flames rise.
     at.y+=big*1.55
     flames.add({...at,vx:go().vx*1.6+wind*.12+(cabin||arch?side*Math.cos(s.yaw)*.12:0),vy:.12+.25*f*R(),vz:go().vz*1.6-(cabin||arch?side*Math.sin(s.yaw)*.12:0),life:.7+R()*.7,size:big,grow:.22,tall:1.9,tone:[1.7,1.5,1.3],strength:1.5})
     if(R()<.06*f)this.sparks(place(1.7-deep*far,(R()-.5)*1.4,1.1),1)
    }
   }
   // A tyre bursts
   if((D.popped||0)>popped)this.sparks(place(1.5,.9,.3),30)
   popped=D.popped||0
   glow.visible=f>.02
   const flick=.8+.12*Math.sin(s.time*13)+.08*Math.sin(s.time*29)
   if(glow.visible){const p=place(front+.3-far*2.2,0,.03);glow.position.set(p.x-origin.x,p.y+.02,p.z-origin.z);glow.scale.setScalar(4+7*f+5*far);glow.material.opacity=(.12+.5*f)*flick*(1.15-s.daylight)}
   if(lamp){if(f>0){lamp.position.set(0,1.25,front-.2-far*1.6);lamp.distance=9+5*far;lamp.color.set(0xff8a30);lamp.intensity=26*f*flick}else if(lamp.distance!==home.far){lamp.position.copy(home.at);lamp.distance=home.far}}
   wet.visible=warm>0||D.spills.length>0;if(warm)warm--
   if(D.spills.length||wet.userData.any){
    wet.userData.any=D.spills.length>0
    for(let i=0;i<count;i++){
     const p=D.spills[i];if(!p){o.scale.setScalar(0)}
     else{o.position.set(p.x-origin.x,p.y+.016,p.z-origin.z);o.rotation.set(-Math.atan(p.slope),p.yaw,Math.atan(p.bank),'YXZ');o.scale.setScalar(p.r*(p.n?.75+.55*((i*.37)%1):1));wet.setColorAt(i,tone[p.kind])}
     o.updateMatrix();wet.setMatrixAt(i,o.matrix)
    }
    wet.instanceMatrix.needsUpdate=wet.instanceColor.needsUpdate=true
   }
   uWet.value=s.wet*(1-s.snow)
   smoke.draw(camera,dt);flames.draw(camera,dt);embers.draw(camera,dt)
  }
 }
}
