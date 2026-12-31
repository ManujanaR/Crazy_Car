import * as T from 'three'
import {canvasMap,curvedBough,makeRng,mergeGeos,paintVerts as paint,snowy} from './track.js'

// Things that stand in the town, the desert and by the sea. All drawn in code, so the game stays offline.
const move=(g,x,y,z,rx=0,ry=0,rz=0)=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(1,1,1)))
// Colours are written as they look on screen.
const paintVerts=(g,f)=>paint(g,(...a)=>{f(...a);a[6].convertSRGBToLinear()})
const plain=(g,r=1,gr=r,b=r)=>paintVerts(g,(x,y,z,nx,ny,nz,c)=>c.setRGB(r,gr,b))

// Front with rows of windows. The second picture holds the lit ones for the night.
function facade(floors,windows,shop,seed,names=[]){
 const rng=makeRng(seed),lit=[],w=512,h=512,floor=h/floors
 const day=canvasMap(w,h,c=>{
  c.fillStyle='#f2efe8';c.fillRect(0,0,w,h)
  for(let i=0;i<900;i++){c.fillStyle=rng.next()<.5?'#00000008':'#ffffff18';c.fillRect(rng.range(0,w),rng.range(0,h),rng.range(4,40),rng.range(2,10))}
  c.fillStyle='#8f8a80';c.fillRect(0,h-22,w,22)
  for(let f=0;f<floors;f++)for(let i=0;i<windows;i++){
   const ground=f===floors-1,step=w/windows,big=ground&&shop,ww=step*(big?.8:.44),hh=floor*(big?.66:.52),x=step*(i+.5)-ww/2,y=floor*f+floor*(big?.2:.24)
   if(ground&&!shop&&i===windows>>1){c.fillStyle='#4a3527';c.fillRect(x,h-floor*.72,ww,floor*.72);c.fillStyle='#d8c9a5';c.fillRect(x+ww*.2,h-floor*.64,ww*.6,floor*.2);continue}
   c.fillStyle='#fbfaf6';c.fillRect(x-7,y-7,ww+14,hh+14);c.fillStyle='#b4b0a6';c.fillRect(x-10,y+hh+6,ww+20,7)
   const g=c.createLinearGradient(0,y,0,y+hh);g.addColorStop(0,'#6f8796');g.addColorStop(.5,'#33434f');g.addColorStop(1,'#1f2a33');c.fillStyle=g;c.fillRect(x,y,ww,hh)
   c.fillStyle='#fbfaf6';c.fillRect(x+ww/2-3,y,6,hh);if(!big)c.fillRect(x,y+hh*.36,ww,5)
   if(!big&&seed%2){c.fillStyle='#58705f';c.fillRect(x-ww*.42,y-4,ww*.32,hh+8);c.fillRect(x+ww*1.1,y-4,ww*.32,hh+8)}
   if(big||rng.next()<.42)lit.push([x,y,ww,hh,big])
  }
 })
 // Signs over the shops, readable from the street
 const sign=c=>{if(!shop)return;const top=h-floor+2,high=floor*.17;c.fillStyle=['#7d2320','#234a66','#2f5a38'][seed%3];c.fillRect(0,top,w,high);c.fillStyle='#fff6e0';c.font=`700 ${high*.72}px Georgia, serif`;c.textAlign='center';c.textBaseline='middle';for(const [i,n] of names.entries())c.fillText(n,w*(i+.5)/names.length,top+high*.54,w/names.length*.9)}
 const night=canvasMap(w,h,c=>{
  c.fillStyle='#000';c.fillRect(0,0,w,h)
  if(shop){c.globalAlpha=.6;sign(c);c.globalAlpha=1}
  for(const [x,y,ww,hh,big] of lit){c.fillStyle=big?'#ffdfae':['#ffc773','#ffd99c','#e8b265'][rng.next()*3|0];c.fillRect(x,y,ww/2-3,hh);c.fillRect(x+ww/2+3,y,ww/2-3,hh)}
 })
 {const c=day.image.getContext('2d');sign(c);day.needsUpdate=true}
 // Glass mirrors the sky, plaster does not.
 const gloss=canvasMap(w,h,c=>{
  c.fillStyle='#0f0';c.fillRect(0,0,w,h);c.fillStyle='#001800'
  for(let f=0;f<floors;f++)for(let i=0;i<windows;i++){const big=f===floors-1&&shop,step=w/windows,ww=step*(big?.8:.44);c.fillRect(step*(i+.5)-ww/2,floor*f+floor*(big?.2:.24),ww,floor*(big?.66:.52))}
 })
 gloss.colorSpace=T.NoColorSpace;day.anisotropy=8
 return new T.MeshStandardMaterial({map:day,roughnessMap:gloss,emissiveMap:night,emissive:0xffffff,emissiveIntensity:0,roughness:.92})
}
// Four walls standing on y=0, front towards +z.
function walls(w,h,d){
 const sides=[[0,0,d/2,0,w],[0,0,-d/2,Math.PI,w],[w/2,0,0,Math.PI/2,d],[-w/2,0,0,-Math.PI/2,d]].map(([x,,z,turn,size])=>move(new T.PlaneGeometry(size,h),x,h/2,z,0,turn))
 return mergeGeos(sides)
}
function gable(w,h,d,rise){
 const o=.5,p=[],quad=(...v)=>p.push(...v[0],...v[1],...v[2],...v[0],...v[2],...v[3])
 const W=w/2+o,D=d/2+o,low=h-.35,top=h+rise
 quad([-W,low,D],[W,low,D],[W,top,0],[-W,top,0]);quad([W,low,-D],[-W,low,-D],[-W,top,0],[W,top,0])
 // Undersides and the walls under the roof
 quad([-W,top,0],[W,top,0],[W,low,D],[-W,low,D]);quad([W,top,0],[-W,top,0],[-W,low,-D],[W,low,-D])
 for(const s of [1,-1]){const x=s*w/2,a=[x,h-.1,s*d/2],b=[x,h-.1,-s*d/2];p.push(...a,...b,x,top-.1,0)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
 const n=p.length/3
 return paintVerts(g,(x,y,z,nx,ny,nz,c,i)=>i>=n-6?c.setRGB(.82,.79,.72):c.setRGB(.50,.22,.15).multiplyScalar(i<12?1:.4))
}
function flat(w,h,d){
 return mergeGeos([plain(move(new T.BoxGeometry(w+.5,.55,d+.5),0,h+.2,0),.42,.42,.43),plain(move(new T.BoxGeometry(3,2.2,3),w*.22,h+1.4,0),.55,.55,.56)])
}

// What stands out from the walls: window frames, sills, balconies, awnings, doorsteps and drainpipes, at the places the picture has them
function relief(w,h,d,floors,windows,shop,balconies){
 const parts=[],high=h/floors,white=[.93,.92,.88],box=(a,b,c,x,y,z,turn,color)=>parts.push(plain(move(new T.BoxGeometry(a,b,c).translate(x,y,z),0,0,0,0,turn),...color))
 for(const [turn,size,out] of [[0,w,d/2],[Math.PI,w,d/2],[Math.PI/2,d,w/2],[-Math.PI/2,d,w/2]]){
  const step=size/windows,front=turn===0
  for(let f=0;f<floors;f++)for(let i=0;i<windows;i++){
   const low=f===floors-1,big=low&&shop,x=step*(i+.5)-size/2
   if(low&&!shop&&i===windows>>1){box(step*.7,.16,.7,x,.42,out+.35,turn,[.6,.59,.56]);box(step*.75,.1,.8,x,high*.8,out+.4,turn,[.4,.36,.32]);continue}
   const a=step*(big?.8:.44),b=high*(big?.66:.52),y=h-high*f-high*(big?.2:.24)-b/2
   for(const s of [-1,1])box(.1,b+.2,.14,x+s*(a/2+.05),y,out+.05,turn,white)
   box(a+.3,.1,.14,x,y+b/2+.05,out+.05,turn,white);box(a+.4,.09,.3,x,y-b/2-.06,out+.1,turn,[.7,.68,.64])
   if(big&&(front||turn===Math.PI))parts.push(plain(move(new T.BoxGeometry(a+.3,.06,1.1).rotateX(.42).translate(x,y+b/2+.02,out+.55),0,0,0,0,turn),...(i%2?[.62,.16,.14]:[.86,.83,.75])))
   if(balconies&&front&&!low&&i%2===f%2){
    const base=y-b/2-.35;box(a+1,.14,1.15,x,base,out+.57,turn,[.75,.74,.7]);box(a+1,.06,.06,x,base+1,out+1.1,turn,[.2,.21,.23])
    for(const s of [-1,1])box(.05,.06,1.1,x+s*(a+.95)/2,base+1,out+.57,turn,[.2,.21,.23])
    for(let k=0;k<=9;k++)box(.03,.95,.03,x+(k/9-.5)*(a+.95),base+.52,out+1.1,turn,[.2,.21,.23])
   }
  }
  if(front)for(const s of [-1,1])box(.07,h,.07,s*(size/2-.2),h/2,out+.05,turn,[.3,.31,.32])
 }
 return parts
}

export function props(kind,{leaf,cliff}){
 const matte=snowy(new T.MeshStandardMaterial({vertexColors:true,roughness:.9})),metal=new T.MeshStandardMaterial({color:0x2b3036,roughness:.5,metalness:.6})
 const fronts=[facade(2,4,false,1),facade(3,4,true,2,['Bäckerei','Café am Markt']),facade(3,5,false,3),facade(5,6,true,4,['Apotheke','Buchladen','Blumen'])]
 const house=(w,h,d,front,roof,...relievo)=>kind([[roof,matte],[mergeGeos(relief(w,h,d,...relievo)),matte,110],[walls(w,h,d),front]],true,520)
 // Palm: slightly bent ringed trunk with a crown of arching fronds
 const stem=new T.CylinderGeometry(.13,.24,7.4,8,12);move(stem,0,3.7,0)
 {const p=stem.getAttribute('position');for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+(p.getY(i)/7.4)**2*.9);stem.computeVertexNormals()}
 paintVerts(stem,(x,y,z,nx,ny,nz,c)=>{const ring=Math.round(y/.62)%2?.8:1;c.setRGB(.42*ring,.34*ring,.25*ring)})
 const crown=mergeGeos(Array.from({length:26},(_,i)=>move(curvedBough(i%2?3.6:3.1,1.1,i%3?1.9:.7,.2,6),.9,7.35,0,-.1-i%4*.22,i*2.4,0)))
 // One frond out of the picture of the scanned fern
 {const uv=crown.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,.1+uv.getX(i)*.14,.8-uv.getY(i)*.69)}
 // Saguaro cactus with ribs and two arms
 const arm=(r,l)=>new T.CapsuleGeometry(r,l,5,14)
 const cactus=mergeGeos([move(arm(.27,3.5),0,1.95,0),move(arm(.17,.55),.5,1.75,0,0,0,Math.PI/2),move(arm(.17,1.15),.86,2.35,0),move(arm(.15,.45),-.44,2.3,0,0,0,Math.PI/2),move(arm(.15,.8),-.74,2.7,0)])
 paintVerts(cactus,(x,y,z,nx,ny,nz,c)=>{const rib=.62+.38*Math.abs(Math.sin(Math.atan2(nz,nx)*7));c.setRGB(.25*rib,.42*rib,.21*rib)})
 // Table mountain in red rock layers
 const mesa=new T.CylinderGeometry(.72,1,1,18,8);move(mesa,0,.5,0)
 {
  const p=mesa.getAttribute('position'),rng=makeRng(88),bump=Array.from({length:19},()=>rng.range(.8,1.12));bump[18]=bump[0]
  for(let i=0;i<p.count;i++){const a=(Math.atan2(p.getZ(i),p.getX(i))/Math.PI/2+1)%1*18,k=bump[Math.round(a)%18],y=p.getY(i),r=k*(y<.45?1.35-y*.8:1);p.setX(i,p.getX(i)*r);p.setZ(i,p.getZ(i)*r)}
  mesa.computeVertexNormals();paintVerts(mesa,(x,y,z,nx,ny,nz,c)=>{const k=.8+.2*Math.sin(y*43);c.setRGB(1.1*k,.78*k,.58*k)})
 }
 const mast=mergeGeos([move(new T.CylinderGeometry(.05,.09,6.4,8),0,3.2,0),move(new T.CylinderGeometry(.035,.045,2.3,6),0,6.5,1.05,Math.PI/2-.12),move(new T.BoxGeometry(.24,.1,.7),0,6.62,2.2)])
 const glow=new T.MeshStandardMaterial({color:0xfff4dc,emissive:0xffd9a0,emissiveIntensity:0}),head=move(new T.BoxGeometry(.18,.03,.6),0,6.56,2.2)
 const pool=new T.MeshBasicMaterial({map:canvasMap(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffcf8a');g.addColorStop(.5,'#6b4f2a');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,128,128)}),transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,visible:false,fog:false,polygonOffset:true,polygonOffsetFactor:-3})
 // Glow around a lit lamp
 const shine=pool.clone();shine.side=T.DoubleSide;const halo=mergeGeos([0,1,2].map(i=>move(new T.PlaneGeometry(2.6,2.6),0,6.5,2.2,0,i*Math.PI/3)))
 const bars=[move(new T.BoxGeometry(.05,.05,4.42),0,1,0),move(new T.BoxGeometry(.04,.04,4.42),0,.2,0)]
 for(let i=0;i<15;i++)bars.push(move(new T.BoxGeometry(i%7?.022:.06,i%7?.8:1.05,i%7?.022:.06),0,i%7?.6:.52,-2.05+i*.293))
 const wire=mergeGeos([move(new T.CylinderGeometry(.11,.15,8.2,7),0,4.1,0),move(new T.BoxGeometry(2.1,.12,.12),0,7.5,0),...[-.9,0,.9].map(x=>move(new T.CylinderGeometry(.05,.05,.22,6),x,7.68,0))])
 const kinds={
  house:house(10,6,9,fronts[0],gable(10,6,9,3.6),2,4,false,false),shop:house(12,9.4,11,fronts[1],gable(12,9.4,11,3.8),3,4,true,true),
  terrace:house(14,9.2,11,fronts[2],gable(14,9.2,11,3.4),3,5,false,true),block:house(18,15.5,13,fronts[3],flat(18,15.5,13),5,6,true,true),
  palm:kind([[stem,matte],[crown,leaf]],true,420),cactus:kind([[cactus,matte]],true,300),mesa:kind([[mesa,new T.MeshStandardMaterial({vertexColors:true,map:cliff,roughness:.95})]],false,Infinity),
  lamp:kind([[mast,metal],[head,glow],[halo,shine]],false,300),pool:kind([[new T.PlaneGeometry(13,13).rotateX(-Math.PI/2),pool]],false,260),
  fence:kind([[mergeGeos(bars),metal]],false,200),wire:kind([[wire,new T.MeshStandardMaterial({color:0x5a4635,roughness:.95})]],false,420)
 }
 // Light of windows and lamps: 0 by day to 1 at night
 const evening=v=>{for(const m of fronts)m.emissiveIntensity=v*.85;glow.emissiveIntensity=v*4;pool.visible=shine.visible=v>.5}
 return {kinds,evening,buildings:{house:[10,9],shop:[12,11],terrace:[14,11],block:[18,13]}}
}
