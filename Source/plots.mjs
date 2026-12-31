// Rectangles on the ground: {x,z,w,l,yaw} with half sizes. Keeps buildings, trees and people out of each other.
export function within(q,x,z,pad=0){
 const dx=x-q.x,dz=z-q.z,c=Math.cos(q.yaw),n=Math.sin(q.yaw)
 return Math.abs(dx*c-dz*n)<q.w+pad&&Math.abs(dx*n+dz*c)<q.l+pad
}
export const corners=(q,pad=0)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>{const a=u*(q.w+pad),b=v*(q.l+pad),c=Math.cos(q.yaw),n=Math.sin(q.yaw);return [q.x+a*c+b*n,q.z-a*n+b*c]})
// Two rectangles are apart if one of their four sides has the other wholly beyond it.
export function overlap(a,b){
 for(const [p,q] of [[a,b],[b,a]]){
  const c=Math.cos(p.yaw),n=Math.sin(p.yaw),own=corners(q).map(([x,z])=>[(x-p.x)*c-(z-p.z)*n,(x-p.x)*n+(z-p.z)*c])
  for(const [i,half] of [[0,p.w],[1,p.l]])if(own.every(v=>v[i]>=half)||own.every(v=>v[i]<=-half))return false
 }
 return true
}
