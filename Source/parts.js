import * as T from 'three'
const V=(...v)=>new T.Vector3(...v)
// Connected pieces of a mesh that lie completely inside a box, in car space.
export function pieces(car,o,limit){
 const p=o.geometry.attributes.position,I=o.geometry.index.array,up=new Map(),found=[],q=[V(),V(),V()]
 const root=a=>{while(up.get(a)!==a){up.set(a,up.get(up.get(a)));a=up.get(a)}return a}
 const near=limit.clone().expandByScalar(.05)
 for(let i=0;i<I.length;i+=3){
  q.forEach((v,j)=>car.worldToLocal(o.localToWorld(v.fromBufferAttribute(p,I[i+j]))))
  if(!near.containsPoint(q[0]))continue
  const keys=q.map(v=>v.toArray().map(n=>Math.round(n*5000)).join())
  for(const k of keys)if(!up.has(k))up.set(k,k)
  up.set(root(keys[1]),root(keys[0]));up.set(root(keys[2]),root(keys[0]))
  found.push([i,keys[0],new T.Box3().setFromPoints(q)])
 }
 const groups=new Map()
 for(const [i,k,box] of found){
  const r=root(k),g=groups.get(r)||{tris:[],box:new T.Box3()}
  g.tris.push(i);g.box.union(box);groups.set(r,g)
 }
 return [...groups.values()].filter(g=>limit.containsBox(g.box))
}
// Moves those pieces out of the body into their own mesh with car space coordinates.
export function take(car,o,list){
 const source=o.geometry,I=source.index.array,wanted=new Set(list.flatMap(g=>g.tris)),keep=[],index=[],map=new Map()
 for(let i=0;i<I.length;i+=3){
  if(!wanted.has(i)){keep.push(I[i],I[i+1],I[i+2]);continue}
  for(let j=0;j<3;j++){if(!map.has(I[i+j]))map.set(I[i+j],map.size);index.push(map.get(I[i+j]))}
 }
 const g=new T.BufferGeometry()
 for(const [name,a] of Object.entries(source.attributes)){
  const values=new Float32Array(map.size*a.itemSize)
  for(const [from,to] of map)for(let c=0;c<a.itemSize;c++)values[to*a.itemSize+c]=a.getComponent(from,c)
  g.setAttribute(name,new T.BufferAttribute(values,a.itemSize))
 }
 g.setIndex(index);g.applyMatrix4(car.matrixWorld.clone().invert().multiply(o.matrixWorld))
 source.setIndex(keep)
 const mesh=new T.Mesh(g,o.material);mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
