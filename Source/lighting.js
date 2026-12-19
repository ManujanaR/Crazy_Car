import * as T from 'three'

// Linear, high-dynamic-range light maps. Shared by the visible sky and the paint.
export function environment(kind){
 const w=1024,h=w/2,data=new Uint16Array(w*h*4)
 const night=kind==='night',rain=kind==='rain',studio=kind==='studio'
 const half=T.DataUtils.toHalfFloat
 const noise=new Float32Array(256*256)
 let seed=47
 for(let i=0;i<noise.length;i++)noise[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const value=(x,y)=>noise[(x&255)+256*(y&255)]
 function cloud(x,y){
  const i=Math.floor(x),j=Math.floor(y)
  let u=x-i,v=y-j
  u*=u*(3-2*u);v*=v*(3-2*v)
  return (value(i,j)*(1-u)+value(i+1,j)*u)*(1-v)+(value(i,j+1)*(1-u)+value(i+1,j+1)*u)*v
 }
 for(let j=0;j<h;j++){
  const a=((j+.5)/h-.5)*Math.PI,y=Math.sin(a),r=Math.cos(a)
  const t=Math.pow(Math.max(y,0),.42)
  for(let i=0;i<w;i++){
   const angle=((i+.5)/w-.5)*2*Math.PI,x=r*Math.cos(angle),z=r*Math.sin(angle)
   let red,green,blue
   if(studio){
    const ceiling=y>.15&&Math.abs(x/y)<1.25&&Math.abs(z/y)<1.75
    const strip=ceiling&&Math.abs(Math.abs(x/y)-.74)<.09
    const panel=Math.abs(y-.21)<.18&&Math.abs(Math.sin(3*angle+.4))<.62
    const l=strip?6:panel?2.7:y<0?.18:.075+.26*y
    red=l*.94;green=l;blue=l*1.08
   }else if(y<0){
    const l=(night?.007:rain?.08:.17)*(1+y*.6)
    red=l;green=l*1.04;blue=l*1.08
   }else if(night){
    const l=.0015+.008*(1-t)
    red=l*.48;green=l;blue=l*2.1
   }else{
    const u=x*3/(y+.12),v=z*3/(y+.12)
    const layer=cloud(u,v)*.55+cloud(2*u,2*v)*.25+cloud(5*u,5*v)*.14+cloud(11*u,11*v)*.06
    const c=T.MathUtils.smoothstep(layer,.46,.76)*t
    const sun=rain?0:Math.pow(Math.max(0,(9*x+14*y+12*z)/Math.sqrt(421)),650)*6
    if(kind==='dusk'){
     const sun=Math.pow(Math.max(0,(19*x+6*y+2*z)/Math.sqrt(401)),400)
     red=1.62-1.49*t+c+sun*14;green=.89-.65*t+c*.67+sun*7;blue=.56-.14*t+c*.51+sun*2
    }else if(rain){red=.38-.24*t+c*.15;green=red*1.13;blue=red*1.29}
    else{
     red=1.28-1.18*t+c*.94+sun
     green=1.39-1.06*t+c*.78+sun*.9
     blue=1.56-.79*t+c*.52+sun*.73
    }
   }
   const p=4*(i+j*w)
   data[p]=half(red);data[p+1]=half(green);data[p+2]=half(blue);data[p+3]=half(1)
  }
 }
 const texture=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 texture.mapping=T.EquirectangularReflectionMapping
 texture.minFilter=texture.magFilter=T.LinearFilter
 texture.colorSpace=T.LinearSRGBColorSpace
 texture.needsUpdate=true
 return texture
}

export function studio(){
 const room=new T.Group()
 const profile=[new T.Vector2(0,0),new T.Vector2(7,0)]
 for(let i=1;i<=24;i++){
  const a=i*Math.PI/48
  profile.push(new T.Vector2(7+3*Math.sin(a),3-3*Math.cos(a)))
 }
 profile.push(new T.Vector2(10,9))
 const cove=new T.Mesh(new T.LatheGeometry(profile,128),new T.MeshStandardMaterial({
  color:0x777d85,roughness:.46,metalness:.16,side:T.DoubleSide
 }))
 cove.receiveShadow=true
 room.add(cove)
 const light=new T.MeshBasicMaterial({color:new T.Color(2.8,3,3.3)})
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  const panel=new T.Mesh(new T.PlaneGeometry(.18,4.2),light)
  panel.position.set(9.9*Math.sin(a),4.6,9.9*Math.cos(a));panel.lookAt(0,4.6,0)
  room.add(panel)
 }
 for(const x of [-1,1]){
  const bar=new T.Mesh(new T.BoxGeometry(.46,.06,8),light)
  bar.position.set(2*x,5.5,0)
  room.add(bar)
 }
 const rim=new T.DirectionalLight(0xbcd9ff,2.1)
 rim.position.set(-5,3,-4)
 room.add(rim,rim.target)
 return room
}
