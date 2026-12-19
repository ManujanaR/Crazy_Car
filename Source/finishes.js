import * as T from 'three'
import {canvasMap} from './track.js'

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
 const leather=surface('hide'),seat=surface('seat'),carbon=surface('weave'),optic=surface('prism')
 car.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,g=o.geometry
  if(m.name==='Deep metallic blue'){m.roughness=.18;m.clearcoatRoughness=.075}
  if(m.name==='Inner glass')m.opacity=.025
  if(m.name==='Headlight lens'||m.name==='Tail glass'){
   m.roughness=.08;m.metalness=.25;m.opacity=m.name==='Tail glass'?.37:.14
  }
  const trim=m.name.startsWith('Carbon'),lamp=m.name==='Lamp housings'
  if(!trim&&!lamp&&!['Upholstery','Leather'].includes(m.name))return
  const pos=g.attributes.position,uv=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
   uv[2*i]=(pos.getX(i)+.68*pos.getZ(i))*5
   uv[2*i+1]=(pos.getY(i)+.56*pos.getZ(i))*5
  }
  g.setAttribute('uv1',new T.BufferAttribute(uv,2))
  m.bumpMap=trim?carbon:lamp?optic:m.name==='Leather'?seat:leather
  m.bumpScale=trim?.00029:lamp?.00038:m.name==='Leather'?.00062:.00025
  if(m.name==='Leather'){m.roughnessMap=seat}
  m.roughness=trim?.3:lamp?.21:m.name==='Leather'?.94:.46
  if(trim){m.metalness=.32;m.roughnessMap=carbon}
  if(lamp){m.metalness=.72;m.color.set(0x737e90)}
  if(m.name==='Upholstery'&&o.parent.name==='Steering'){
   o.material=m.clone();o.material.roughness=.38;o.material.metalness=.23
   o.material.color.set(0xa5aab0)
  }
 })
}
