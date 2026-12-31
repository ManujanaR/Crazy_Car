import * as T from 'three'
import {canvasMap} from './track.js'
import {pieces,take} from './parts.js'
import {roundel} from './match.js'
import {colors} from './cabin.js'
const V=(...p)=>new T.Vector3(...p)
// Changes the model needs that are not separate parts in it: rear leather, folding backrests, glass roof and charging port.
export function details(car,s,paintwork,leather){
 car.updateMatrixWorld()
 const u={seat:{value:leather.color},fold:{value:0},glass:{value:0},glove:{value:0},cabin:{value:new T.Color(0)}}
 function patch(m){
  m.onBeforeCompile=shader=>{
   shader.uniforms.uSeat=u.seat;shader.uniforms.uFold=u.fold;shader.uniforms.uGlass=u.glass;shader.uniforms.uGlove=u.glove;shader.uniforms.uCabin=u.cabin
   shader.vertexShader='varying vec3 vCar;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCar=position+vec3(0.,-.035,.395);')
   shader.fragmentShader='varying vec3 vCar;uniform vec3 uSeat,uCabin;uniform float uFold,uGlass,uGlove;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 q=vec3(abs(vCar.x),vCar.y,vCar.z);
 if(uGlass>.5&&q.x<.409&&q.y>1.32&&q.z>-.861&&q.z<-.02)discard;
 if(uGlove>.5&&vCar.x>-.668&&vCar.x<-.28&&q.y>.642&&q.y<.785&&q.z>.54&&q.z<.75)discard;
 if(uFold>.5&&q.x<.6&&q.z<-1.02&&q.z>-1.42&&q.y>.6&&(q.y<1.085||q.x<.5&&q.z>-1.35&&q.y<1.27))discard;
 #ifdef REAR_LEATHER
 bool cushion=q.y>.43&&q.y<.66&&q.z>-1.2&&q.z<-.6;
 bool back=q.y>.58&&q.y<1.09&&q.z>-1.4&&q.z<-1.;
 bool rest=q.y>=1.09&&q.y<1.26&&q.z>-1.32&&q.z<-1.19&&q.x>.25&&q.x<.48;
 if(rest||q.x>.145&&q.x<.625&&(cushion||back)){
  diffuseColor.rgb=uSeat;
  #ifdef USE_COLOR
  diffuseColor.rgb*=vColor.rgb;
  #endif
 }
 #endif`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 // Night glow of the lamps under the dash, brightest deep in both footwells.
 vec3 f=vec3(abs(vCar.x)-.42,vCar.y-.42,vCar.z-.66)/vec3(.26,.24,.27);
 if(vCar.y<.82&&vCar.z<1.05)totalEmissiveRadiance+=uCabin*(min(diffuseColor.rgb,vec3(.12))*4.+.02)*exp(-dot(f,f));`)
  }
 }
 let roof,shell,lining,cloth
 let gloveDoor
 const body=car.getObjectByName('Body')
 for(const o of body.children.length?body.children:[body]){
  const name=o.material?.name
  if(name==='Carbon 5')roof=o
  if(name==='Deep metallic blue')shell=o
  if(name==='Upholstery'||name==='Trim 25'||name==='Carbon 5'){
   o.material=o.material.clone()
   if(name==='Upholstery')o.material.defines={...o.material.defines,REAR_LEATHER:1}
   if(name==='Upholstery'){
    lining=o.material;cloth=o
    gloveDoor=take(car,o,pieces(car,o,new T.Box3(V(-.69,.62,.54),V(-.26,.8,.735))));gloveDoor.material=gloveDoor.material.clone()
   }
   patch(o.material)
  }
 }
 patch(leather)
 const carbon=roof.material
 // Photos of the Sky Lounge roof show one gloss black surface up to the antenna, around an 841 by 818 mm opening.
 const painted=new T.MeshPhysicalMaterial({color:0x050608,roughness:.1,clearcoat:1,clearcoatRoughness:.04});painted.name='Roof paint';patch(painted)
 const ray=new T.Raycaster()
 const hit=(o,from,to)=>{ray.set(V(...from),V(...to));const h=ray.intersectObject(o,false)[0];return h&&car.worldToLocal(h.point.clone())}
 // A grid of points laid over a body surface.
 function drape(nu,nv,at){
  const g=new T.PlaneGeometry(1,1,nu,nv),a=g.attributes.position
  let last=V()
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   last=at(i/nu*2-1,1-j/nv*2)||last
   a.setXYZ(j*(nu+1)+i,last.x,last.y,last.z)
  }
  g.computeVertexNormals();return g
 }
 const edgeAt=(x,z)=>hit(roof,[x,3,z],[0,-1,0]),back=x=>-.965+.05*x*x/.3
 // Step inwards where the roof is narrower than the glass sheet, or the sheet folds under itself.
 const onRoof=(x,z)=>{for(let k=1;k>.8;k-=.01){const p=edgeAt(x*k,z);if(p)return p}}
 const pane=new T.Mesh(drape(24,30,(x,y)=>onRoof(.545*x,.24+(back(.545*x)-.24)*(1-y)/2)?.add(V(0,.0015,0))),
  new T.MeshPhysicalMaterial({color:0x040506,roughness:.04,metalness:0,clearcoat:1,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide}))
 pane.visible=false;car.add(pane)
 // Fine seam where the glass ends in front of the antenna.
 const seamPath=Array.from({length:25},(_,i)=>-.54+i*.045).map(x=>edgeAt(x,back(x))?.add(V(0,.0012,0))).filter(Boolean)
 pane.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seamPath),64,.0016,5),new T.MeshStandardMaterial({color:0x2a2c30,roughness:.5})))
 // A dark frame joins the headliner to the glass, and an electric blind runs below it.
 const under=(x,z)=>(hit(cloth,[x,1.2,z],[0,1,0])?.y??1.42)-.004,W=.41,near=-.019,far=-.862,rim=[]
 for(let i=0;i<=12;i++)rim.push([W,far+(near-far)*i/12])
 for(let i=1;i<=12;i++)rim.push([W-2*W*i/12,near])
 for(let i=1;i<=12;i++)rim.push([-W,near+(far-near)*i/12])
 for(let i=1;i<=12;i++)rim.push([-W+2*W*i/12,far])
 const frame=new T.PlaneGeometry(1,1,rim.length-1,1),fa=frame.attributes.position
 rim.forEach(([x,z],i)=>{fa.setXYZ(i,x,edgeAt(x,z).y,z);fa.setXYZ(rim.length+i,x,under(x,z),z)})
 frame.computeVertexNormals()
 pane.add(new T.Mesh(frame,new T.MeshStandardMaterial({color:0x0c0d0f,roughness:.8,side:T.DoubleSide})))
 const shade=drape(12,16,(x,y)=>edgeAt(W*x,far+(near-far)*(1-y)/2)?.add(V(0,-.022,0)));shade.translate(0,0,-far)
 const blind=new T.Mesh(shade,new T.MeshStandardMaterial({color:0x1b1c1f,roughness:.95,side:T.DoubleSide}));blind.position.z=far;pane.add(blind)
 // Glovebox: the model's own door on a hinge at its lower edge, with a lined and lit box behind it.
 const flap=new T.Group();flap.position.set(0,.63,.722);gloveDoor.geometry.translate(0,-.63,-.722);gloveDoor.material.side=T.DoubleSide
 // Felt lined bin, slim door with a rounded lip, side stops, handbook wallet and parking disc, after a photo of the real one.
 const OPEN=.98,inside=new T.Group();inside.position.x=-.474;inside.rotation.x=-.805;flap.add(inside)
 gloveDoor.name='Glove';gloveDoor.userData.action='Glove';flap.add(gloveDoor);car.add(flap)
 const box=new T.Group();car.add(box)
 let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647
 const felted=canvasMap(256,256,c=>{
  c.fillStyle='#4c4b4a';c.fillRect(0,0,256,256)
  for(let i=0;i<9000;i++){c.fillStyle=['#85837f','#2d2c2c','#a3a19c','#3a3939'][i%4];c.fillRect(random()*256,random()*256,1+random()*2,1+random()*2)}
 });felted.wrapS=felted.wrapT=T.RepeatWrapping;felted.anisotropy=8
 // The lamp is painted into the open box. A scene light would shine through the dash and slow every material.
 const lampAt=V(-.474,.782,.64),basic=o=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...o}),lined=basic({map:felted}),plastic=basic({color:0x454442})
 function shine(o){
  o.updateWorldMatrix(true,false)
  const m=car.matrixWorld.clone().invert().multiply(o.matrixWorld),g=o.geometry,p=g.attributes.position,N=new T.Matrix3().getNormalMatrix(m),tint=[],n=V(),at=V()
  for(let i=0;i<p.count;i++){
   at.fromBufferAttribute(p,i).applyMatrix4(m);n.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(N).normalize()
   if(o.material===lined){const [x,y,z]=[n.x,n.y,n.z].map(Math.abs);g.attributes.uv.setXY(i,(x>y&&x>z?at.z:at.x)/.075,(y>x&&y>z?at.z:at.y)/.075)}
   const d=lampAt.clone().sub(at),l=d.length(),k=Math.min(1.5,.05+.045*(.25+.75*Math.abs(n.dot(d))/l)/(l*l+.012));tint.push(k,k*.96,k*.89)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 }
 const put=(parent,geometry,material,x=0,y=0,z=0)=>{const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o}
 const wall=new T.CatmullRomCurve3([[.787,.565],[.79,.7],[.785,.83],[.76,.86],[.69,.86],[.662,.845],[.645,.73],[.64,.712]].map(([y,z])=>V(0,y,z)),false,'centripetal')
 const sheet=(nu,at)=>{
  const g=new T.PlaneGeometry(1,1,nu,40),a=g.attributes.position
  for(let j=0;j<=40;j++){const w=wall.getPoint(j/40);for(let i=0;i<=nu;i++)a.setXYZ(j*(nu+1)+i,...at(i/nu,w))}
  g.computeVertexNormals();return put(box,g,lined)
 }
 sheet(16,(u,w)=>[-.67+.392*u,w.y,w.z])
 for(const x of [-.67,-.278])sheet(6,(u,w)=>[x,T.MathUtils.lerp(w.y,.715,u),T.MathUtils.lerp(w.z,.72,u)])
 const slab=new T.Shape(),lip=[]
 slab.moveTo(-.19,.004);slab.lineTo(.19,.004);slab.lineTo(.196,.212);slab.quadraticCurveTo(.196,.23,.178,.23);slab.lineTo(-.178,.23);slab.quadraticCurveTo(-.196,.23,-.196,.212);slab.closePath()
 put(inside,new T.ExtrudeGeometry(slab,{depth:.008,bevelThickness:.002,bevelSize:.002,bevelSegments:2}),plastic,0,0,.004)
 put(inside,new T.PlaneGeometry(.376,.21,20,12),lined,0,.108,.0155)
 for(const [x,y] of [[-.194,.16],[-.196,.205],[-.186,.227],[-.16,.231],[0,.232],[.16,.231],[.186,.227],[.196,.205],[.194,.16]])lip.push(V(x,y,.013))
 put(inside,new T.TubeGeometry(new T.CatmullRomCurve3(lip,false,'centripetal'),90,.0062,10),plastic)
 // Side walls close the wedge between the open door and the dash. Low stops stand in front of them.
 const cheek=new T.Shape(),stop=new T.Shape()
 cheek.moveTo(0,.012);cheek.lineTo(.168,.012);cheek.quadraticCurveTo(.145,.08,.23*Math.cos(OPEN),.23*Math.sin(OPEN));cheek.lineTo(0,.12)
 stop.moveTo(.125,.012);stop.lineTo(.206,.012);stop.quadraticCurveTo(.19,.018,.182,.034);stop.quadraticCurveTo(.176,.047,.16,.047);stop.lineTo(.125,.04)
 for(const side of [-1,1])for(const [shape,depth,x,material] of [[cheek,.002,.187,lined],[stop,.007,.182,plastic]]){
  const o=put(inside,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16}),material);o.matrixAutoUpdate=false
  o.matrix.makeBasis(V(0,1,0),V(0,0,1),V(1,0,0)).setPosition(side*x-depth/2,0,0)
 }
 const soft=canvasMap(128,128,c=>{const g=c.createRadialGradient(64,64,22,64,64,64);g.addColorStop(0,'#000000d0');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,128,128)})
 const shadow=(w,h,x,y,turn)=>{put(inside,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}),x,y,.0162).rotation.z=turn}
 // Fabric wallet for the handbook. Its face is turned so it reads from the seat.
 const weaveCloth=c=>{c.fillStyle='#45444a';c.fillRect(0,0,640,416);for(let i=-416;i<640;i+=5){c.strokeStyle=i%2?'#5a595f':'#323136';c.lineWidth=1.6;c.beginPath();c.moveTo(i,416);c.lineTo(i+416,0);c.stroke()}}
 const cover=basic({map:canvasMap(640,416,c=>{
  weaveCloth(c)
  c.save();c.shadowColor='#000';c.shadowBlur=14;c.shadowOffsetY=6;c.beginPath();c.roundRect(-40,150,640,104,52);c.fillStyle='#525157';c.fill();c.restore()
  c.setLineDash([9,6]);c.strokeStyle='#c9c4b8';c.lineWidth=2.5;c.beginPath();c.roundRect(-40,160,630,84,42);c.stroke()
  for(const x of [22,618]){c.beginPath();c.moveTo(x,0);c.lineTo(x,416);c.stroke()}
 })}),bare=basic({color:0x2b2926})
 const wallet=new T.Group();wallet.position.set(-.058,.09,.033);wallet.rotation.set(-.12,0,0);inside.add(wallet)
 const turned=new T.Group();turned.rotation.z=Math.PI+.07;wallet.add(turned)
 const pouch=new T.BoxGeometry(.2,.13,.028,20,20,4),pa=pouch.attributes.position
 for(let i=0;i<pa.count;i++){const t=Math.max(0,(Math.abs(pa.getY(i))-.053)/.012);pa.setZ(i,pa.getZ(i)*Math.sqrt(Math.max(.02,1-t*t)))}
 pouch.computeVertexNormals();put(turned,pouch,[bare,bare,bare,bare,cover,bare])
 const label=basic({map:canvasMap(128,80,c=>{c.fillStyle='#b9b5aa';c.fillRect(0,0,128,80);c.translate(34,10);roundel(c,30)})})
 put(turned,new T.BoxGeometry(.026,.016,.004),[bare,bare,bare,bare,label,bare],-.045,-.02,.0165)
 const blue=basic({color:0x2f6fe0})
 const disc=put(inside,new T.BoxGeometry(.088,.11,.005,8,10,1),[blue,blue,blue,blue,basic({map:canvasMap(400,500,c=>{
  c.fillStyle='#2f6fe0';c.fillRect(0,0,400,500);c.strokeStyle='#e8f0ff';c.lineWidth=9;c.strokeRect(120,40,160,170)
  c.fillStyle='#f4f8ff';c.textAlign='center';c.font='800 150px Arial, sans-serif';c.fillText('P',200,178)
  c.beginPath();c.moveTo(200,250);c.lineTo(250,320);c.lineTo(150,320);c.fill();c.fillRect(60,330,280,70)
  c.font='700 34px Arial, sans-serif';c.fillText('ARRIVAL TIME',200,458)
 })}),blue],.108,.132,.021);disc.rotation.z=Math.PI-.22
 shadow(.27,.19,-.05,.092,0);shadow(.14,.165,.108,.132,-.22)
 // Light is worked out for the open door.
 flap.rotation.x=-OPEN;flap.updateMatrixWorld(true);for(const g of [box,inside])g.traverse(o=>{if(o.isMesh&&!o.material.transparent)shine(o)});flap.rotation.x=0
 const lamp=put(box,new T.PlaneGeometry(.045,.012),new T.MeshBasicMaterial({color:0xfff3df,side:T.DoubleSide,toneMapped:false}),-.474,.784,.66);lamp.rotation.x=Math.PI/2
 // Rear door trim. The model marks the armrest insert with its own swatch, which photos show in seat leather.
 const dark=new T.MeshStandardMaterial({color:0x101113,roughness:.5,metalness:.2}),q=V()
 function split(o,material,test){
  const g=o.geometry,p=g.attributes.position,uv=g.attributes.uv,I=g.index.array,keep=[],out=[]
  for(let i=0;i<I.length;i+=3){
   q.set(0,0,0);for(let k=0;k<3;k++)q.add(V().fromBufferAttribute(p,I[i+k]))
   ;(test(car.worldToLocal(o.localToWorld(q.divideScalar(3))),uv.getX(I[i])%1,uv.getY(I[i])%1)?out:keep).push(I[i],I[i+1],I[i+2])
  }
  const part=new T.BufferGeometry(),coords=[],fine=[];part.setAttribute('position',p);part.setAttribute('normal',g.attributes.normal);part.setIndex(out)
  for(let i=0;i<p.count;i++){coords.push(p.getZ(i),p.getY(i));fine.push(p.getZ(i)*5,p.getY(i)*5)}
  part.setAttribute('uv',new T.Float32BufferAttribute(coords,2));part.setAttribute('uv1',new T.Float32BufferAttribute(fine,2))
  part.setAttribute('color',new T.BufferAttribute(new Float32Array(3*p.count).fill(1),3))
  g.setIndex(keep);const mesh=new T.Mesh(part,material);mesh.castShadow=mesh.receiveShadow=true;o.parent.add(mesh)
 }
 for(const id of ['RearLeft','RearRight'])for(const o of car.getObjectByName(id).children.filter(o=>o.material?.name==='Upholstery')){
  split(o,leather,(c,u,v)=>u>.7&&u<.8&&v>.95&&c.y<.9)
  // Only the slanted rear edge of the speaker is bright metal.
  split(o,dark,(c,u,v)=>u>.34&&u<.38&&v>.95&&c.z>-.64&&c.y<.96&&!(c.y>.722&&Math.abs(c.z+.43+(.95-c.y)*.78)<.032)&&!(c.z<-.53&&c.y>.88))
 }
 // Backrests, seen from the trunk and folding onto the cushions.
 const felt=new T.MeshStandardMaterial({color:0x191a1d,roughness:.95}),backs=[]
 for(const [x,w] of [[-.37,.44],[0,.24],[.37,.44]]){
  const g=new T.Group();g.position.set(x,.625,-1.405);car.add(g)
  const panel=new T.Mesh(new T.BoxGeometry(w,.42,.028),[felt,felt,felt,felt,leather,felt]);panel.position.y=.215
  panel.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(3*24).fill(1),3))
  panel.geometry.setAttribute('uv1',panel.geometry.attributes.uv);g.add(panel)
  if(x)for(const side of [-1,1]){
   const seam=new T.Mesh(new T.BoxGeometry(.006,.42,.006),leather);seam.position.set(side*w/2,.215,-.014)
   for(const k of ['color','uv1'])seam.geometry.setAttribute(k,panel.geometry.attributes[k]);g.add(seam)
  }
  backs.push(g)
 }
 // Charging port on the left front wing, under the outline already in the paint.
 const cz=1.108,cy=.722,hw=.131,hh=.088
 const wing=lift=>drape(14,12,(x,y)=>hit(shell,[2,cy+hh*y*Math.sqrt(1-.16*x*x),cz+hw*x*Math.sqrt(1-.16*y*y)],[-1,0,0])?.add(V(lift,0,0)))
 // Rays start outside the left side, so u runs forward and the face must be turned outward.
 const outward=g=>{g.setIndex(Array.from(g.index.array).reverse());g.computeVertexNormals();return g}
 const recess=new T.Mesh(outward(wing(.0015)),new T.MeshStandardMaterial({color:0x08090b,roughness:.7,side:T.DoubleSide}))
 const edge=hit(shell,[2,cy,cz+hw],[-1,0,0]),lid=new T.Group();lid.position.copy(edge)
 // The lid is one smooth curve through nine points, so it does not pick up the panel gap.
 const knots=[-.8,0,.8],at=(p,k)=>knots.reduce((v,q,i)=>i===k?v:v*(p-q)/(knots[k]-q),1)
 const samples=knots.map(y=>knots.map(x=>hit(shell,[2,cy+hh*y,cz+hw*x],[-1,0,0]).x))
 const skin=outward(drape(14,12,(x,y)=>V(.004+samples.reduce((v,row,j)=>v+row.reduce((w,n,i)=>w+n*at(x,i)*at(y,j),0),0),cy+hh*y*Math.sqrt(1-.16*x*x),cz+hw*x*Math.sqrt(1-.16*y*y))));skin.translate(-edge.x,-edge.y,-edge.z)
 skin.setAttribute('color',new T.BufferAttribute(new Float32Array(3*skin.attributes.position.count).fill(1),3))
 lid.add(new T.Mesh(skin,paintwork),new T.Mesh(skin,new T.MeshStandardMaterial({color:0x111316,roughness:.6,side:T.BackSide})))
 const port=new T.Group(),mid=hit(shell,[2,cy,cz-.02],[-1,0,0]);port.position.copy(mid).add(V(.004,0,0));port.rotation.y=Math.PI/2
 const metal=new T.MeshStandardMaterial({color:0xaeb6bf,metalness:.9,roughness:.25})
 const ring=new T.Mesh(new T.TorusGeometry(.041,.004,10,48),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));port.add(ring)
 const face=new T.Mesh(new T.CylinderGeometry(.036,.036,.01,40),new T.MeshStandardMaterial({color:0x15171a,roughness:.5}));face.rotation.x=Math.PI/2;port.add(face)
 for(const [x,y] of [[0,0],[-.017,0],[.017,0],[-.0085,-.016],[.0085,-.016],[-.012,.015],[.012,.015]]){
  const pin=new T.Mesh(new T.CylinderGeometry(.0042,.0042,.004,14),metal);pin.rotation.x=Math.PI/2;pin.position.set(x,y,.007);port.add(pin)
 }
 const tag=new T.Mesh(new T.PlaneGeometry(.05,.03),new T.MeshBasicMaterial({transparent:true,map:canvasMap(256,154,c=>{c.fillStyle='#dfe6ee';c.textAlign='center';c.font='700 62px Arial, sans-serif';c.fillText('AC',128,66);c.font='600 40px Arial, sans-serif';c.fillText('7.4 kW',128,124)})}))
 tag.position.set(-.082,0,.001);port.add(tag)
 const plug=new T.Group(),casing=new T.MeshStandardMaterial({color:0x101215,roughness:.55})
 const handle=new T.Mesh(new T.CapsuleGeometry(.027,.1,6,20),casing);handle.position.set(mid.x+.07,cy,cz-.02);handle.rotation.z=Math.PI/2-.35;plug.add(handle)
 const wallbox=V(2.35,1.05,cz+.1)
 const line=new T.CatmullRomCurve3([V(mid.x+.13,cy-.02,cz-.02),V(mid.x+.3,.5,cz),V(mid.x+.55,.06,cz+.05),V(1.9,.05,cz+.08),V(2.24,.3,cz+.1),V(2.28,.88,cz+.1)])
 plug.add(new T.Mesh(new T.TubeGeometry(line,60,.012,8),casing))
 const post=new T.Mesh(new T.BoxGeometry(.1,1.3,.16),casing);post.position.set(wallbox.x+.08,.65,wallbox.z)
 const unit=new T.Mesh(new T.BoxGeometry(.13,.38,.24),new T.MeshStandardMaterial({color:0xe4e7ea,roughness:.4}));unit.position.copy(wallbox)
 const strip=new T.Mesh(new T.BoxGeometry(.006,.012,.17),ring.material);strip.position.set(wallbox.x-.068,wallbox.y+.1,wallbox.z)
 plug.add(post,unit,strip)
 for(const o of [recess,lid,port,plug]){o.visible=false;car.add(o);o.traverse(m=>{m.castShadow=m.receiveShadow=!!m.isMesh})}
 return {
  pane,roofs:[carbon,painted],roof(glass){u.glass.value=+glass;pane.visible=glass;roof.material=glass?painted:carbon},
  targets:[gloveDoor],
  animate(){
   u.glove.value=+(s.gloveOpen>0);box.visible=s.gloveOpen>0
   flap.rotation.x=-OPEN*T.MathUtils.smoothstep(s.gloveOpen,0,1)
   u.cabin.value.set(colors[s.ambient]).multiplyScalar(s.night&&s.seated&&s.damage.burn<.15?1.7*s.brightness/3:0)
   inside.visible=s.gloveOpen>0;blind.visible=s.blindShut>0;blind.scale.z=Math.max(.01,s.blindShut)
   u.fold.value=+(s.folded>.01)
   // Folded seats show the trunk lining from its back.
   const side=u.fold.value?T.DoubleSide:T.FrontSide
   if(lining.side!==side){lining.side=side;lining.needsUpdate=true}
   for(const [i,g] of backs.entries()){const f=T.MathUtils.smoothstep(s.folded,0,1);g.rotation.x=f*1.5;g.position.y=.625+f*.02+(i===1?.004:0)}
   recess.visible=lid.visible=port.visible=s.flapOpen>0
   lid.rotation.y=-1.75*T.MathUtils.smoothstep(s.flapOpen,0,1)
   plug.visible=s.plug
   const pulse=.45+.55*Math.sin(s.time*2.4)**2
   ring.material.color.setRGB(...!s.plug?[.8,.85,.9]:s.charge>=100?[.05,.9,.2]:[.05*pulse,.35*pulse,1*pulse])
  }
 }
}
