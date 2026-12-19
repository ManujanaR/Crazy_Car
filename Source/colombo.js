import {waterfront} from './waterfront.js'
import * as T from 'three'
import data from './colombo.json' with {type:'json'}
import {course,signals,phase,closest,roadside} from './course.mjs'

function facade(canvasMap,random,glass){
 const map=canvasMap(1024,1024,c=>{
  const grad=c.createLinearGradient(0,0,0,1024)
  grad.addColorStop(0,'#7896ac');grad.addColorStop(.55,'#adc0c6');grad.addColorStop(1,'#445762')
  c.fillStyle=glass?grad:'#d5d0c2';c.fillRect(0,0,1024,1024)
  for(let y=0;y<1024;y+=128){
   for(let x=0;x<1024;x+=64){
    const margin=glass?1:9
    c.fillStyle='rgba(13,31,42,'+((glass?.06:.52)+random()*.31)+')'
    c.fillRect(x+margin,y+margin,64-margin*2,glass?123:86)
    c.fillStyle='#ffffff32';c.fillRect(x+margin,y+margin,2,88)
    c.fillStyle='#1928389c';c.fillRect(x,y,64,glass?11:5)
    c.fillRect(x+32,y+margin,1.5,85)
    if(random()<.28){c.fillStyle='#fff3d82b';c.fillRect(x+margin,y+margin,11+random()*30,80)}
    c.fillStyle='#13233b77';c.fillRect(x,y+98,64,glass?24:4)
    c.fillStyle='#f6f3db88';c.fillRect(x,y+95,64,3)
    if(!glass&&random()<.14){
     c.fillStyle='#988c79';c.fillRect(x+20,y+78,35,21)
     c.fillStyle='#ebebe8';c.fillRect(x+18,y+75,35,20)
     c.fillStyle='#6b7276';c.beginPath();c.arc(x+29,y+85,8,0,7);c.fill()
    }
   }
  }
 })
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 const lights=canvasMap(256,256,c=>{
  c.fillStyle='black';c.fillRect(0,0,256,256)
  for(let x=0;x<256;x+=16)for(let y=0;y<256;y+=32)if(random()<.35){
   c.fillStyle=random()<.6?'#ffd59b':'#b5dafe';c.fillRect(x+2,y+4,12,19)
  }
 })
 lights.wrapS=lights.wrapT=T.RepeatWrapping
 return new T.MeshStandardMaterial({map,vertexColors:true,emissive:0xffffff,emissiveMap:lights,
  roughness:glass?.24:.78,metalness:glass?.35:.03,side:T.DoubleSide})
}
export function colombo(scene,{box,instance,lamp,ribbon,canvasMap,random,paving}){
 const signs=[]
 const {palms,update}=waterfront(scene,{canvasMap,box,instance,board,random,paving})
 const glazing=facade(canvasMap,random,true),stucco=facade(canvasMap,random,false)
 const concrete=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const chunks=new Map()
 function batch(mat,x,z){
  const k=mat.id+' '+Math.floor(x/320)+' '+Math.floor(z/320)
  if(!chunks.has(k))chunks.set(k,{mat,pos:[],uv:[],col:[]})
  return chunks.get(k)
 }
 function point(b,x,y,z,u,v,c){
  b.pos.push(x,y,z);b.uv.push(u,v);b.col.push(c.r,c.g,c.b)
 }
 function flat(poly,y,color){
  const c=new T.Color(color),b=batch(concrete,...poly[0])
  for(const face of T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[])){
   for(const i of face)point(b,poly[i][0],y,poly[i][1],0,0,c)
  }
 }
 function building(poly,h,glass=false,base=0,tint=0xffffff){
  const mat=glass?glazing:stucco,b=batch(mat,...poly[0])
  const c=new T.Color(tint),shadow=c.clone().multiplyScalar(.54)
  for(let i=0;i<poly.length;i++){
   const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length],w=Math.max(1,Math.round(Math.hypot(x-u,z-v)/2.4))/16
   const top=Math.max(1,Math.round((h-base)/3.6))/8
   for(const [X,Z,U,Y,V] of [[x,z,0,base,0],[u,v,w,base,0],[u,v,w,h,top],[x,z,0,base,0],[u,v,w,h,top],[x,z,0,h,top]])point(b,X,Y,Z,U,V,Y===base?shadow:c)
  }
  flat(poly,h,0x898985)
 }
 function block(x,z,w,l,h,a=0,glass=true,base=0,tint){
  const co=Math.cos(a),si=Math.sin(a)
  building([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+(co*w*u+si*l*v)/2,z+(co*l*v-si*w*u)/2]),h,glass,base,tint)
 }
 function tower(x,z,r,h,n=28){
  building(Array.from({length:n},(_,i)=>[x+r*Math.sin(i*6.283/n),z+r*Math.cos(i*6.283/n)]),h,true)
  for(let i=0;i<n;i++){
   const a=i*6.283/n
   box(0xd2d5d2,x+r*Math.sin(a),h/2,z+r*Math.cos(a),.58,h,.58,a)
  }
  box(0xa2a3a2,x,h+1.5,z,r,3,r)
 }
 for(const [h,poly] of data.buildings){
  const [x,z]=poly[0]
  if(Math.abs(x+496)<4&&Math.abs(z-1548)<5){
   building(poly,10,true,6)
   continue
  }
  if(z<110&&z> -55&&x> -205&&x< -35)continue
  const i=closest(x,z),q=course[i]
  if(Math.hypot(q.x-x,q.z-z)<8)continue
  if(poly.some(([u,v])=>course.some((p,j)=>j%4===0&&(u-p.x)**2+(v-p.z)**2<34)))continue
  building(poly,h,h>=34,0,[0xf6ebd8,0xd8d7d2,0xbdbbbb,0xecd2b3,0xdadfdf][Math.floor(random()*5)])
 }
 for(const [width,path] of data.streets){
  for(let j=1;j<path.length;j++){
   const [x,z]=path[j-1],[u,v]=path[j],a=Math.atan2(u-x,v-z),l=Math.hypot(u-x,v-z)
   if(l>350)continue
   box(0x56575a,(x+u)/2,-.055,(z+v)/2,width,.06,l+.8,a)
  }
 }
 // Small businesses along the station frontage and Galle Road.
 for(let i=0;i<19;i++){
  block(-639+i*19,1600+(i<4?8:0),18.8,24,9+random()*8,.03,false)
  box(0x243539,-639+i*19,2.2,1587.5,18,4,1)
  box([0x26776d,0xb84224,0x183d69,0xe48131][i%4],-639+i*19,4.25,1586,18.8,.36,4)
 }
 // The Fort station arcade, twin WTC cylinders and BOC drum.
 block(-561,1518,160,23,10,0,false)
 for(let x=-638;x< -482;x+=6){
  box(0xf5eee0,x,3,1533,.65,6,.65)
  box(0x352f29,x+3,2.4,1530,4.9,4.8,.5)
 }
 box(0xd8ddd5,-560,6,1533,162,.55,7)
 box(0x904b35,-560,10.4,1519,162,1,26)
 block(-561,1528,31,12,15,0,false)
 block(122,1391,109,78,20,-.18)
 tower(98,1405,22,152);tower(145,1382,22,152)
 tower(203,1384,19,105,18)
 block(201,1293,90,20,48,0,false)
 block(231,1518,30,68,58,-.2,false)
 // Old Parliament colonnade and pediment.
 block(229,1212,54,43,15,0,false)
 box(0xc6a381,230,1.1,1184,55,2.2,14)
 for(let i=0;i<12;i++){
  box(0xe2c098,207+4*i,7.8,1186,1.5,12,1.5)
  box(0xdaba96,207+4*i,13.6,1186,2.15,.86,2.15)
 }
 for(let i=0;i<12;i++)box(0xcba17b,229,14+i*.38,1188,54-4.3*i,.42,10)
 // One Galle Face podium and towers, Shangri-La, ITC sky bridge and Taj.
 block(1,826,98,231,28,.33)
 block(-17,873,38,59,158,.34);block(10,715,31,39,194,.34);block(-46,753,31,39,194,.34)
 block(58,908,34,113,126,.34,false,22)
 block(-54,564,62,146,23,.34)
 block(-57,599,35,62,208,.34);block(-58,511,38,65,143,.34)
 block(-48,556,16,92,101,.1,true,91)
 for(const [x,z,h] of [[58,908,126],[-57,599,208],[-58,511,143],[10,715,194],[-46,753,194]]){
  for(const j of [-1,1])box(0xd2d5d8,x+j*16,h/2,z-j*6,2,h,14,.34)
  box(0xd9dcd8,x,h,z,36,2,46,.34)
 }
 block(-182,282,38,147,50,.34,false)
 for(let j=0;j<11;j++)box(0xd5b595,-182,3+j*4.5,282,41,.75,150,.34)
 block(-112,52,96,32,16,.29,false);block(-148,-4,46,91,14,.29,false)
 box(0x9c482f,-112,16.3,52,100,1.4,34,.29)
 box(0x9c482f,-148,14.5,-4,49,1.4,94,.29)
 // Lotus Tower, beyond Beira Lake.
 box(0x838784,-920,123,770,11,246,11)
 for(let j=0;j<17;j++)instance('hill',j<5?0x7eae68:0xd24b84,-920,238+j*2,770,15+12*Math.sin(j/5),3,15+12*Math.sin(j/5))
 box(0xd6c9bb,-920,302,770,3,99,3)
 for(const poly of data.water)flat(poly,-.042,0x437779)
 for(const b of chunks.values()){
  const geo=new T.BufferGeometry()
  for(const [k,a,n] of [['position',b.pos,3],['color',b.col,3],['uv',b.uv,2]])geo.setAttribute(k,new T.Float32BufferAttribute(a,n))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,b.mat)
  mesh.receiveShadow=true;mesh.castShadow=b.mat!==concrete;scene.add(mesh)
 }
 const coast=[[-620,-1600],[-367,-1144],[-193,-454],[-112,-167],[-35,65],[12,229],[87,479],[174,736],[200,823],[265,880],[400,902],[389,1000],[435,1200],[541,1800]]
 const oceanMap=canvasMap(512,512,c=>{
  c.fillStyle='#296074';c.fillRect(0,0,512,512)
  for(let i=0;i<7600;i++){
   c.fillStyle=random()<.15?'#c6f6eb55':'#142c4240'
   c.fillRect(random()*512,random()*512,1+random()*2,3+random()*22)
  }
 })
 oceanMap.wrapS=oceanMap.wrapT=T.RepeatWrapping
 const waves=new T.MeshStandardMaterial({map:oceanMap,bumpMap:oceanMap,bumpScale:.65,roughness:.27,metalness:.41,side:T.DoubleSide})
 const sea=[],uv=[]
 for(let i=1;i<coast.length;i++){
  const [x,z]=coast[i-1],[u,v]=coast[i]
  for(const [X,Z] of [[x,z],[u,v],[2100,v],[x,z],[2100,v],[2100,z]]){
   sea.push(X,-.023,Z);uv.push(X/45,Z/45)
  }
  const a=Math.atan2(u-x,v-z),l=Math.hypot(u-x,v-z)
  box(0xb5b5a7,(x+u)/2,.04,(z+v)/2,6,.16,l+1,a)
  box(0x858177,(x+u)/2+2,.37,(z+v)/2,.7,.77,l+1,a)
  if(z>=65&&z<850){
   for(let j=0;j<l;j+=5){
    const X=x+(u-x)*j/l,Z=z+(v-z)*j/l
    box(0x8d969a,X+2,1,Z,.091,.94,.091)
    box(0xcac7c1,X+2,1.34,Z,.07,.07,5.1,a)
    if(j%30===0){
     box(0x212a30,X-1,2,Z,.13,4,.13)
     instance('bulb',0xffd091,X-1,4,Z,.5,.52,.5,a)
    }
   }
  }
  if(z>=65&&z<850)for(let j=0;j<l;j+=14){
   if(random()<.55)palms.add(x+(u-x)*j/l-6,z+(v-z)*j/l,8+random()*4)
   if(j%42===0)continue
   box(0x745138,x+(u-x)*j/l-12,.67,z+(v-z)*j/l,2.8,1.34,3,a)
   box(0x252328,x+(u-x)*j/l-12,1.72,z+(v-z)*j/l,2.6,.81,2.75,a)
   box(j%28?0x44736b:0xaf5831,x+(u-x)*j/l-12,2.22,z+(v-z)*j/l,3.4,.3,3.4,a)
  }
 }
 const plane=new T.BufferGeometry()
 plane.setAttribute('position',new T.Float32BufferAttribute(sea,3));plane.setAttribute('uv',new T.Float32BufferAttribute(uv,2));plane.computeVertexNormals()
 scene.add(new T.Mesh(plane,waves))
 // Plantings, bus shelters, railing and small pools of shade along the pavement.
 for(let i=0;i<course.length;i+=7){
  const p=course[i]
  const x=p.x+p.nx*9,z=p.z+p.nz*9,a=Math.atan2(-p.nz,p.nx)
  if(roadside(x,z,true)||signals.some(l=>Math.abs(l.i-i)<9))continue
  if(i%91===0){
   box(0x354550,x,2.75,z,3.1,.2,8,a)
   box(0x344850,x+p.nx,1.62,z+p.nz,.11,2.3,7.9,a)
   if(p.z>350&&p.z<1020){
    board('බස් නැවතුම    •    BUS STOP',x,2.88,z,6,.59,a+Math.PI/2,'#075452')
    for(let j=-3;j<=3;j++)box(0x748992,x+p.nx*.9-p.nz*j,1.54,z+p.nz*.9+p.nx*j,.15,2,.86,a)
   }
   box(0x515c62,x,.52,z,1,.24,7,a)
   for(const b of [-3.5,3.5])box(0x29383b,x-p.nz*b,1.4,z+p.nx*b,.14,2.8,.14,a)
  }else if(i%3&&!(p.z>360&&p.z<1020)){
   box(0xbdb6a8,x,.39,z,.44,.88,10.8,a)
   for(let j=-5;j<=5;j+=2){
    const b=j*.95
    instance('hill',j%3?0x40542a:0x4e622d,x+p.nx-p.nz*b,.8,z+p.nz+p.nx*b,1,random()*.85+.55,1.5,a)
   }
  }
  if(i%21===0&&p.z<1100){
   const h=6+random()*6
   for(const turn of [a,a+1.57])instance('tree'+i%4,0xabc494,x+p.nx*6,h/2,z+p.nz*6,h*.8,h,1,turn)
  }
 }
 const yaw=p=>Math.atan2(-p.nz,p.nx)
 const offset=(p,a,b=0)=>[p.x+a*p.nx-b*p.nz,p.z+a*p.nz+b*p.nx]

 function board(name,x,y,z,w,h,a,bg='#142535'){
  const map=canvasMap(768,192,c=>{
   c.fillStyle=bg;c.fillRect(0,0,768,192)
   if(w<6){c.strokeStyle='#ddd9be';c.lineWidth=3;c.strokeRect(7,7,754,178)}
   c.textAlign='center';c.fillStyle='#fffaeb';c.font='600 76px sans-serif'
   const rows=name.split('|')
   rows.forEach((text,i)=>c.fillText(text,384,rows.length===1?122:76+84*i,716))
  })
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  o.position.set(x,y,z);o.rotation.y=a+Math.PI;scene.add(o);signs.push(o)
 }
 board('කොළඹ කොටුව   •   கொழும்பு கோட்டை|COLOMBO FORT',-560,10,1535,24,4,Math.PI)
 board('ONE   GALLE   FACE',53,25,810,37,3.6,.33-Math.PI/2,'#3d3c35')
 board('SHANGRI-LA',78,108,902,36,7,.33-Math.PI/2)
 board('ITC RATNADIPA',-22,18,550,33,4,.33-Math.PI/2)
 board('TAJ   SAMUDRA',-161,11,278,26,5,.34-Math.PI/2)
 board('GALLE FACE HOTEL',-113,13,69,26,4,.29+Math.PI)
 for(const [i,label] of ['TEA HOUSE','FORT • MOBILE','බත් කඩේ','LANKA PHARMACY','සිංහල පොත්','CAFÉ  24','CITY BAKERS','சென்னை','COLOMBO STORES','LANKA TEXTILES','CAFE • TEA','BOOK SHOP','PHARMACY','MOBILE CITY','HOTEL  FORT'].entries()){
  board(label,-639+(i+4)*19,5.5,1587,14,2.3,0,['#176b62','#a4392a','#27487a'][i%3])
 }
 const roads=['York Street','Fort','Chatham Street','Galle Face','Galle Face Green','One Galle Face','Galle Road','Kollupitiya','Crescat','Liberty Plaza','Kollupitiya','Galle Face','Galle Face Green','One Galle Face','Fort','Colombo Fort','Lotus Road','Pettah','Fort Station']
 const lights=[]
 for(const [j,light] of signals.entries()){
  const {p,i}=light,a=yaw(p)
  const at=(d,h,b,w,H,l,c)=>{
   const [x,z]=offset(p,d,b);box(c,x,h,z,w,H,l,a)
  }
  at(0,.023,0,7.7,.018,.35,0xf4efdd)
  for(let k=-4;k<=4;k++)at(k*.86,.023,5,.48,.017,3.4,0xf3eee1)
  at(4.6,3,1,.13,6,.13,0x303337);at(2.9,5.85,1,3.55,.105,.12,0x363739)
  for(const [side,h] of [[1.45,5.13],[4.55,2.95]]){
   at(side,h,1,.53,1.57,.33,0x1e2225)
   for(let k=0;k<3;k++){
    const [x,z]=offset(p,side,.8)
    lights.push({light,k,x,y:h+.48-.48*k,z,a})
   }
  }
  const q=course[(i+course.length-20)%course.length],[x,z]=offset(q,5)
  board(roads[j]+'   ↑',x,3.1,z,4.9,1.21,yaw(q),'#11694e')
  box(0x898b80,x,1.4,z,.096,2.8,.096)
 }
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(1,10,6),new T.MeshBasicMaterial({toneMapped:false}),lights.length)
 const dummy=new T.Object3D(),color=new T.Color()
 lights.forEach(({x,y,z,a},i)=>{
  dummy.position.set(x,y,z);dummy.rotation.y=a;dummy.scale.set(.186,.186,.062);dummy.updateMatrix()
  bulbs.setMatrixAt(i,dummy.matrix)
 })
 scene.add(bulbs)
 ribbon(-.07,.07,.012,.012,0xf0eee2,i=>i%6>1)
 for(const side of [-1,1]){
  const gap=(i,p)=>signals.some(l=>Math.abs(l.i-i)<6)||side===1&&roadside(...offset(p,7.4),true)
  ribbon(3.82*side,3.93*side,.013,.013,side===1?0xf7c83e:0xfaf4dc,gap)
  ribbon(4.08*side,4.08*side,0,.16,0xa6a3a0,gap)
  ribbon(4.08*side,side===1?6.6:-4.32,.16,.16,0xb9b5a9,gap)
  for(let i=0;i<course.length;i+=3){
   const p=course[i],a=yaw(p)
   if(gap(i,p))continue
   const [x,z]=offset(p,side*4.14)
   box(i%2?0x3f4344:0xe7e4d7,x,.095,z,.19,.19,5.1,a)
   if(side===1&&p.z>355&&p.z<1050&&i%15===0){
    const [u,v]=offset(p,3.61)
    box(0x383632,u,.014,v,.35,.018,.77,a)
    for(let k=-3;k<=3;k++)box(0x13171a,u+k*p.nz*.095,.027,v-k*p.nx*.095,.29,.006,.044,a)
   }
   if(side===-1||i%9!==0)continue
   const [X,Z]=offset(p,5.87)
   if(i%27===0)lamp(X,Z,-p.nx,-p.nz,8.2)
   else{
    const seafront=p.z>130&&p.z<1050
    const kind=seafront?'palm':'tree'+(i%4),h=seafront?10+random()*4:6+random()*5
    const w=h*(.68+random()*.27)
    if(seafront){
     palms.add(X,Z,h*.75)
     box(0x41453e,X,.166,Z,.97,.018,1.01,a)
     for(const j of [-.42,-.32,.32,.42])box(0x202b2c,X+p.nx*j,.18,Z+p.nz*j,.047,.008,.94,a)
    }
    else for(const turn of [a,a+Math.PI/2])instance(kind,0xd3d9b9,X,.5*h,Z,w,h,1,turn)
    instance('shade',0x192721,X,.165,Z,w,1,w,a)
   }
   if(i%45===0){
    const [u,v]=offset(p,5.21,5)
    box(0x49745c,u,.51,v,.69,1,.65,a)
    box(0x252f27,u,1.06,v,.75,.14,.72,a)
   }
  }
 }
 return (s,eco)=>{
  update(s,eco)
  glazing.emissiveIntensity=stucco.emissiveIntensity=s.night?1.12:s.dusk?.12:0
  oceanMap.offset.x=-s.time*.016
  oceanMap.offset.y=.016*Math.sin(s.time*.75)
  waves.roughness=s.rain?.45:.16
  waves.envMapIntensity=s.dusk?1.6:1.05
  for(const sign of signs)sign.visible=sign.position.distanceToSquared(dummy.position.set(s.x,0,s.z))<260**2
  lights.forEach(({light,k},i)=>{
   const t=phase(light,s.time)
   bulbs.setColorAt(i,color.setHex(k===(t<19?2:t<22?1:0)?[0xff2012,0xffb10a,0x00ff80][k]:0x232425))
  })
  bulbs.instanceColor.needsUpdate=true
 }
}
