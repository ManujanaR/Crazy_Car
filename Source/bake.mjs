// Occupancy field in vehicle space. Bake short-range contact shading once at assembly.
export function bakeCar(groups,pivots){
 for(const id of ['WheelRL','WheelRR','WheelFL','WheelFR']){
  const tire=groups[id].Tire.pos
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<tire.length;i+=3){lo=Math.min(lo,tire[i]);hi=Math.max(hi,tire[i])}
  const rear=id[5]==='R',side=id[6]==='L'?1:-1
  const width=rear?.295:.285,scale=width/(hi-lo),center=(hi+lo)/2
  // Preserve the outer shoulder, move the inner wall out of the suspension.
  if(rear)pivots[id][0]+=side*(hi-lo-width)/2
  for(const {pos,norm} of Object.values(groups[id])){
   for(let i=0;i<pos.length;i+=3){
    pos[i]=(pos[i]-center)*scale
    const x=norm[i]/scale,y=norm[i+1],z=norm[i+2],len=Math.hypot(x,y,z)||1
    norm[i]=x/len;norm[i+1]=y/len;norm[i+2]=z/len
   }
  }
 }
 const cell=.016,stride=160,area=stride*114
 const field=new Uint8Array(area*356)
 const address=(x,y,z)=>Math.floor((x+1.28)/cell)+stride*Math.floor((y+.11)/cell)+area*Math.floor((z+3.2)/cell)
 const solids=[]
 for(const [id,bins] of Object.entries(groups)){
  if(id.startsWith('Window'))continue
  const [x,y,z]=pivots[id]
  for(const [key,g] of Object.entries(bins)){
   if([26,27].includes(+key)||!Number.isFinite(+key)&&!['Rim','Tire'].includes(key))continue
   const {pos:p,idx}=g
   solids.push({g,x,y,z})
   for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const r=p[c]-p[a],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2]
    const n=Math.max(1,Math.ceil(Math.max(Math.hypot(u,v,w),Math.hypot(r,s,t))/cell))
    for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
     field[address(x+p[a]+(u*j+r*k)/n,y+p[a+1]+(v*j+s*k)/n,z+p[a+2]+(w*j+t*k)/n)]=1
    }
   }
  }
 }
 const rays=Array.from({length:32},(_,i)=>{
  const a=i*2.399963,b=(i+.5)/16-1,r=Math.sqrt(1-b*b)
  return [Math.cos(a)*r,b,Math.sin(a)*r]
 })
 for(const {g,x,y,z} of solids){
  const {pos:p,norm:n}=g
  if(g.color?.length)continue
  g.color=[]
  for(let i=0;i<p.length;i+=3){
   let sum=0,weight=0
   for(const [a,b,c] of rays){
    const dot=n[i]*a+n[i+1]*b+n[i+2]*c
    if(dot<.34)continue
    weight+=dot
    for(let m=2;m<=8;m++){
     const d=cell*m
     if(field[address(x+p[i]+a*d,y+p[i+1]+b*d,z+p[i+2]+c*d)]){
      sum+=dot*(10-m)/8;break
     }
    }
   }
   const shade=1-.63*sum/(weight||1)
   g.color.push(shade,shade,shade)
  }
 }
}
