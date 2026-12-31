import {createCanvas,loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
import * as T from 'three'
const file=fs.readFileSync('G90-review.glb'),b=file.readUInt32LE(12)+20,j=JSON.parse(file.subarray(20,b))
const bytes=v=>{const view=j.bufferViews[v];return file.subarray(b+8+view.byteOffset,b+8+view.byteOffset+view.byteLength)}
const read=k=>{const a=j.accessors[k],d=bytes(a.bufferView);return new (a.componentType===5126?Float32Array:Uint32Array)(d.buffer,d.byteOffset,d.length/4)}
const images=await Promise.all(j.images.map(async im=>{const img=await loadImage(bytes(im.bufferView)),w=img.width,h=img.height,c=createCanvas(w,h).getContext('2d');c.drawImage(img,0,0);return c.getImageData(0,0,w,h)}))
const W=2560,H=1600,canvas=createCanvas(W,H),ctx=canvas.getContext('2d'),depth=new Float32Array(W*H)
function draw(name,eye,aim,fov,open){
 depth.fill(1000)
 const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#a4b3c2');bg.addColorStop(.49,'#edf0f4');bg.addColorStop(1,'#9aa6b5')
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
 if(Math.hypot(...eye)>3){
 const q=new T.PerspectiveCamera(fov,W/H,.017,100);q.position.set(...eye);q.lookAt(...aim);q.updateMatrixWorld()
 ctx.save()
 for(const [x,z,r,l,a] of [[0,0,.82,2.19,.68],[0,0,.94,2.4,.26],[.85,1.61,.15,.21,.99],[-.85,1.61,.15,.21,.99],[.85,-1.39,.15,.21,.99],[-.85,-1.39,.15,.21,.99]]){
 ctx.filter='blur('+(r>.5?48:11)+'px)';ctx.fillStyle='rgba(3,9,18,'+a+')';ctx.beginPath()
 for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
 const pt=new T.Vector3(x+u*r,0,z+v*l).project(q)
 ctx.lineTo((pt.x+1)*W/2,(1-pt.y)*H/2)
 }ctx.fill()
 }
 ctx.restore()
}
 const pic=ctx.getImageData(0,0,W,H),data=pic.data,cam=new T.PerspectiveCamera(fov,W/H,.017,100)
 cam.position.set(...eye);cam.lookAt(...aim);cam.updateMatrixWorld()
 const light=new T.Vector3(2,7,5).normalize()
 for(let pass=0;pass<2;pass++)for(let n of j.nodes){
  const rot=new T.Quaternion(),anim=j.animations.find(a=>a.name===n.name)
  if(open&&anim)rot.fromArray(read(anim.samplers[0].output).slice(-4))
  const off=new T.Vector3(...n.translation)
  for(const p of j.meshes[n.mesh].primitives){
   const m=j.materials[p.material],mat=m.pbrMetallicRoughness
   if(+(m.alphaMode==='BLEND')!==pass)continue
   const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=p.attributes.TEXCOORD_0!=null?read(p.attributes.TEXCOORD_0):null,idx=read(p.indices),img=images[mat.baseColorTexture?.index],col=mat.baseColorFactor
   const ao=p.attributes.COLOR_0==null?null:read(p.attributes.COLOR_0)
   const xy=new Float32Array(pos.length),colors=new Float32Array(pos.length)
   const q=new T.Vector3(),N=q.clone(),v=q.clone()
   for(let i=0;i<pos.length;i+=3){
    q.fromArray(pos,i).applyQuaternion(rot).add(off)
    N.fromArray(norm,i).applyQuaternion(rot)
    v.subVectors(q,cam.position).normalize()
    if(N.dot(v)>0)N.negate()
    const dot=Math.max(0,-N.dot(v)),F=(1-dot)**4
    v.reflect(N)
    const stripe=Math.exp(-(((v.y-.28*Math.abs(v.x))/.046)**2))*Math.abs(v.x)
    const spec=.022+Math.max(0,v.y)*.42+stripe*2.7+Math.max(0,v.y)**4*Math.exp(-((v.x/.21)**2))*1.8
    let diffuse=.28+.25*N.y+.78*Math.max(0,N.dot(light))+mat.metallicFactor*spec
    if(n.name==='Engine'||n.name==='Body'&&m.name==='Upholstery')diffuse*=1.05
    for(let c=0;c<3;c++){
     const val=col[c]*diffuse+(.13+.59*F)*spec*(1-mat.roughnessFactor)**3+(m.emissiveFactor?.[c]||0)*.45
     colors[i+c]=Math.min(255,Math.pow(Math.max(.0001,val*(ao?.[i+c]??1)),.45)*255)
    }
    q.project(cam);xy[i]=(q.x+1)*W/2;xy[i+1]=(1-q.y)*H/2;xy[i+2]=q.z
   }
   for(let k=0;k<idx.length;k+=3){
    const a=idx[k]*3,d=idx[k+1]*3,e=idx[k+2]*3
    const x=xy[a],y=xy[a+1],z=xy[a+2],x1=xy[d],y1=xy[d+1],z1=xy[d+2],x2=xy[e],y2=xy[e+1],z2=xy[e+2]
    if(Math.max(z,z1,z2)>1||Math.min(z,z1,z2)<-1)continue
    const den=(y1-y2)*(x-x2)+(x2-x1)*(y-y2)
    if(!den)continue
    const xmax=Math.min(W-1,Math.max(x,x1,x2)),ymax=Math.min(H-1,Math.max(y,y1,y2)),xmin=Math.max(0,Math.ceil(Math.min(x,x1,x2)))
    for(let yy=Math.max(0,Math.ceil(Math.min(y,y1,y2)));yy<=ymax;yy++)for(let xx=xmin;xx<=xmax;xx++){
     const A=((y1-y2)*(xx-x2)+(x2-x1)*(yy-y2))/den,B=((y2-y)*(xx-x2)+(x-x2)*(yy-y2))/den,C=1-A-B
     if(A<0||B<0||C<0)continue
     const dist=A*z+B*z1+C*z2,r=yy*W+xx
     if(dist>depth[r])continue
     let tc=0
     if(img&&uv){
      const u=A*uv[a/3*2]+B*uv[d/3*2]+C*uv[e/3*2],v=A*uv[a/3*2+1]+B*uv[d/3*2+1]+C*uv[e/3*2+1]
      tc=4*(Math.floor((u-Math.floor(u))*img.width)+img.width*Math.floor((v-Math.floor(v))*img.height))
      if(m.alphaMode==='MASK'&&img.data[tc+3]<100)continue
     }
     depth[r]=dist
     for(let ch=0;ch<3;ch++){
      const value=(A*colors[a+ch]+B*colors[d+ch]+C*colors[e+ch])*(img&&uv?img.data[tc+ch]/255:1)
      data[4*r+ch]=pass?data[4*r+ch]*(1-col[3])+value*col[3]:value
     }
    }
   }
  }
 }
 ctx.putImageData(pic,0,0)
 const preview=createCanvas(1600,1000),context=preview.getContext('2d')
 context.imageSmoothingQuality='high'
 context.drawImage(canvas,0,0,1600,1000)
 fs.writeFileSync('Review/'+name+'.jpg',preview.toBuffer('image/jpeg',95))
}
draw('closed',[8.95,1.365,8.4],[0,.716,0],18.6,false)
draw('open',[5.6,3.56,6],[0,1,0],33,true)
draw('rear',[-4,3.1,-6],[0,.92,0],35,true)
draw('drive',[.39,1.24,-.196],[.195,.92,.65],80,false)

draw('side',[13,1.22,0],[0,.77,0],17,false)
draw('cabin',[1.249,1.177,-.104],[.022,.898,-.021],65,true)
draw('engine',[.52,2.3,3.62],[0,.89,1.63],36,true)
draw('boot',[-.48,1.73,-4.8],[0,.87,-2.37],43,true)

draw('head',[0,1.11,10],[0,.77,0],16,false)
draw('tail',[0,1.11,-10],[0,.77,0],16,false)
draw('wheel',[2.12,.61,1.998],[.93,.345,1.61],45,false)
draw('seats',[1.395,1.18,-1.184],[-.2,.86,-1.068],67,true)
draw('doors',[4.95,1.92,-2.46],[0,.8,0],39,true)

