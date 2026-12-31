// Writes the light set for weak computers: the models of Ready/ with pictures of half the size, at most 512. node Source/light.mjs
import fs from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
fs.mkdirSync('Ready/Light',{recursive:true})
let before=0,after=0
await Promise.all(fs.readdirSync('Ready').filter(f=>f.endsWith('.glb')).map(async file=>{
 const b=fs.readFileSync('Ready/'+file),n=b.readUInt32LE(12),json=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),parts=[],small=new Map()
 for(const i of json.images||[]){
  const v=json.bufferViews[i.bufferView],image=await loadImage(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength))
  // Small ones are signs, lamps and plain colours: halving them saves nothing and shows.
  const k=Math.min(1,Math.max(.5,256/Math.max(image.width,image.height)),512/Math.max(image.width,image.height)),w=Math.max(1,Math.round(image.width*k)),h=Math.max(1,Math.round(image.height*k))
  before+=image.width*image.height*5.33;after+=w*h*5.33
  if(k===1)continue
  const c=createCanvas(w,h),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(image,0,0,w,h);small.set(i.bufferView,await c.encode('webp',86));i.mimeType='image/webp'
 }
 let at=0;json.bufferViews.forEach((v,i)=>{const d=small.get(i)||bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),gap=-d.length&3;v.byteOffset=at;v.byteLength=d.length;parts.push(d,Buffer.alloc(gap));at+=d.length+gap})
 json.buffers[0].byteLength=at
 const text=Buffer.from(JSON.stringify(json)),head=Buffer.concat([text,Buffer.alloc(-text.length&3,32)]),out=Buffer.alloc(20),mid=Buffer.alloc(8)
 out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(28+head.length+at,8);out.writeUInt32LE(head.length,12);out.write('JSON',16);mid.writeUInt32LE(at,0);mid.write('BIN\0',4)
 fs.writeFileSync('Ready/Light/'+file,Buffer.concat([out,head,mid,...parts]))
}))
console.log(`Light set: pictures ${Math.round(before/1e6)} -> ${Math.round(after/1e6)} MB on the graphics chip`)
