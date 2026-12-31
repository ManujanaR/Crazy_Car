import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {canvasMap} from './track.js'
import {weave} from './cabin.js'
// Corrections that bring the source model in line with photos of the production G90.
const V=(...p)=>new T.Vector3(...p)
const letters=(c,text,x,y,size,color,weight=800)=>{c.fillStyle=color;c.font=weight+' '+size+'px Arial, sans-serif';c.fillText(text,x,y)}

export function roundel(c,r){
 c.save();c.translate(r,r);c.fillStyle='#0a0b0d';c.beginPath();c.arc(0,0,r*.97,0,7);c.fill()
 c.strokeStyle='#c9cdd2';c.lineWidth=r*.045;c.beginPath();c.arc(0,0,r*.95,0,7);c.stroke()
 for(let i=0;i<4;i++){c.fillStyle=i%2?'#1277c4':'#f2f3f4';c.beginPath();c.moveTo(0,0);c.arc(0,0,r*.58,-Math.PI/2+i*Math.PI/2,i*Math.PI/2);c.fill()}
 c.beginPath();c.arc(0,0,r*.58,0,7);c.stroke()
 c.textAlign='center'
 for(const [i,k] of ['B','M','W'].entries()){c.save();c.rotate((i-1)*.72);letters(c,k,0,-r*.665,r*.3,'#f2f3f4');c.restore()}
 c.restore()
}
// M stripes and M5, outlined in silver over gloss black like the real badge.
function badge(){
 return canvasMap(512,128,c=>{
  c.transform(1,0,-.32,1,40,0)
  for(let i=0;i<3;i++){c.fillStyle=['#4aa8e8','#1c3f9e','#e3202c'][i];c.fillRect(20+i*42,20,38,88)}
  c.font='900 122px Arial, sans-serif';c.lineWidth=9;c.lineJoin='round';c.strokeStyle='#cfd4d9';c.fillStyle='#111316'
  c.strokeText('M5',150,107,300);c.fillText('M5',150,107,300)
 })
}
// A tapered bar with a narrower raised face, between two points on the wheel. The axle is x.
function bar(a,b,w0,w1,depth){
 const dir=b.clone().sub(a).setX(0).normalize(),side=V(0,-dir.z,dir.y),p=[]
 for(const [q,w] of [[a,w0],[b,w1]])for(const [k,x] of [[-1,-depth],[-1,-.004],[-.55,0],[.55,0],[1,-.004],[1,-depth]])p.push(q.clone().addScaledVector(side,k*w/2).add(V(x,0,0)))
 const pos=[],tri=(i,j,k)=>{for(const n of [i,j,k])pos.push(...p[n].toArray())}
 for(let i=0;i<5;i++){tri(i,i+1,i+7);tri(i,i+7,i+6)}
 for(const e of [0,6])for(let i=1;i<5;i++)e?tri(e,e+i+1,e+i):tri(e,e+i,e+i+1)
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g
}
// Style 951 M: five groups of two long outer spokes and an inner fork.
function spokes(){
 const at=(r,deg,x)=>V(x,r*Math.cos(deg*Math.PI/180),r*Math.sin(deg*Math.PI/180)),parts=[]
 for(let i=0;i<5;i++){
  const o=i*72
  for(const s of [-1,1]){
   parts.push(bar(at(.045,o+s*8,.092),at(.118,o+s*20.5,.1),.026,.023,.04))
   parts.push(bar(at(.112,o+s*20,.1),at(.281,o+s*25.5,.124),.023,.015,.036))
   parts.push(bar(at(.05,o+s*3,.094),at(.15,o+s*4.6,.104),.012,.012,.034))
   parts.push(bar(at(.147,o+s*4.4,.104),at(.281,o+s*9.6,.124),.0125,.0095,.032))
  }
 }
 const lathe=(points,n=96)=>{const g=new T.LatheGeometry(points.map(([r,x])=>new T.Vector2(r,x)),n);g.rotateZ(-Math.PI/2);g.deleteAttribute('uv');return g.toNonIndexed()}
 parts.push(lathe([[0,.09],[.036,.09],[.04,.095],[.058,.091],[.062,.05]],48))
 // Outer flange and the barrel behind the spokes.
 parts.push(lathe([[.255,-.1],[.262,.09],[.272,.112],[.279,.126],[.288,.129],[.294,.137],[.301,.137],[.303,.128]]))
 for(let i=0;i<5;i++){
  const a=(i*72+36)*Math.PI/180,g=new T.CylinderGeometry(.0105,.0125,.016,6);g.rotateZ(-Math.PI/2);g.translate(.088,.056*Math.cos(a),.056*Math.sin(a));g.deleteAttribute('uv');parts.push(g.toNonIndexed())
 }
 return mergeGeometries(parts)
}
function wheels(car){
 const alloy=new T.MeshPhysicalMaterial({color:0x0d0e10,metalness:.45,roughness:.27,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide});alloy.name='Wheel gloss'
 const cap=new T.MeshPhysicalMaterial({map:canvasMap(256,256,c=>roundel(c,128)),transparent:true,roughness:.25,clearcoat:1}),shape=spokes()
 const print=canvasMap(4096,128,c=>{
  c.textBaseline='middle';c.textAlign='center'
  for(const o of [0,2048]){
   c.fillStyle='#0b0c0d';c.fillRect(o+130,8,1050,112)
   c.save();c.translate(o+470,66);c.scale(1.35,1);letters(c,'MICHELIN',0,0,92,'#4c4f52',900);c.restore()
   c.save();c.translate(o+975,66);letters(c,'PILOT SPORT S 5',0,0,46,'#45484b');c.restore()
   for(let i=0;i<22;i++)for(let j=0;j<4;j++)if((i+j)%2===0){c.fillStyle='#0b0c0d';c.fillRect(o+1300+i*20,14+j*26,20,26)}
   letters(c,o?'295/35 ZR 21':'285/40 ZR 20',o+1910,66,40,'#3a3d40')
  }
 })
 print.anisotropy=8
 const decal=new T.MeshStandardMaterial({map:print,transparent:true,roughness:.8,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
 for(const id of ['FL','FR','RL','RR']){
  const wheel=car.getObjectByName('Wheel'+id),out=id[1]==='L'?1:-1
  for(const o of [...wheel.children])if(o.isMesh&&/^(Graphite wheels|Rim)/.test(o.material.name))wheel.remove(o)
  const tire=wheel.children.find(o=>o.material?.name==='Tire')
  const face=new T.Mesh(shape,alloy);if(out<0)face.rotation.y=Math.PI;face.position.x=out*(id[0]==='R'?.006:0);wheel.add(face)
  const hub=new T.Mesh(new T.CircleGeometry(.0345,48),cap);hub.position.x=out*(.0915+(id[0]==='R'?.006:0));hub.rotation.y=out*Math.PI/2;wheel.add(hub)
  // The lettering follows the measured sidewall.
  tire.updateWorldMatrix(true,false)
  const ray=new T.Raycaster(),profile=[]
  for(let r=.31;r<.3475;r+=.006){
   ray.set(tire.localToWorld(V(out,r,0)),V(-out,0,0));const h=ray.intersectObject(tire,false)[0]
   if(h)profile.push([r,tire.worldToLocal(h.point.clone()).x*out+.0012])
  }
  if(profile.length>2){
   const g=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),128);g.rotateZ(-Math.PI/2)
   const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
   const ring=new T.Mesh(g,decal);if(out<0)ring.rotation.y=Math.PI;ring.name='Lettering';wheel.add(ring)
  }
 }
}
// Panels meet without a shading step: average normals that are nearly parallel at shared points.
function smooth(g){
 const p=g.attributes.position,n=g.attributes.normal,at=new Map()
 for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*4000)).join();at.has(k)?at.get(k).push(i):at.set(k,[i])}
 const a=V(),b=V(),sum=V(),next=new Float32Array(n.array)
 for(const list of at.values())if(list.length>1)for(const i of list){
  a.fromBufferAttribute(n,i);sum.set(0,0,0)
  for(const j of list)if(b.fromBufferAttribute(n,j).dot(a)>.86)sum.add(b)
  sum.normalize().toArray(next,i*3)
 }
 n.array.set(next);n.needsUpdate=true
}
// The source texture has blank white tiles where the small cabin icons belong.
function icons(map){
 const {width:w,height:h}=map.image,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d');c.drawImage(map.image,0,0)
 const x0=Math.round(w*.365),y0=Math.round(h*.06),W=w-x0,H=Math.round(h*.885)-y0,data=c.getImageData(x0,y0,W,H).data,seen=new Uint8Array(W*H)
 const blank=i=>data[i*4]>150&&data[i*4+1]>120&&(data[i*4+2]>150||data[i*4+2]<40)&&data[i*4+3]>100
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let i=y*W+x;if(seen[i]||!blank(i))continue
  let X=x,Y=y;while(X+1<W&&blank(y*W+X+1)&&!seen[y*W+X+1])X++
  while(Y+1<H&&blank((Y+1)*W+x)&&blank((Y+1)*W+X))Y++
  for(let j=y;j<=Y;j++)seen.fill(1,j*W+x,j*W+X+1)
  const u=X-x+1,v=Y-y+1,r=Math.min(u,v)*.22
  c.fillStyle='#0e0f11';c.fillRect(x0+x-1,y0+y-1,u+2,v+2)
  if(r<1.5||r>7)continue
  c.strokeStyle='#a4a9ae';c.lineWidth=Math.max(1,r*.3);c.strokeRect(x0+x+u/2-r,y0+y+v/2-r*.7,2*r,1.4*r)
 }
 // Bright handles, spokes and pedals become brushed metal.
 c.fillStyle='#74777b';c.fillRect(Math.round(w*.332),Math.round(h*.965),Math.round(w*.044),h)
 // Pale vent tabs and fittings are black in the production cabin.
 c.globalCompositeOperation='multiply';c.fillStyle='#3c3d40'
 for(const [x,y,u,v] of [[.02,.09,.28,.085],[.05,.175,.065,.275],[.15,.59,.215,.065]])c.fillRect(x*w,y*h,u*w,v*h)
 c.globalCompositeOperation='source-over'
 map.image=canvas;map.needsUpdate=true
}
// Remove triangles whose centre, in car space, meets the test.
function cull(car,o,test){
 const p=o.geometry.attributes.position,I=o.geometry.index.array,out=[],a=V(),b=V()
 for(let i=0;i<I.length;i+=3){
  a.set(0,0,0);for(let k=0;k<3;k++)a.add(b.fromBufferAttribute(p,I[i+k]))
  if(!test(car.worldToLocal(o.localToWorld(a.divideScalar(3))),I[i]))out.push(I[i],I[i+1],I[i+2])
 }
 o.geometry.setIndex(out)
}
function front(car){
 // A grey pane covers the radar in the source model.
 for(const o of car.getObjectByName('Body').children)if(o.material?.name==='Glazing')cull(car,o,p=>p.z>2.3&&Math.abs(p.x)<.2&&p.y<.8)
 // Depth map of the front end at 1 mm, much faster than casting thousands of rays.
 const X0=-.6,Y0=.48,W=1200,H=420,depth=new Float32Array(W*H),painted=new Uint8Array(W*H),ray=new T.Raycaster(),q0=V()
 for(const id of ['Body','Hood'])car.getObjectByName(id).traverse(o=>{
  if(!o.isMesh||o.material.transparent||/^(Optic|Reflector)/.test(o.material.name))return
  const p=o.geometry.attributes.position,I=o.geometry.index,isPaint=+(o.material.name==='Deep metallic blue'),t=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++)car.worldToLocal(o.localToWorld(q0.fromBufferAttribute(p,i))).toArray(t,i*3)
  for(let i=0;i<I.count;i+=3){
   const [a,b,c]=[0,1,2].map(k=>I.getX(i+k)*3)
   if(Math.max(t[a+2],t[b+2],t[c+2])<2)continue
   const ax=(t[a]-X0)*1e3,ay=(t[a+1]-Y0)*1e3,bx=(t[b]-X0)*1e3,by=(t[b+1]-Y0)*1e3,cx=(t[c]-X0)*1e3,cy=(t[c+1]-Y0)*1e3
   const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(area)<1e-6)continue
   for(let y=Math.max(0,Math.ceil(Math.min(ay,by,cy)));y<=Math.min(H-1,Math.max(ay,by,cy));y++)for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));x<=Math.min(W-1,Math.max(ax,bx,cx));x++){
    const v=((x-ax)*(cy-ay)-(cx-ax)*(y-ay))/area,w=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/area
    if(v<0||w<0||v+w>1)continue
    const z=t[a+2]*(1-v-w)+t[b+2]*v+t[c+2]*w,n=y*W+x
    if(z>depth[n]){depth[n]=z;painted[n]=isPaint}
   }
  }
 })
 const probe=(x,y)=>{const i=Math.round((x-X0)*1e3),j=Math.round((y-Y0)*1e3),n=j*W+i;return i>=0&&j>=0&&i<W&&j<H&&depth[n]?{z:depth[n],paint:!!painted[n]}:null}
 // The light runs just inside the black kidney frame, found by looking for the painted edge around it.
 const steps=72,cx=.262,cy=.668
 for(const side of [1,-1]){
  let radii=[]
  for(let i=0;i<steps;i++){
   const a=i/steps*2*Math.PI;let r=.06
   for(;r<.3;r+=.003){const x=cx+r*Math.cos(a),h=probe(side*x,cy+r*Math.sin(a));if(x<.036||!h||h.paint)break}
   radii.push(r)
  }
  radii=radii.map((_,i)=>[-1,0,1].map(k=>radii.at((i+k)%steps)).sort((p,q)=>p-q)[1])
  radii=radii.map((_,i)=>[-2,-1,0,1,2].reduce((sum,k)=>sum+radii.at((i+k)%steps),0)/5)
  const path=radii.map((r,i)=>{
   const a=i/steps*2*Math.PI,q=Math.max(.04,r-.016),x=cx+q*Math.cos(a),y=cy+q*Math.sin(a),h=probe(side*x,y)
   const covered=x<.137&&y<.675
   return V(side*x,y,(h?h.z:2.46)+(covered?-.02:.0025))
  })
  for(let k=0;k<2;k++)path.forEach((p,i)=>{p.z=Math.max(p.z,(path.at(i-1).z+path[(i+1)%steps].z)/2-.004)})
  const lamp=car.getObjectByName('Body').children.find(o=>o.material?.name==='OpticGrille'+(side>0?'L':'R'))
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>lamp.worldToLocal(car.localToWorld(p.clone()))),true),240,.0016,8,true)
  lamp.geometry.dispose();lamp.geometry=g
 }
 // One glossy cover over the radar and camera between the kidneys.
 const cover=new T.PlaneGeometry(.268,.128,16,8),q=cover.attributes.position
 for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i)+.61;q.setXYZ(i,x,y,(probe(x,y)?.z??2.5)+.003)}
 for(let i=0;i<q.count;i++)q.setZ(i,Math.min(q.getZ(i),2.512))
 cover.computeVertexNormals()
 const gloss=new T.MeshPhysicalMaterial({color:0x050506,roughness:.14,clearcoat:1,clearcoatRoughness:.05})
 car.add(new T.Mesh(cover,gloss))
 // Stronger double bar with the M5 badge on the driver's side.
 for(const side of [1,-1])for(const y of [.666,.644]){
  const pts=[];for(let i=0;i<=10;i++){const x=.142+i*.0275,h=probe(side*x,y);pts.push(V(side*x,y,Math.min(2.49,(h?.z??2.45)+.003)))}
  const z=pts.map(p=>p.z).sort((m,n)=>m-n)[5];pts.forEach((p,i)=>{p.z=z-i*.0022})
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.0075,8);g.translate(0,-y,0);g.scale(1,.72,1);g.translate(0,y,0);car.add(new T.Mesh(g,gloss))
 }
 const map=badge();map.anisotropy=8
 const m5=new T.MeshPhysicalMaterial({map,transparent:true,roughness:.3,clearcoat:1})
 const small=new T.Mesh(new T.PlaneGeometry(.1,.025),m5);small.position.set(.335,.655,(probe(.335,.655)?.z??2.46)+.016);small.rotation.y=.08;car.add(small)
 const trunk=car.getObjectByName('Trunk'),skin=trunk.children.find(o=>o.material?.name==='Deep metallic blue')
 for(const o of trunk.children)if(/BadgeA|Trim 25/.test(o.material?.name||''))cull(car,o,p=>p.x<-.4)
 const spot=car.worldToLocal(trunk.localToWorld(V(-.5,-.115,0)))
 ray.set(car.localToWorld(V(spot.x,spot.y,-4)),V(0,0,1));const h=ray.intersectObject(skin,false)[0]
 if(h){
  const large=new T.Mesh(new T.PlaneGeometry(.152,.038),m5)
  large.position.copy(trunk.worldToLocal(h.point.clone().addScaledVector(h.face.normal,.0085)))
  large.lookAt(large.getWorldPosition(V()).add(h.face.normal.clone()));trunk.add(large)
 }
}
export function match(car){
 car.updateMatrixWorld(true)
 const seen=new Set(),twill=weave()
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,name=m.name
  if(name==='Deep metallic blue')smooth(o.geometry)
  if(name==='Thread'&&o.parent.name==='Steering')finer(o.geometry)
  if(seen.has(m))return
  seen.add(m)
  if(name==='Upholstery'&&m.map&&!m.map.userData.icons){m.map.userData.icons=true;icons(m.map)}
  if(name.includes('GrilleNoAlpha3A'))m.color.setHex(0x55585c)
  if(name.includes('GrilleNoAlpha2A'))m.color.setHex(0x3c3f43)
  if(name.startsWith('Trim'))m.color.setHex(0x121315)
  if(name==='Carbon 12'||name==='Carbon 29'){m.map=twill;m.color.setHex(0xffffff);m.roughness=.3;m.needsUpdate=true}
  if(name==='Lamp housings')m.color.setHex(0x2d3036)
  if(name==='Headlight lens'){m.color.setHex(0x10141a);m.opacity=.42}
  if(name==='Reflector')m.visible=false
 })
 // Blank tiles on the M1 and M2 buttons, replaced by printed symbols.
 const wheel=car.getObjectByName('Steering'),q=V()
 for(const o of wheel.children)if(o.material?.name==='Upholstery'){
  const uv=o.geometry.attributes.uv
  cull(car,o,(p,i)=>{wheel.worldToLocal(car.localToWorld(q.copy(p)));return q.y>0&&Math.abs(q.x)>.055&&Math.abs(q.x)<.115&&uv.getX(i)%1>.365&&uv.getY(i)%1>.06&&uv.getY(i)%1<.945})
 }
 wheels(car);front(car)
}
// Shorter, thinner stitches on the steering wheel.
function finer(g){
 const p=g.attributes.position,I=g.index.array,root=Int32Array.from({length:p.count},(_,i)=>i),find=i=>{while(root[i]!==i)i=root[i];return i},at=new Map(),sets=new Map()
 for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*20000)).join();at.has(k)?root[find(i)]=find(at.get(k)):at.set(k,i)}
 for(let i=0;i<I.length;i+=3){root[find(I[i])]=find(I[i+1]);root[find(I[i+1])]=find(I[i+2])}
 for(let i=0;i<p.count;i++){const r=find(i);sets.has(r)?sets.get(r).push(i):sets.set(r,[i])}
 for(const list of sets.values()){
  if(list.length>40)continue
  const c=V();for(const i of list)c.add(V().fromBufferAttribute(p,i));c.divideScalar(list.length)
  for(const i of list){const q=V().fromBufferAttribute(p,i).sub(c).multiplyScalar(.62).add(c);p.setXYZ(i,q.x,q.y,q.z)}
 }
}
