import * as T from 'three'
import {canvasMap} from './track.js'

// G90 colours, matched by eye to the press photos. [colour, metalness, roughness, clearcoat, clearcoat roughness]
export const paints={
 blue:['Marina Bay Blue',0x123e9b,.68,.24,1,.05],
 yellow:['São Paulo Yellow',0xf0b000,.05,.34,1,.04],
 violet:['Daytona Violet',0x3f2352,.62,.27,1,.05],
 green:['Isle of Man Green',0x00664a,.6,.26,1,.05],
 red:['Fire Red',0xa80f12,.5,.27,1,.05],
 silver:['Brooklyn Grey',0x7b8086,.6,.28,1,.05],
 white:['Alpine White',0xe6e8e8,.02,.36,1,.04],
 black:['Black Sapphire',0x07090d,.6,.22,1,.04],
 gray:['Frozen Deep Grey',0x4d4e50,.55,.45,.3,.42]
}
export function paint(m,style){
 const [,color,metalness,roughness,clearcoat,clearcoatRoughness]=paints[style]||paints.blue
 m.color.set(color)
 Object.assign(m,{metalness,roughness,clearcoat,clearcoatRoughness})
}

// Metal flakes under the clear lacquer glitter close by and blend into a smooth shine further away.
export function flakes(m){
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vFlake;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFlake=position;')
  shader.fragmentShader='varying vec3 vFlake;\n'+shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`#include <clearcoat_normal_fragment_begin>
  {
   vec3 at=vFlake*620.,cell=floor(at),wide=fwidth(at);float clear=1.-smoothstep(.5,2.2,max(wide.x,max(wide.y,wide.z)));
   vec3 r=fract(sin(vec3(dot(cell,vec3(127.1,311.7,74.7)),dot(cell,vec3(269.5,183.3,246.1)),dot(cell,vec3(113.5,271.9,124.6))))*43758.5453)-.5;
   normal=normalize(normal+r*(.3*clear+.04));
  }`)
   // Light reaches the colour only bent by the lacquer, never at a flat angle, so the colour itself does not turn silver at the edges.
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularF90=.12;')
 }
}

// European plate over the model's blank carbon panel. The electric cars carry an E.
function plate(o){
 const g=o.geometry;g.computeBoundingBox()
 const box=g.boundingBox,rear=o.material.name.endsWith('.020')
 const map=canvasMap(1040,220,c=>{
  c.fillStyle='#0c0d0f';c.fillRect(0,0,1040,220)
  c.fillStyle='#f3f4f1';c.beginPath();c.roundRect(7,7,1026,206,16);c.fill()
  c.fillStyle='#113c9c';c.beginPath();c.roundRect(7,7,88,206,[16,0,0,16]);c.fill()
  c.fillStyle='#ffd21c'
  for(let i=0;i<12;i++){const a=i*Math.PI/6;c.beginPath();c.arc(51+26*Math.sin(a),66+26*Math.cos(a),4,0,7);c.fill()}
  c.fillStyle='#fff';c.font='700 56px Arial, sans-serif';c.textAlign='center';c.fillText('D',51,180)
  // German plates use their own narrow lettering, drawn here as strokes.
  const glyphs={M:'0,1 0,0 .5,.55 1,0 1,1',G:'1,.22 .8,0 .2,0 0,.22 0,.78 .2,1 .8,1 1,.78 1,.52 .55,.52',9:'1,.45 .8,.58 .2,.58 0,.4 0,.18 .2,0 .8,0 1,.18 1,.62 .55,1',0:'.2,0 .8,0 1,.2 1,.8 .8,1 .2,1 0,.8 0,.2 .2,0',E:'1,0 0,0 0,1 1,1|0,.48 .82,.48'}
  c.strokeStyle='#101114';c.lineWidth=21;c.lineJoin='miter';c.lineCap='butt'
  let at=138
  for(const k of 'M*MG 90E'){
   if(k==='*'){
    for(const [y,color] of [[66,'#d9a441'],[152,'#8e979e']]){c.fillStyle=color;c.beginPath();c.arc(at+26,y,27,0,7);c.fill();c.fillStyle='#e9edf0';c.beginPath();c.arc(at+26,y,17,0,7);c.fill();c.fillStyle='#3667b0';c.fillRect(at+17,y-9,18,18)}
    at+=78;continue
   }
   if(k===' '){at+=46;continue}
   for(const line of glyphs[k].split('|')){c.beginPath();for(const p of line.split(' ')){const [x,y]=p.split(',').map(Number);c.lineTo(at+10+x*(k==='M'?84:72),43+y*134)}c.stroke()}
   at+=k==='M'?128:114
  }
 })
 map.anisotropy=8
 const m=new T.Mesh(new T.PlaneGeometry(.52,.11),new T.MeshStandardMaterial({map,roughness:.42,metalness:.05}))
 const y=(box.min.y+box.max.y)/2
 m.position.set((box.min.x+box.max.x)/2,y,rear?box.min.z-.004:box.max.z+.006)
 m.rotation.set(rear?.19:0,rear?Math.PI:0,0,'YXZ')
 m.castShadow=m.receiveShadow=true
 o.parent.add(m)
}

function tireMap(){
 const t=canvasMap(512,1024,c=>{
  c.fillStyle='#aaa';c.fillRect(0,0,512,1024)
  for(const x of [117,201,311,395]){
   c.fillStyle='#202020';c.fillRect(x-7,0,14,1024)
   c.fillStyle='#eee';c.fillRect(x+7,0,2,1024)
  }
  for(let y=-24;y<=1024;y+=32){
   for(let side of [-1,1]){
    c.strokeStyle='#434343';c.lineWidth=5;c.beginPath()
    c.moveTo(256+side*39,y);c.lineTo(256+side*126,y+12);c.lineTo(256+side*218,y+12);c.stroke()
   }
  }
 })
 t.wrapS=t.wrapT=T.RepeatWrapping;t.channel=1;t.anisotropy=8;t.colorSpace=T.NoColorSpace
 return t
}

// The source uses palette UVs. Keep those for colour and give grain its own metric coordinates.
export function finishes(car){
 function surface(type){
  let seed=7
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Leather pebbles: rounded cells with narrow creases between them. The pattern repeats without a seam.
  function grain(c,cells,random){
   const n=1024,points=Array.from({length:cells*cells},()=>[random(),random(),random()]),image=c.createImageData(n,n)
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*cells,v=y/n*cells,i=Math.floor(u),j=Math.floor(v);let a=9,b=9,tone=0
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){
     const o=points[(i+p+cells)%cells+cells*((j+q+cells)%cells)],d=Math.hypot(i+p+o[0]-u,(j+q+o[1]-v)*1.15)
     if(d<a){b=a;a=d;tone=o[2]}else if(d<b)b=d
    }
    const k=4*(x+y*n),g=70+Math.min(1,(b-a)*2.6)**.6*(105+45*tone);image.data[k]=image.data[k+1]=image.data[k+2]=g;image.data[k+3]=255
   }
   c.putImageData(image,0,0)
  }
  const t=canvasMap(1024,1024,c=>{
   c.scale(2,2)
   c.fillStyle='#888';c.fillRect(0,0,512,512)
   if(type==='hide'||type==='seat'){
    grain(c,type==='seat'?120:88,random)
    if(type==='seat'){
     for(let row=0;row<64;row++)for(let col=0;col<64;col++){
      const x=col*8+(row%2)*4,y=row*8
      c.fillStyle='#bbbbbb';c.beginPath();c.arc(x,y+.6,1.42,0,7);c.fill()
      c.fillStyle='#1b1b1b';c.beginPath();c.arc(x,y,1.12,0,7);c.fill()
     }
    }
   }else if(type==='weave'){
    for(let y=-16;y<512;y+=8)for(let x=-16;x<512;x+=8){
     const twist=(x+y)%16===0
     const g=c.createLinearGradient(x,y,x+(twist?8:0),y+(twist?0:8))
     g.addColorStop(0,'#333');g.addColorStop(.48,twist?'#eee':'#999');g.addColorStop(1,'#222')
     c.fillStyle=g;c.fillRect(x,y,8,8)
    }
   }else{
    for(let i=0;i<512;i++){
     c.fillStyle=i%6<2?'#282828':'#bebebe';c.fillRect(0,i,512,1)
    }
   }
  })
  t.colorSpace=T.NoColorSpace;t.channel=1;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
  return t
 }
 const pores=canvasMap(512,512,c=>{
  c.fillStyle='#fff';c.fillRect(0,0,512,512)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   c.fillStyle='#6a5e5e';c.beginPath();c.arc(x*8+(y%2)*4,y*8,1.1,0,Math.PI*2);c.fill()
  }
 })
 pores.channel=1;pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.anisotropy=8
 const tread=tireMap()
 const leather=surface('hide'),seat=surface('seat'),carbon=surface('weave'),optic=surface('prism')
 const holders=[]
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,g=o.geometry
  if(m.name.startsWith('MAT_CarbonFiberMatte'))holders.push(o)
  if(m.name==='Deep metallic blue'){if(m.color.getHex()!==paints.blue[1])flakes(m);paint(m,'blue')}
  if(m.name==='Tire'){
   const p=g.attributes.position,uv=new Float32Array(p.count*2)
   g.computeBoundingBox()
   const width=g.boundingBox.max.x-g.boundingBox.min.x
   for(let i=0;i<p.count;i++){
    uv[i*2]=(p.getX(i)-g.boundingBox.min.x)/width
    uv[i*2+1]=Math.atan2(p.getY(i),p.getZ(i))/Math.PI
   }
   g.setAttribute('uv1',new T.BufferAttribute(uv,2))
   m.bumpMap=tread;m.bumpScale=.0014;m.roughness=.82;m.color.setHex(0x242428)
  }
  if(m.name==='Rim'){m.color.setHex(0x23262d);m.metalness=.9;m.roughness=.24}
  if(m.name.startsWith('Graphite wheels')){m.color.setHex(0x363941);m.metalness=.86;m.roughness=.31}
  if(m.name.startsWith('Brakes')){m.color.setHex(0xb08a3c);m.metalness=.55;m.roughness=.38}
  if(m.name==='Inner glass'){
   // Clear in front, dark privacy glass behind the front seats.
   o.material=m.clone();o.material.vertexColors=true;o.material.side=T.DoubleSide;o.material.opacity=1;o.material.color.set(0xffffff);o.material.needsUpdate=true
   const p=g.attributes.position,tint=new Float32Array(p.count*4),rear=/^(Window)?Rear/.test(o.parent.name)
   for(let i=0;i<p.count;i++)tint.set(rear||o.parent.name==='Body'&&p.getZ(i)<-1?[.008,.009,.011,.76]:[.5,.55,.6,.025],i*4)
   g.setAttribute('color',new T.BufferAttribute(tint,4))
  }
  if(m.name==='Headlight lens'||m.name==='Tail glass'){
   m.roughness=.08;m.metalness=.25;m.opacity=m.name==='Tail glass'?.32:.105
  }
  const trim=m.name.startsWith('Carbon'),lamp=m.name==='Lamp housings'
  if(m.name.includes('InteriorTilling')){
   m.roughness=.57;m.metalness=.03
   m.bumpMap=m.map;m.bumpScale=.00038
  }
  if(!trim&&!lamp&&!['Upholstery','Leather'].includes(m.name))return
  const pos=g.attributes.position,uv=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
   uv[2*i]=(pos.getX(i)+.74*pos.getZ(i))*5
   uv[2*i+1]=(pos.getY(i)+.66*pos.getZ(i)-.27*pos.getX(i))*5
  }
  g.setAttribute('uv1',new T.BufferAttribute(uv,2))
  m.bumpMap=trim?carbon:lamp?optic:m.name==='Leather'?seat:leather
  m.bumpScale=trim?.00029:lamp?.00038:m.name==='Leather'?.00052:.00045
  if(m.name==='Leather'){
   m.map=pores;m.roughnessMap=seat
   m.color.setHex(0xb40d21)
  }
  m.roughness=trim?.3:lamp?.21:m.name==='Leather'?.86:.5
  if(trim){m.metalness=.32;m.roughnessMap=carbon}
  if(lamp){m.metalness=.72;m.color.set(0x737e90)}
  if(m.name==='Upholstery'&&o.parent.name==='Steering'){
   o.material=m.clone();o.material.roughness=.38;o.material.metalness=.23
   o.material.color.set(0x85898d)
  }
 })
 holders.forEach(plate)
}
