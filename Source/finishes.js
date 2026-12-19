import * as T from 'three'
import {canvasMap} from './track.js'

export function paint(m,style){
 const gray=style!=='blue'
 m.color.set(gray?0x676564:0x123e9b)
 m.metalness=gray?.49:.68
 m.roughness=gray?.43:.18
 m.clearcoat=gray?.34:1
 m.clearcoatRoughness=gray?.39:.068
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
  const t=canvasMap(1024,1024,c=>{
   c.scale(2,2)
   c.fillStyle='#888';c.fillRect(0,0,512,512)
   if(type==='hide'||type==='seat'){
    for(let i=0;i<28000;i++){
     const x=512*random(),y=512*random()
     c.fillStyle=random()<.5?'#bbbbbb90':'#39393960'
     c.beginPath();c.ellipse(x,y,1+random()*3,1+random(),random()*3,0,7);c.fill()
    }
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
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,g=o.geometry
  if(m.name==='Deep metallic blue')paint(m,'blue')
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
  if(m.name==='Rim'){m.color.setHex(0x191b21);m.metalness=.9;m.roughness=.24}
  if(m.name.startsWith('Graphite wheels')){m.color.setHex(0x363941);m.metalness=.86;m.roughness=.31}
  if(m.name==='Inner glass')m.opacity=.025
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
  m.bumpScale=trim?.00029:lamp?.00038:m.name==='Leather'?.00062:.00025
  if(m.name==='Leather'){
   m.map=pores;m.roughnessMap=seat
   m.color.setHex(0xb40d21)
  }
  m.roughness=trim?.3:lamp?.21:m.name==='Leather'?.99:.52
  if(trim){m.metalness=.32;m.roughnessMap=carbon}
  if(lamp){m.metalness=.72;m.color.set(0x737e90)}
  if(m.name==='Upholstery'&&o.parent.name==='Steering'){
   o.material=m.clone();o.material.roughness=.38;o.material.metalness=.23
   o.material.color.set(0xa5aab0)
  }
 })
}
