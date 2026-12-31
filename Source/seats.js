import * as T from 'three'
const {smoothstep:ease}=T.MathUtils,V=(...v)=>new T.Vector3(...v)
const hinge={y:.55,z:-.3},rad=Math.PI/180
const recline=v=>-v*(v>0?25:8)*rad
const shift=p=>[p.Height*(p.Height>0?.04:.025),p.Reach*.11]
// Where the eyes of somebody in this seat end up.
export function seated([x,y,z],p){
 const a=recline(p.Back),[up,forward]=shift(p),dy=y-hinge.y,dz=z-hinge.z
 return V(x,hinge.y+dy*Math.cos(a)-dz*Math.sin(a)+up,hinge.z+dy*Math.sin(a)+dz*Math.cos(a)+forward)
}
// Each seat is one sculpted mesh, so its zones are moved by smooth weights instead of separate parts.
export function seats(car,s){
 const chairs=['Driver','Passenger'].map(id=>{
  const group=car.getObjectByName(id),home=group.position.clone()
  const parts=group.children.filter(o=>o.isMesh).map(o=>{
   o.geometry=o.geometry.clone();o.frustumCulled=false
   const {position,normal}=o.geometry.attributes
   return {position,normal,from:position.array.slice(),facing:normal.array.slice()}
  })
  return {id,group,home,parts,key:''}
 })
 function shape({id,home,parts},p){
  const middle=id==='Driver'?.395:-.395,back=recline(p.Back),tilt=-p.Tilt*4*rad
  for(const {position,normal,from,facing} of parts)for(let i=0;i<from.length;i+=3){
   let x=from[i]+home.x,y=from[i+1]+home.y,z=from[i+2]+home.z
   const b=ease(y,.55,.67)*(1-ease(z,-.17,-.05)),c=(1-b)*ease(y,.53,.58),side=x-middle,outer=Math.abs(side)
   z+=.05*p.Thigh*c*ease(z,.14,.3)
   const hug=b*ease(outer,.13,.21)*ease(y,.64,.76)*(1-ease(y,1,1.1))
   x-=Math.sign(side)*.024*p.Width*hug;z+=.018*p.Width*hug
   if(facing[i+2]>.2)z+=.022*p.Lumbar*b*Math.exp(-(((y-.76)/.09)**2))*(1-ease(outer,.08,.17))
   const turn=(a,oy,oz)=>{const dy=y-oy,dz=z-oz;y=oy+dy*Math.cos(a)-dz*Math.sin(a);z=oz+dy*Math.sin(a)+dz*Math.cos(a)}
   turn(tilt*c,.5,-.2);turn(back*b,hinge.y,hinge.z)
   position.setXYZ(i/3,x-home.x,y-home.y,z-home.z)
   const a=tilt*c+back*b,ny=facing[i+1],nz=facing[i+2]
   normal.setXYZ(i/3,facing[i],ny*Math.cos(a)-nz*Math.sin(a),ny*Math.sin(a)+nz*Math.cos(a))
  }
  for(const {position,normal} of parts)position.needsUpdate=normal.needsUpdate=true
 }
 return ()=>{
  for(const chair of chairs){
   const p=s.pose[chair.id],[up,forward]=shift(p)
   chair.group.position.set(chair.home.x,chair.home.y+up,chair.home.z+forward)
   const key=[p.Back,p.Tilt,p.Thigh,p.Width,p.Lumbar].join()
   if(key!==chair.key){chair.key=key;if(key!=='0,0,0,0,0'||chair.moved)shape(chair,p);chair.moved=true}
  }
 }
}
