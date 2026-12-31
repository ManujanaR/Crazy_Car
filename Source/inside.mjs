// Where one can walk inside a building. Every cell of the floor knows at which heights something is.
export const cell=.2
const step=.1,key=(x,z)=>Math.floor(x/cell)*4096+Math.floor(z/cell)
export function floorplan(meshes){
 const plan=new Map(),mark=(x,y,z)=>{const k=key(x,z);if(!plan.has(k))plan.set(k,new Set());plan.get(k).add(Math.round(y/step))}
 for(const {pos,index} of meshes)for(let i=0;i<index.length;i+=3){
  const a=3*index[i],b=3*index[i+1],c=3*index[i+2],side=(p,q)=>Math.hypot(pos[p]-pos[q],pos[p+1]-pos[q+1],pos[p+2]-pos[q+2])
  const n=Math.min(500,Math.ceil(Math.max(side(a,b),side(b,c),side(c,a))/.12))||1
  for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){const p=u/n,q=v/n,r=1-p-q;mark(pos[a]*p+pos[b]*q+pos[c]*r,pos[a+1]*p+pos[b+1]*q+pos[c+1]*r,pos[a+2]*p+pos[b+2]*q+pos[c+2]*r)}
 }
 return plan
}
// Height of the floor for someone who stands at `feet`, or undefined: nothing to stand on, or something in the way between knee and head.
export function stand(plan,x,z,feet,r=.22){
 let floor
 for(const [u,v] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]])for(const n of plan.get(key(x+u,z+v))||[]){
  const y=n*step
  if(y>feet+.5&&y<feet+1.6)return
  if(!u&&!v&&y<=feet+.5&&y>=feet-.6&&!(floor>=y))floor=y
 }
 return floor
}
// One step of a walk, along the wall if the straight way is closed.
export function walk(plan,at,dx,dz){
 for(const [u,v] of [[dx,0],[0,dz]]){const y=stand(plan,at.x+u,at.z+v,at.y,at.r);if((u||v)&&y!==undefined){at.x+=u;at.z+=v;at.y=y}}
}
