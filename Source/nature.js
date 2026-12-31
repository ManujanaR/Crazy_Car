import * as T from 'three'
import {addWind,canvasMap,makeRng,loadEmbeddedTexture,snowy} from './track.js'

// Leaves and soil have no gloss. Without this a low sun would paint them silver.
const dull='#include <lights_physical_fragment>\n material.specularColor=vec3(.004);material.specularF90=.04;'

// Trees, bushes, grass and rocks from scans (Poly Haven, CC0), made small by scenery/bake.mjs.
export function nature(bank,wind,renderer){
 const index=JSON.parse(bank.index),bin=Uint8Array.from(atob(bank.nature),c=>c.charCodeAt(0)).buffer
 function geo(name){
  const {n,scale,at}=index[name],[p,q,t,c,i]=[Int16Array,Int8Array,Float32Array,Uint8Array,Uint16Array].map((C,k)=>new C(bin,...at[k])),g=new T.BufferGeometry(),pos=new Float32Array(n*3)
  for(let k=0;k<n;k++)for(let j=0;j<3;j++)pos[k*3+j]=p[k*4+j]*scale
  for(const [key,data,size,unit] of [['position',pos,3,false],['normal',q,4,true],['uv',t,2,false],['color',c,4,true]])g.setAttribute(key,new T.BufferAttribute(data,size,unit))
  return g.setIndex(new T.BufferAttribute(i,1))
 }
 let loading=0
 const picture=(name,linear)=>{loading++;const t=loadEmbeddedTexture(bank[name],{repeat:[1,1],anisotropy:4,linear},()=>loading--);t.flipY=false;return t}
 // Leaves are lit as a whole crown from both sides, and stay dense when small in the picture.
 function foliage(mat,amp,dense=.3){
  if(amp)addWind(mat,wind,amp)
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.onBeforeCompile=(shader,r)=>{
   before.call(mat,shader,r)
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);nonPerturbedNormal=normal;')
    .replace('#include <alphatest_fragment>','vec2 texels=vMapUv*vec2(textureSize(map,0)),tx=dFdx(texels),ty=dFdy(texels);diffuseColor.a*=1.+'+dense.toFixed(2)+'*max(0.,.5*log2(max(dot(tx,tx),dot(ty,ty))));\n#include <alphatest_fragment>')
    .replace('#include <lights_physical_fragment>',dull)
  }
  mat.customProgramCacheKey=()=>key+'crown'+dense
  return snowy(mat,'leaves')
 }
 const cut={alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true,roughness:.8,envMapIntensity:.6}
 const leaf=(name,amp)=>foliage(new T.MeshStandardMaterial({...cut,map:picture(name),alphaMap:picture(name+'A',true)}),amp)
 const hard=(name,normal,o)=>snowy(new T.MeshStandardMaterial({map:picture(name),normalMap:normal?picture(normal,true):null,vertexColors:true,roughness:.94,...o}))
 const needles=leaf('needles',.2),leaves=leaf('leaves',.26),sprays=leaf('sprays',.22),fern=leaf('fern',.09),grass=leaf('grass',.5)
 const firBark=hard('firBark','firBarkN'),leafyBark=hard('leafyBark'),broadBark=hard('broadBark'),broadTrunk=hard('broadTrunk'),rock=hard('rock','rockN'),crag=hard('crag'),bush=hard('bush')
 // [near, from the middle distance]
 const forms={
  fir:[[['firWood',firBark],['firLeaf',needles]],[['firWoodLow',firBark],['firLeafLow',needles]]],
  spruce:[[['spruceWood',firBark],['spruceLeaf',needles]],[['spruceWoodLow',firBark],['spruceLeafLow',needles]]],
  pine:[[['pineWood',firBark],['pineLeaf',needles]],[['pineWoodLow',firBark],['pineLeafLow',needles]]],
  birch:[[['leafyWood',leafyBark],['leafyLeaf',leaves]],[['leafyWoodLow',leafyBark],['leafyLeafLow',leaves]]],
  alder:[[['broadTrunk',broadTrunk],['broadWood',broadBark],['broadLeaf',sprays]],[['broadTrunkLow',broadTrunk],['broadLeafLow',sprays]]]
 }
 for(const k in forms)forms[k]=forms[k].map(level=>level.map(([g,m])=>[geo(g),m]))
 // Far away a tree is two crossed pictures of itself, taken once at the start.
 const names=Object.keys(forms),W=256,H=512,sheet=new T.WebGLRenderTarget(W*names.length,H,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:4})
 const flat=foliage(new T.MeshStandardMaterial({...cut,alphaTest:.5,map:sheet.texture}),0,0)
 for(const [i,name] of names.entries()){
  let r=0,top=0;for(const [g] of forms[name][0]){g.computeBoundingBox();const b=g.boundingBox;r=Math.max(r,-b.min.x,b.max.x,-b.min.z,b.max.z);top=Math.max(top,b.max.y)}
  forms[name].size=[r,top]
  const pos=[],nor=[],uv=[],col=[],idx=[]
  for(const side of [0,1]){const n=pos.length/3;for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){pos.push(side?0:x*r,y*top,side?x*r:0);nor.push(side?0:x*.62,.45+.35*y,side?x*.62:0);uv.push((i+.5+x*.49)/names.length,y);col.push(1,1,1)};idx.push(n,n+1,n+2,n,n+2,n+3)}
  const g=new T.BufferGeometry();for(const [k,d,s] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.Float32BufferAttribute(d,s));g.setIndex(idx)
  forms[name].push([[g,flat]])
 }
 function photograph(){
  const room=new T.Scene();room.add(new T.AmbientLight(0xffffff,Math.PI*.9))
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear
  renderer.setRenderTarget(sheet);renderer.setClearColor(0x2c3a1c,0);renderer.clear();renderer.autoClear=false
  for(const [i,name] of names.entries()){
   const [r,top]=forms[name].size,camera=new T.OrthographicCamera(-r/.98,r/.98,top,0,.1,200),group=new T.Group();camera.position.set(0,0,100)
   for(const [g,m] of forms[name][0])group.add(new T.Mesh(g,m))
   room.add(group);sheet.viewport.set(i*W,0,W,H);sheet.scissor.set(i*W,0,W,H);sheet.scissorTest=true;renderer.setRenderTarget(sheet);renderer.render(room,camera);room.remove(group)
  }
  sheet.scissorTest=false;renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);renderer.autoClear=auto
 }
 // Soft shade on the ground under a tree, where the sky does not reach
 const shade=new T.MeshBasicMaterial({color:0,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,alphaMap:canvasMap(64,64,c=>{const g=c.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'#fff');g.addColorStop(.35,'#999');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,64,64)})})
 const disc=new T.PlaneGeometry(4.4,4.4).rotateX(-Math.PI/2).translate(0,.3,0)

 // Every tree is drawn by its distance, all of one kind together.
 const scene=new T.Group(),stock={};scene.name='wild'
 for(const name of names)stock[name]=[...forms[name],[[disc,shade]],forms[name][1]].map((parts,level)=>({parts,level,meshes:[],size:0}))
 function room(set,n){
  if(n<=set.size)return
  for(const m of set.meshes){scene.remove(m);m.dispose()}
  set.size=Math.ceil(n*1.4)+16
  set.meshes=set.parts.map(([g,mat],i)=>{
   const m=new T.InstancedMesh(g,mat,set.size);m.frustumCulled=false;m.castShadow=set.level===4;m.receiveShadow=set.level<2;scene.add(m)
   // The last version is never seen: it only throws the shadows.
   if(set.level===4){m.onBeforeShadow=()=>{m.count=set.drawn};m.onBeforeRender=()=>{m.count=0}}
   if(i===set.parts.length-1&&set.level<3)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(set.size*3),3)
   return m
  })
 }
 let last=[1e9,0],count=-1,mode
 function update(x,z,pieces,version,eco){
  if(loading===0){loading=-1;photograph()}
  if(Math.hypot(x-last[0],z-last[1])<5&&count===version&&mode===eco)return
  last=[x,z];count=version;mode=eco
  const near=eco?24:38,middle=eco?70:115
  for(const name of names){
   const found=[[],[],[],[],[]]
   for(const root of pieces){
    const t=root.userData.trees?.[name];if(!t)continue
    const ox=root.position.x,oz=root.position.z
    for(let i=0;i<t.matrix.length;i+=16){const d=Math.hypot(t.matrix[i+12]+ox-x,t.matrix[i+14]+oz-z),l=d<near?0:d<middle?1:2;found[l].push([d,root,i]);if(d<(eco?45:80))found[4].push([d,root,i])}
   }
   // Nearest first: what they hide is then not painted.
   for(const l of [0,1])found[l].sort((a,b)=>a[0]-b[0])
   found[3]=found[0]
   for(const [l,set] of stock[name].entries()){
    const list=found[l],n=list.length;room(set,n);set.drawn=n
    for(const mesh of set.meshes){
     mesh.count=n;mesh.visible=n>0;const a=mesh.instanceMatrix.array,c=mesh.instanceColor?.array
     for(let k=0;k<n;k++){
      const [,root,i]=list[k],t=root.userData.trees[name]
      for(let j=0;j<16;j++)a[k*16+j]=t.matrix[i+j]
      a[k*16+12]+=root.position.x;a[k*16+14]+=root.position.z
      if(c)for(let j=0;j<3;j++)c[k*3+j]=t.color[i/16*3+j]
     }
     mesh.instanceMatrix.needsUpdate=true;if(c)mesh.instanceColor.needsUpdate=true
    }
   }
  }
 }
 // Tufts cut from the picture of the scanned grass: three crossed ones make a clump.
 const tufts=[[.2,.03,.5,.56],[.585,.06,.8,.47],[.24,.57,.505,.95],[.6,.55,.795,.97],[.03,.55,.19,.95]]
 // One patch holds many tufts, spread over about three metres.
 const clump=(count,seed,...ids)=>{
  const pos=[],nor=[],uv=[],col=[],idx=[],{range}=makeRng(seed)
  for(let i=0;i<count*2;i++){
   const [a,b,c,d]=tufts[ids[i%ids.length]],at=i>>1,size=range(.75,1.25),w=(c-a)*1.5*size,h=(d-b)*.62*size,t=i*Math.PI/2+at*.7,n=pos.length/3,away=1.5*Math.sqrt((at+.5)/count),X=Math.cos(at*2.4)*away,Z=Math.sin(at*2.4)*away
   for(const [s,y] of [[-1,0],[1,0],[1,1],[-1,1]]){pos.push(X+Math.cos(t)*s*w+Math.sin(t)*y*.06,y*h-.03,Z+Math.sin(t)*s*w);nor.push(Math.cos(t)*s*.25,1,Math.sin(t)*s*.25);uv.push(s<0?a:c,y?b:d);const k=.8+.2*y;col.push(k,k,k)}
   idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  const g=new T.BufferGeometry();for(const [k,q,s] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.Float32BufferAttribute(q,s));return g.setIndex(idx)
 }
 return {scene,update,trees:new Set(names),fern,firBark,
  parts:{fern:[[geo('fern'),fern]],shrub:[[geo('bushWood'),bush],[geo('bushLeaf'),leaves]],grass:[[clump(11,3,0,1,2),grass]],tuft:[[clump(6,8,3,4,1),grass]],
   boulder0:[[geo('rock0'),rock]],boulder1:[[geo('rock1'),rock]],boulder2:[[geo('crag1'),crag]],stone0:[[geo('dry0'),hard('dry0')]],stone1:[[geo('dry1'),hard('dry1')]]}}
}

// Forest floor, meadow, gravel, sand and rock flow into each other. Each point of the ground says how much of each lies there.
export function floor(bank,forestMap){
 const map=n=>loadEmbeddedTexture(bank[n],{repeat:[1,1],anisotropy:8})
 const mat=new T.MeshStandardMaterial({map:forestMap,normalMap:loadEmbeddedTexture(bank.forestN,{repeat:[5,5],linear:true,anisotropy:4}),vertexColors:true,roughness:.96})
 const more={uMeadow:{value:map('meadow')},uGravel:{value:map('gravel')},uSand:{value:map('sand')},uCliff:{value:map('cliff')}}
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,more)
  shader.vertexShader='attribute vec4 lie;varying vec4 vLie;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLie=lie;')
  shader.fragmentShader='varying vec4 vLie;uniform sampler2D uMeadow,uGravel,uSand,uCliff;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
  // Two sizes of the same picture hide its repetition, and far away only the large one is left.
  vec2 p=vMapUv;float away=smoothstep(12.,90.,length(vViewPosition)),rough1=texture2D(map,p*.4+.37).g,rough2=texture2D(uGravel,p*1.2).g;
  // Only the pictures that lie here are read.
  vec2 px=dFdx(p),py=dFdy(p);
  #define SURFACE(t,k) mix(textureGrad(t,p*k,px*k,py*k).rgb,textureGrad(t,p*k*.2+.31,px*k*.2,py*k*.2).rgb,.35+.5*away)
  float shift=(rough1-.42)*1.5+(rough2-.3)*.7,field=smoothstep(.3,.7,vLie.w+shift*.6),dune=smoothstep(.3,.7,abs(vLie.y)+shift*.4),cliff=smoothstep(.35,.65,vLie.x+shift*.5),grit=smoothstep(.35,.65,vLie.z+shift*.5);
  vec3 soil=vec3(0.);
  if(field<.99)soil=SURFACE(map,5.)*vec3(.5,.55,.38);
  if(field>.01)soil=mix(soil,SURFACE(uMeadow,6.)*vec3(.44,.62,.34),field);
  // A share below 0 is the pale sand of a beach.
  if(dune>.01){vec3 dry=SURFACE(uSand,4.);soil=mix(soil,mix(dry*vec3(1.15,1.06,.92),dot(dry,vec3(.4,.5,.1))*vec3(1.6,1.45,1.12),step(vLie.y,0.)),dune);}
  if(cliff>.01)soil=mix(soil,SURFACE(uCliff,1.)*vec3(.9,.9,.95),cliff);
  if(grit>.01)soil=mix(soil,SURFACE(uGravel,6.)*vec3(.95),grit);
  diffuseColor.rgb*=soil*(.78+.5*rough1);`).replace('#include <color_fragment>','').replace('#include <lights_physical_fragment>',dull)
 }
 mat.customProgramCacheKey=()=>'floor'
 return mat
}
