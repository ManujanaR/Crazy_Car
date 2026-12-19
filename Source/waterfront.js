import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A single instanced crown uses curved, folded fronds with individual leaflets in the alpha map.
function coconut(scene,canvasMap,random){
 const leaf=canvasMap(256,768,c=>{
  for(let i=0;i<125;i++)for(const sign of [-1,1]){
   const y=i*6+2,t=y/768,w=sign*(12+Math.pow(Math.sin(t*Math.PI),.65)*(94+random()*20))
   c.fillStyle='hsl('+(74+random()*25)+',45%,'+(21+random()*23)+'%)'
   c.beginPath();c.moveTo(128,y)
   c.quadraticCurveTo(128+w*.67,y-25,128+w,y-54-random()*37)
   c.quadraticCurveTo(128+w*.68,y-16,128,y+10);c.fill()
  }
  c.fillStyle='#89954c';c.fillRect(126,0,4,768)
 })
 leaf.anisotropy=4
 const parts=[]
 for(let i=0;i<23;i++){
  const g=new T.PlaneGeometry(1,1,2,9),p=g.attributes.position
  const a=2.4*i,u=i/22,r=1.8+Math.sin(u*2.43)*2.6
  for(let j=0;j<p.count;j++){
   const t=.5+p.getY(j),x=p.getX(j)*1.36
   p.setXYZ(j,x,3.6*t-(.6+u*6.25)*t*t-Math.abs(x)*.41,t*r)
  }
  g.rotateY(a);g.computeVertexNormals();parts.push(g)
 }
 const trunk=new T.CylinderGeometry(.15,.29,1,10,22)
 const p=trunk.attributes.position
 for(let i=0;i<p.count;i++){
  const t=p.getY(i)+.5,f=1+.065*Math.sin(t*303)
  p.setXYZ(i,p.getX(i)*f+.48*Math.sin(t*3.14),t,p.getZ(i)*f)
 }
 trunk.computeVertexNormals()
 const bark=canvasMap(128,768,c=>{
  for(let i=0;i<768;i++){
   const level=31+11*random()+5*Math.sin(i*.49)
   for(let x=0;x<128;x+=2){
    c.fillStyle='hsl(29,14%,'+(level+random()*8)+'%)'
    c.fillRect(x,i+Math.sin(x*.13),2,2)
   }
  }
 })
 const trees=[]
 function add(x,z,h){
  trees.push({x,z,h,a:random()*6.28,scale:.8+random()*.35})
 }
 function finish(){
  const trunks=new T.InstancedMesh(trunk,new T.MeshLambertMaterial({map:bark}),trees.length)
  const crowns=new T.InstancedMesh(mergeGeometries(parts),new T.MeshLambertMaterial({map:leaf,alphaTest:.36,side:T.DoubleSide}),trees.length)
  for(const o of [trunks,crowns]){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;scene.add(o)}
  const dummy=new T.Object3D()
  let lastX=Infinity,lastZ=Infinity,lastEco
  return (s,eco)=>{
   if(eco===lastEco&&(s.x-lastX)**2+(s.z-lastZ)**2<100)return
   lastX=s.x;lastZ=s.z;lastEco=eco
   let j=0
   for(const {x,z,h,a,scale} of trees){
    if((x-s.x)**2+(z-s.z)**2>(eco?205:390)**2)continue
    dummy.position.set(x,-.1,z);dummy.rotation.y=a
    dummy.scale.set(1,h,1);dummy.updateMatrix();trunks.setMatrixAt(j,dummy.matrix)
    dummy.position.y=h-.15;dummy.scale.setScalar(scale);dummy.updateMatrix();crowns.setMatrixAt(j++,dummy.matrix)
   }
   for(const o of [crowns,trunks]){o.count=j;o.instanceMatrix.needsUpdate=true}
  }
 }
 return {add,finish}
}

export function waterfront(scene,{canvasMap,box,instance,board,random,paving}){
 const palms=coconut(scene,canvasMap,random)
 const shop=canvasMap(1024,512,c=>{
  const g=c.createLinearGradient(0,0,0,512)
  g.addColorStop(0,'#8eabb7');g.addColorStop(.53,'#dabb93');g.addColorStop(1,'#26353d')
  c.fillStyle=g;c.fillRect(0,0,1024,512)
  for(let i=0;i<16;i++){
   c.fillStyle='rgba(9,31,48,'+(.18+random()*.29)+')';c.fillRect(i*64,0,63,512)
   for(let j=0;j<4;j++){
    const y=j*128
    c.fillStyle='#2325289a';c.fillRect(i*64,y,64,13)
    c.fillStyle='#262a2f67';c.fillRect(i*64+6,y+62+32*random(),52,65)
    c.fillStyle='#192727';c.fillRect(i*64,y,2,128)
    c.fillStyle='#ffffdc7a';c.fillRect(i*64+6,y+17,51,2)
   }
  }
 })
 const interior=canvasMap(1024,512,c=>{
  c.fillStyle='#081423';c.fillRect(0,0,1024,512)
  for(let x=0;x<1024;x+=64)for(let y=0;y<512;y+=128){
   const on=random()<.56
   c.fillStyle=on?'#9b673d':'#203b52';c.fillRect(x+3,y+3,59,119)
   c.fillStyle=on?'#ffedbd':'#577490';c.fillRect(x+5,y+14,55,4)
   for(let k=0;k<5;k++){
    c.fillStyle='#090d1785';c.fillRect(x+4+11*k,y+121,10,-15-random()*55)
   }
  }
 })
 for(const t of [shop,interior]){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(7,2);t.anisotropy=8}
 const windows=new T.MeshStandardMaterial({map:shop,emissiveMap:interior,metalness:.41,roughness:.23})
 const halo=canvasMap(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ffc171a6');g.addColorStop(1,'#ff9f4800')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const pools=new T.Group();scene.add(pools)
 const glow=new T.MeshBasicMaterial({map:halo,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 const glowGeo=new T.PlaneGeometry(14,24).rotateX(-Math.PI/2)
 const shade=(x,z,w,h,a)=>instance('shade',0x191615,x,.047,z,w,1,h,a)
 const panels=[],bulbs=[]
 function panel(x,y,z,w,h,a,material){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
  mesh.position.set(x,y,z);mesh.rotation.y=a+Math.PI/2
  mesh.receiveShadow=true;scene.add(mesh);panels.push(mesh)
 }
 function frontage(x,z,angle,depth,width,height,mall){
  const c=Math.cos(angle),s=Math.sin(angle)
  const pos=(d,t)=>[x+(depth+d)*c+t*s,z+t*c-(depth+d)*s]
  function trim(d,t,y,w,h,l,tint){
   const [X,Z]=pos(d,t)
   box(tint,X,y,Z,w,h,l,angle)
  }
  const [fx,fz]=pos(.22,0)
  panel(fx,height/2,fz,width,height,angle,windows)
  const forecourt=new T.Mesh(new T.PlaneGeometry(11,width),new T.MeshStandardMaterial({map:paving.clone(),roughness:.7}))
  forecourt.material.map.repeat.set(5,width/2)
  forecourt.material.map.needsUpdate=true
  const [X,Z]=pos(5,0)
  forecourt.rotation.set(-Math.PI/2,angle,0,'YXZ');forecourt.position.set(X,.035,Z)
  forecourt.receiveShadow=true;scene.add(forecourt)
  const stone=mall?0xbda589:0xb7b7b0
  for(let i=0;i<width;i+=3){
   const t=i-width/2
   trim(.36,t,height/2,.19,height,.14,0x202f37)
   if(i%12===0){
    trim(.81,t,height/2,1.22,height,1.63,stone)
    trim(1.45,t,height/2,.12,height,.83,0x7b746c)
    trim(1.87,t,3.8,2.6,7.6,2.2,0x383b3b)
    trim(3.6,t,3.8,.75,7.6,.75,stone)
    for(let j=0;j<4;j++)trim(3.6,t,1+j*1.8,.81,.04,.81,0x343739)
   }
  }
  for(let y=4;y<height;y+=4)trim(.49,0,y,.76,.36,width,0x31353a)
  for(const y of [7.8,height-.5]){
   trim(1.6,0,y,6,.84,width,stone)
   trim(4.58,0,y,.17,.51,width,0x292a30)
   const [u,v]=pos(4.68,0)
   const lamp=new T.MeshBasicMaterial({color:0xffcd82,toneMapped:false})
   panel(u,y-.28,v,width,.12,angle,lamp);bulbs.push(lamp)
  }
  const shops=mall?['CEYLON   TEA','GALLERY','ONE GALLE FACE','CINEMA','COLOMBO','O C E A N','THE ARCADE']:['RECEPTION','ITC   RATNADIPA','RESIDENCES','COLOMBO']
  for(const [i,label] of shops.entries()){
   const t=(i-(shops.length-1)/2)*29
   const [u,v]=pos(1.8,t)
   board(label,u,5.9,v,11,1.6,angle-Math.PI/2,'#242527')
   const pool=new T.Mesh(glowGeo,glow)
   const [px,pz]=pos(4,t)
   pool.position.set(px,.067,pz);pool.rotation.y=angle;pools.add(pool)
   if(!mall||i%2)continue
   const [xx,zz]=pos(2,t)
   const map=canvasMap(768,512,ctx=>{
    const g=ctx.createLinearGradient(0,0,768,512)
    const inks=[['#182f50','#377fb4'],['#c46225','#5b1932'],['#043737','#199f99'],['#841b38','#dc6955']][i/2]
    g.addColorStop(0,inks[0]);g.addColorStop(1,inks[1]);ctx.fillStyle=g;ctx.fillRect(0,0,768,512)
    for(let j=0;j<48;j++){
     ctx.strokeStyle='#fff5cb64';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(647,244,106+j*5,244+j*5,j*.023,0,7);ctx.stroke()
    }
    ctx.fillStyle='#fff4df';ctx.font='500 34px sans-serif';ctx.fillText('COLOMBO    /    2026',36,76)
    ctx.font='bold 83px sans-serif';ctx.fillText(['CEYLON','ONE','COLOMBO','ARCADE'][i/2],34,252,557)
    ctx.font='42px sans-serif';ctx.fillText(['TEA ROOM','GALLE FACE','සිලෝන්','கொழும்பு'][i/2],40,321)
   })
   panel(xx,16,zz,18,12,angle,new T.MeshBasicMaterial({map,toneMapped:false}))
  }
  // A lower retail arcade and shaded vehicle entrance.
  trim(4,0,7.45,9,.45,32,0x343739)
  for(const t of [-14,14])trim(7.2,t,3.65,1.05,7.3,1.05,stone)
  for(let t=-width/2;t<width/2;t+=14){
   const [u,v]=pos(8.4,t)
   shade(u,v,7,9,angle)
   const [a,b]=pos(2,t);shade(a,b,11,25,angle)
   if(Math.abs(t)>17)palms.add(u,v,6+random()*3)
  }
 }
 frontage(1,826,.33,49,225,28,true)
 frontage(-54,564,.34,31,141,23,false)
 let drawPalms
 return {palms,update(s,eco){
  drawPalms??=palms.finish()
  drawPalms(s,eco)
  for(const m of panels)m.visible=(m.position.x-s.x)**2+(m.position.z-s.z)**2<440**2
  for(const lamp of bulbs)lamp.color.setHex(s.night?0xffcb83:0xe6d5ba)
  windows.emissive.setHex(s.night?0xffe4ca:s.dusk?0x605040:0)
  pools.visible=s.night
 }}
}
