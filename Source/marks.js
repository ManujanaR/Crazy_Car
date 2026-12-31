import * as T from 'three'
import {surfaces} from './physics.mjs'
import {origin} from './course.mjs'
import {wheelAt} from './damage.mjs'
// What the wheels leave on the ground: black rubber when they slide, dug-up soil beside the road, white scratches of a bare rim and trails of spilled oil.
const count=700,{abs,min,max,hypot,sin,cos}=Math
export function marks(scene){
 const pos=new Float32Array(count*12),color=new Float32Array(count*16),index=[],geo=new T.BufferGeometry(),base={x:origin.x,z:origin.z}
 for(let i=0;i<count;i++)index.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2)
 geo.setIndex(index);geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(color,4).setUsage(T.DynamicDrawUsage))
 geo.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:count*12},(_,i)=>+(i%3===1)),3))
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:T.DoubleSide}))
 mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh)
 const last=[null,null,null,null],oily=[0,0,0,0];let next=0
 return s=>{
  mesh.position.set(base.x-origin.x,0,base.z-origin.z)
  const D=s.damage,co=cos(s.yaw),si=sin(s.yaw),{rough}=surfaces[s.surface],v=hypot(s.v,s.lateral);let fresh=false
  for(const [i,[a,b]] of wheelAt.entries()){
   const w=D.wheels[i],x=s.x+a*si+b*co,z=s.z+a*co-b*si,y=s.y+a*s.slope+b*s.bank+.012,steer=i<2?s.angle||0:0
   const slide=abs((s.lateral+s.yawRate*a)*cos(steer)-(s.v-s.yawRate*b)*sin(steer)),dry=(1-.75*s.wet)*(1-s.snow)
   for(const p of D.spills)if(p.kind==='oil'&&p.r>.12&&hypot(p.x-x,p.z-z)<p.r+.14)oily[i]=1
   // [strength, width, colour]
   let mark=null
   if(!D.flip&&v>.5){
    if(w.off||w.rag>.75&&!rough)mark=[.55,w.off?.05:.035,[.5,.5,.49]]
    else if(oily[i]>.03)mark=[.75*oily[i],.2,[.012,.009,.006]]
    else if(rough)mark=slide>2.5?[min(.7,(slide-2.5)*.14)*(1-s.snow),.3,[.045,.03,.017]]:null
    else{const k=max(slide-1.8,s.brake>.92&&v>8?1.2:0,(s.slip||0)>2.5&&i>1&&v<25?1.6:0);if(k>0)mark=[min(.72,k*.17)*dry,.25,[.012,.012,.013]]}
   }
   const o=last[i]
   if(!mark||mark[0]<.03){last[i]=null;continue}
   if(o){
    const dx=x-o.x,dz=z-o.z,far=hypot(dx,dz)
    if(far<.22)continue
    if(far<3){
     const nx=dz/far*mark[1]/2,nz=-dx/far*mark[1]/2,p=o.side||[nx,nz],n=next*12,c=next*16
     pos.set([o.x-base.x+p[0],o.y,o.z-base.z+p[1],o.x-base.x-p[0],o.y,o.z-base.z-p[1],x-base.x+nx,y,z-base.z+nz,x-base.x-nx,y,z-base.z-nz],n)
     for(let k=0;k<4;k++)color.set([...mark[2],k<2?o.strength:mark[0]],c+k*4)
     next=(next+1)%count;fresh=true;o.side=[nx,nz]
    }
    oily[i]*=Math.exp(-far/9)
   }
   last[i]={x,y,z,strength:o?mark[0]:0,side:o?.side}
  }
  if(fresh)geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
 }
}
