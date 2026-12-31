import * as T from 'three'

// Water on the windows, seen from inside. Each drop shows the scene behind it upside down, taken from the picture just drawn.
// The wipers write down when their blades passed each angle, so exactly that area is clean and fills with drops again.
export function wetGlass(car,wipers,renderer,roof){
 const scene=new T.Scene(),panes=[],picture=new T.Vector2(),blades=wipers.blades
 scene.matrixWorldAutoUpdate=false
 // For every angle: when a blade was there, and how much snow had fallen until then
 const passed=new Float32Array(64*2*2).fill(-99),when=new T.DataTexture(passed,64,2,T.RGFormat,T.FloatType)
 const rest=new T.DataTexture(Uint16Array.from([...blades[0].rest,...blades[1].rest],v=>T.DataUtils.toHalfFloat(v)),32,2,T.RedFormat,T.HalfFloatType);rest.minFilter=rest.magFilter=T.LinearFilter;rest.needsUpdate=true
 let copy
 const u={uScene:{value:null},uSize:{value:picture},uTime:{value:0},uStop:{value:99},uRain:{value:0},uSnow:{value:0},uFlow:{value:0},uDrift:{value:0},uLight:{value:1},uWhen:{value:when},uRest:{value:rest},
  uShaft:{value:new T.Vector4(blades[0].x,blades[0].z,blades[1].x,blades[1].z)},uReach:{value:new T.Vector4(blades[0].inner,blades[0].outer,blades[1].inner,blades[1].outer)},uMost:{value:new T.Vector2(blades[0].most,blades[1].most)}}
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,glslVersion:null,
  vertexShader:`varying vec3 vP;varying float vSide;uniform mat4 uUnused;void main(){vec3 n=normalize(normal);vP=position;vSide=step(.62,abs(n.x));gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position+n*.003,1.);}`.replace('uniform mat4 uUnused;',''),
  fragmentShader:`varying vec3 vP;varying float vSide;uniform sampler2D uScene,uWhen,uRest;uniform vec2 uSize,uMost;uniform vec4 uShaft,uReach;uniform float uTime,uStop,uRain,uSnow,uFlow,uDrift,uLight;
vec3 hash3(vec2 p){vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9)));return fract(sin(q)*43758.5453);}
float front;
float blade(vec2 p,vec2 shaft,vec2 reach,float most,float row){
 vec2 d=vec2(p.x-shaft.x,p.y-shaft.y*1.166);float r=length(d);
 if(r<reach.x||r>reach.y)return 99.;
 float a=atan(d.y,d.x)-texture2D(uRest,vec2(r/.75,row)).r;a=mod(a+.5,6.28318)-.5;
 return a<0.||a>most?99.:uTime-texture2D(uWhen,vec2(a/1.9,row)).r;
}
// Seconds since a blade passed this point of the windscreen
float since(vec2 p){return front<.5?99.:min(blade(p,uShaft.xy,uReach.xy,uMost.x,.25),blade(p,uShaft.zw,uReach.zw,uMost.y,.75));}
// Drops that land, grow and stay until they are wiped. None land after the rain has stopped: offset to the centre and height
vec3 resting(vec2 p,float scale,float amount){
 vec2 id=floor(p*scale);vec3 r=hash3(id+scale);float life=7.*(.6+r.z),t=uTime/life+r.x*9.,k=floor(t),age=fract(t)*life;
 vec3 q=hash3(id+k*3.7+scale);if(q.z>amount||age<uStop)return vec3(0.);
 vec2 c=(id+.32+q.xy*.36)/scale;if(age>since(c))return vec3(0.);
 float size=(.13+.19*fract(q.z*37.))*min(1.,.35+age*.4)*smoothstep(life,life-.5,age)/scale;
 vec2 d=p-c;d.x*=1.+.35*sin(d.y*scale*5.+q.x*6.);float l=length(d)/size;
 return l<1.?vec3(d,sqrt(1.-l*l)):vec3(0.);
}
// Gathering enough water to run takes longer than the pause between two wipes.
// Drops that run down the glass, or up it at speed, and leave small ones behind
vec3 running(vec2 p,float scale,float amount){
 float column=floor(p.x*scale);vec3 r=hash3(vec2(column,scale));float y=(p.y-uFlow*(.6+r.y*.9))*2.2+r.z*7.,cell=floor(y);vec3 q=hash3(vec2(column,cell));
 if(q.z>amount||since(p)<8.+q.x*8.||uStop>1.+q.y*6.)return vec3(0.);
 float bend=sin(p.y*23.+q.x*20.)*.12+sin(p.y*57.+q.y*9.)*.05;
 vec2 c=vec2((column+.5+bend+(q.x-.5)*.3)/scale,p.y-(fract(y)-.5)/2.2),d=p-c;float size=.2/scale;
 vec2 e=d;e.y*=.72;float l=length(e)/size;if(l<1.)return vec3(d,sqrt(1.-l*l));
 float behind=-(fract(y)-.5)*sign(uDrift);
 if(behind>0.&&behind<.45){
  float step=.022,k=floor(p.y/step);vec3 b=hash3(vec2(column+k*7.1,cell));vec2 g=vec2(d.x-(b.x-.5)*.1/scale,p.y-(k+.5)*step);float m=length(g)/(size*(.18+.34*b.y)*(1.-behind*1.7));
  if(b.z<.75&&m<1.)return vec3(g,sqrt(1.-m*m));
 }
 return vec3(0.);
}
void main(){
 vec2 p=vSide>.5?vec2(vP.z,-vP.y):vec2(vP.x,vP.z<-1.?-vP.z*1.1:vP.z*1.166);front=(1.-vSide)*step(.5,vP.z);
 vec2 X=dFdx(p),Y=dFdy(p);float wet=max(uRain,uSnow*.7);
 vec3 a=running(p,15.,wet*.55);if(a.z<=0.)a=resting(p,21.,wet*.62);if(a.z<=0.)a=resting(p+.37,42.,wet*.75);if(a.z<=0.)a=resting(p+.71,88.,wet*.7);
 float wipe=since(p),film=wipe<.35?(1.-wipe/.35)*.1:0.;
 if(a.z<=0.&&film<=0.)discard;
 // From the glass back to pixels
 float det=X.x*Y.y-X.y*Y.x;vec2 px=vec2(Y.y*a.x-Y.x*a.y,X.x*a.y-X.y*a.x)/(abs(det)<1e-12?1e-12:det);
 float bulge=1.-a.z;vec2 off=-px*(4.+9.*bulge);off=clamp(off,-uSize*.09,uSize*.09);
 vec3 c=texture2D(uScene,clamp((gl_FragCoord.xy+off)/uSize,.004,.996)).rgb;
 if(a.z>0.){
  vec2 n=normalize(px+1e-5);c*=1.03-.5*pow(bulge,3.);c+=uLight*(.03+.2*smoothstep(.45,.9,n.y)*smoothstep(.35,.75,bulge)*smoothstep(1.,.85,bulge));
  c=mix(c,vec3(uLight*1.1),uSnow*.6);gl_FragColor=vec4(c,smoothstep(0.,.3,a.z)*.96);
 }else gl_FragColor=vec4(c+uLight*.07,film*4.);
}`})
 // Only the glass itself, not lamps and mirrors
 car.updateMatrixWorld(true)
 const inverse=car.matrixWorld.clone().invert(),list=[]
 car.traverse(o=>{if(o.isMesh&&o.material.name==='Glazing'&&/^(Body|Window|Rear)/.test(o.parent.name)||o===roof)list.push(o)})
 for(const o of list){
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(),to=inverse.clone().multiply(o.matrixWorld);g.applyMatrix4(to)
  const p=g.attributes.position,n=g.attributes.normal,pos=[],nor=[]
  for(let i=0;i<p.count;i+=3){
   const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3
   if(z>1.2||y<.84)continue
   for(let k=i;k<i+3;k++){pos.push(p.getX(k),p.getY(k),p.getZ(k));nor.push(n.getX(k),n.getY(k),n.getZ(k))}
  }
  if(!pos.length)continue
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  const mesh=new T.Mesh(geo,mat);mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;mesh.frustumCulled=false;scene.add(mesh)
  // Electric windows take their drops along.
  panes.push({mesh,source:o,back:to.invert()})
 }
 const fallen={value:0}
 let last=[0,0],before=0,rained=-99,level=0
 return {scene,panes,
  // What the snow on the glass needs to know about the wipers
  wiped:{uFallen:fallen,uWiped:u.uWhen,uWiperRest:u.uRest,uWiperShaft:u.uShaft,uWiperReach:u.uReach,uWiperMost:u.uMost},
  // Remember every angle the blades crossed since the last picture.
  update(s,sweep){
   const now=s.time;if(now<before){passed.fill(-99);rained=-99}
   fallen.value+=s.snowfall*Math.min(.1,Math.max(0,now-before))
   for(const [row,b] of blades.entries()){
    const a=last[row]/1.9*64,c=sweep*b.most/1.9*64
    if(a!==c)for(let i=Math.floor(Math.min(a,c));i<=Math.max(a,c)&&i<64;i++){passed[2*(row*64+i)]=now;passed[2*(row*64+i)+1]=fallen.value}
    last[row]=sweep*b.most
   }
   when.needsUpdate=true
   // The amount only sinks slowly, so the last drops are wiped or dry one by one.
   // On cold glass snow stays snow, on warm glass it melts to drops.
   const wet=Math.max(s.rainfall,s.snowfall*.7*(s.glassWarm||0));if(wet>.03)rained=now
   level=Math.max(wet,level-Math.max(0,now-before)*.05)
   const drift=.045-Math.sign(s.v)*(s.v/21)**2*.16;u.uDrift.value=drift;u.uFlow.value+=drift*Math.min(.1,Math.max(0,now-before));before=now
   u.uTime.value=now;u.uStop.value=now-rained
  },
  draw(s,camera,light){
   if(u.uStop.value>12)return
   renderer.getDrawingBufferSize(picture)
   if(copy?.image.width!==picture.x||copy.image.height!==picture.y){copy?.dispose();copy=new T.FramebufferTexture(picture.x,picture.y);copy.minFilter=copy.magFilter=T.LinearFilter;u.uScene.value=copy}
   u.uRain.value=level;u.uSnow.value=s.snowfall*(s.glassWarm||0);u.uLight.value=light
   for(const {mesh,source,back} of panes){mesh.visible=source.visible&&source.parent.visible;mesh.matrixWorld.multiplyMatrices(source.matrixWorld,back)}
   renderer.copyFramebufferToTexture(copy)
   const clear=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false
   try{renderer.render(scene,camera)}finally{renderer.autoClear=clear;renderer.shadowMap.autoUpdate=shadows}
  }}
}
