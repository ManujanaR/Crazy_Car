import * as T from 'three'
import {lit,surfaces} from './physics.mjs'

// Rain, snow, sand and leaves in the air, and splashes on the road. The graphics card moves them all in a box around the camera.
export function falling(scene,car){
 const group=new T.Group();scene.add(group)
 const shared={uTime:{value:0},uCar:{value:new T.Matrix4()},uBeam:{value:0},uPlane:{value:new T.Vector4()},uTint:{value:new T.Color()}}
 function layer(mode,count,box,size,color,opacity){
  const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1),seeds=new Float32Array(count*4)
  geo.index=plane.index;geo.setAttribute('position',plane.attributes.position)
  for(let i=0;i<seeds.length;i++)seeds[i]=Math.random()
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));geo.instanceCount=count
  const u={...shared,uBox:{value:new T.Vector3(...box)},uShift:{value:new T.Vector3()},uStreak:{value:new T.Vector3(0,-.2,0)},uSize:{value:size},uColor:{value:new T.Color(color)},uAlpha:{value:opacity}}
  const mat=new T.ShaderMaterial({uniforms:u,defines:{MODE:mode,NEAR:mode===1?'1.1':'.5',GLOW:['1.35','1.9','1.2','.8'][mode]},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`attribute vec4 seed;uniform vec3 uBox,uShift,uStreak;uniform float uSize,uTime,uBeam;uniform mat4 uCar;uniform vec4 uPlane;varying vec2 vUv;varying float vFade,vLight;
float hash(float n){return fract(sin(n)*43758.5453);}
void main(){
 vUv=position.xy;vec3 p,q;
#if MODE==2
 // A splash lives a fifth of a second and comes back somewhere else on the ground.
 float t=uTime*4.5+seed.w*19.,k=floor(t),f=fract(t);
 p=vec3((hash(k*1.7+seed.x*91.)-.5)*uBox.x,0.,(hash(k*2.3+seed.y*77.)-.5)*uBox.z)+cameraPosition;
 p.y=uPlane.x+(p.x-uPlane.y)*uShift.x+(p.z-uPlane.z)*uShift.z+.03;
 q=p;p+=vec3(position.x,0.,position.y)*uSize*(.3+f)*(.6+seed.z);p.y+=.012;vFade=1.-f;
#else
 vec3 s=seed.xyz*uBox+uShift;
 #if MODE!=0
 s+=vec3(sin(uTime*(.8+seed.w)+seed.x*40.),0.,cos(uTime*(.7+seed.w)+seed.y*40.))*.35;
 #endif
 p=mod(s-cameraPosition,uBox)-uBox*.5+cameraPosition;q=p;
 vec3 eye=cameraPosition-p,axis=normalize(uStreak),side=normalize(cross(axis,normalize(eye)));
 #if MODE==3
 float a=uTime*(3.+seed.w*5.)+seed.x*30.;side=normalize(side+axis*sin(a));
 #endif
 p+=side*position.x*uSize*(.7+seed.w*.7)+(uStreak+axis*uSize*float(MODE!=0))*position.y;
 float d=length(eye);vFade=smoothstep(NEAR,NEAR*2.6,d)*(1.-smoothstep(uBox.x*.36,uBox.x*.5,d));
#endif
 // Nothing falls inside the car.
 vec3 c=(uCar*vec4(q,1.)).xyz;
 if(abs(c.x)<1.02&&c.y>-.2&&c.y<1.5&&abs(c.z)<2.55)vFade=0.;
 float z=c.z-2.2;vLight=uBeam*step(0.,z)*exp(-z*.07)*smoothstep(.75,.2,abs(c.x)/(z+2.))*smoothstep(3.2,.8,c.y);
 gl_Position=vFade>0.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
}`,
   fragmentShader:`uniform vec3 uColor,uTint;uniform float uAlpha;varying vec2 vUv;varying float vFade,vLight;
void main(){
#if MODE==0
 float a=(1.-abs(vUv.x)*2.)*smoothstep(.5,.2,abs(vUv.y));
#elif MODE==2
 float r=length(vUv)*2.,a=smoothstep(1.,.8,r)*smoothstep(.45,.8,r);
#elif MODE==3
 float a=step(abs(vUv.x)*2.,1.-4.*vUv.y*vUv.y);
#else
 float a=smoothstep(.5,.12,length(vUv));
#endif
 a*=uAlpha*vFade;if(a<.004)discard;
 gl_FragColor=vec4(uColor*(uTint*GLOW+vLight),a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`})
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=5;mesh.layers.set(1);group.add(mesh)
  return {mesh,u,count,box:u.uBox.value,opacity}
 }
 const rain=layer(0,5200,[30,16,30],.014,0xdce7f2,.5),snow=layer(1,5200,[30,16,30],.034,0xffffff,.92),splash=layer(2,900,[30,1,30],.11,0xdfeaf2,.4)
 const sand=layer(1,3800,[38,9,38],.03,0xd9b27a,.5),leaves=layer(3,90,[44,8,44],.1,0x8a6a2c,1)
 const speed=new T.Vector3()
 const update=(s,l,dt,eco)=>{
  const u=shared,wind=(1.5+11*s.sky.wind)*(1+.35*s.gust/Math.max(.1,s.sky.wind)),vx=Math.sin(s.yaw)*s.v+Math.cos(s.yaw)*s.lateral,vz=Math.cos(s.yaw)*s.v-Math.sin(s.yaw)*s.lateral
  u.uTime.value=s.time%1000;u.uCar.value.copy(car.matrixWorld).invert();u.uBeam.value=lit(s)&&!s.damage.lamps.slice(0,2).every(Boolean)?.9*(1.1-s.daylight):0
  u.uTint.value.setRGB(...l.horizon.map(v=>v*1.05+.012))
  // Wind blows across the road from the west.
  const show=(o,amount,vy,blow,shutter)=>{
   o.mesh.visible=amount>.01;if(!o.mesh.visible)return
   o.mesh.geometry.instanceCount=Math.ceil(o.count*Math.min(1,amount)*(eco?.45:1))
   speed.set(blow*wind,vy,blow*wind*.35)
   const shift=o.u.uShift.value.addScaledVector(speed,dt);for(const k of ['x','y','z'])shift[k]%=o.box[k]
   o.u.uStreak.value.set(speed.x-vx,vy,speed.z-vz).multiplyScalar(shutter)
  }
  show(rain,s.rainfall,-8.8,.45,1/42);show(snow,s.snowfall,-1.5,.35,1/110)
  show(sand,s.sand,-.5,1.5,1/70);show(leaves,(s.sky.wind-.55)*2.2*(1-s.sand)*(1-s.snow),-.7,.8,1/300)
  // Splashes lie on the plane under the car, only where the ground is hard and near.
  splash.mesh.visible=s.rainfall>.02&&!surfaces[s.surface].rough
  splash.mesh.geometry.instanceCount=Math.ceil(splash.count*Math.min(1,s.rainfall)*(eco?.4:1))
  const co=Math.cos(s.yaw),si=Math.sin(s.yaw);u.uPlane.value.set(car.parent.position.y,car.parent.position.x,car.parent.position.z,0)
  splash.u.uShift.value.set(s.slope*si+s.bank*co,0,s.slope*co-s.bank*si)
 }
 return update
}
