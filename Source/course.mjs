import data from './colombo.json' with {type:'json'}
import {CatmullRomCurve3,Vector3} from 'three'
const track=[[0,0],[0,220],[0,480],[14,588],[89,641],[199,619],[250,530],[218,445],[132,380],[129,312],[216,281],[303,321],[405,303],[456,205],[403,131],[260,107],[181,15],[177,-101],[108,-161],[24,-132],[0,-78]]
export const city=globalThis.location?.hash.includes('colombo')||globalThis.process?.argv.includes('--colombo')||false
// Adapted from © OpenStreetMap contributors (ODbL 1.0). Metres west and north of 6.92 N, 79.845 E.
// The station and Kollupitiya turnarounds and the junction transitions are simulator connectors.
const streets=[
 [-560,1556],[-480,1560],[-380,1566],[-330,1561],[-263,1547],[-212,1523],[-182,1495],[-130,1426],
 [-110,1403],[-93,1401],[-44,1431],[16,1468],[28,1486],[30,1546],[34,1575],[49,1590],
 [165,1613],[214,1623],[231,1617],[241,1597],[274,1436],[299,1308],[296,1281],[289,1268],[296,1248],[300,1227],
 [273,1134],[238,1025],[223,986],[198,938],[141,877],[113,849],[94,820],[72,776],[36,672],[-12,525],
 [-35,464],[-62,404],[-113,267],[-154,151],[-174,119],[-192,44],[-246,-124],[-286,-242],[-335,-379],
 [-380,-520],[-427,-664],[-479,-826],[-503,-898],[-523,-942],[-531,-967],[-524,-979],[-510,-978],[-503,-966],
 [-502,-925],[-477,-850],[-449,-764],[-404,-623],[-355,-469],[-326,-380],[-278,-244],[-227,-99],[-163,103],
 [-151,135],[-69,362],[-27,461],[-4,522],[45,669],[91,798],[110,831],[130,855],[186,912],[219,957],
 [246,1023],[281,1132],[317,1234],[327,1263],[313,1285],[283,1280],[234,1262],[64,1265],[-4,1271],
 [-35,1286],[-78,1348],[-110,1381],[-151,1410],[-204,1474],[-235,1538],[-269,1560],[-360,1575],
 [-485,1569],[-559,1567],[-615,1576],[-643,1580],[-657,1573],[-656,1559],[-640,1553],[-602,1557]
]
const route=new CatmullRomCurve3((city?streets:track).map(([x,z])=>new Vector3(x,0,z)),true)
route.arcLengthDivisions=city?20000:2000
export const length=route.getLength(), course=route.getSpacedPoints(Math.ceil(length/(city?1.7:3))).slice(0,-1)
export const next=i=>course[(i+1)%course.length]
for(const [i,p] of course.entries()){
 const t=next(i).clone().sub(course.at(i-1)).normalize()
 p.nx=t.z;p.nz=-t.x
}
export const obstacles=[[-23,-20,-6,-16],[-22,-16,-21,54],[-21,54,-12,55],[-11,27,-10,28],[-11,32,-10,33]]

export function closest(x,z){
 let best=Infinity,index=0
 for(let i=0;i<course.length;i++){
  const p=course[i],d=(x-p.x)**2+(z-p.z)**2
  if(d<best){best=d;index=i}
 }
 return index
}
export const spacing=length/course.length
export const signals=city?[[-265,1547],[-130,1426],[30,1546],[274,1436],[238,1025],[94,820],[-62,404],[-154,151],[-246,-124],[-427,-664],[-479,-826],[-449,-764],[-227,-99],[-69,362],[91,798],[246,1023],[64,1265],[-78,1348],[-360,1575]].map(([x,z],j)=>{
 const i=closest(x,z),p=course[i]
 return {i,p,m:i*spacing,offset:j*7%34}
}):[]
export const phase=(light,time)=>(time+light.offset)%34
export const lightColor=(light,time)=>phase(light,time)<19?'Green':phase(light,time)<22?'Amber':'Red'
export function stopDistance(m,v,time){
 let distance=Infinity
 for(const light of signals){
  const d=(light.m-m+length)%length
  if(d>110||d>=distance)continue
  const t=phase(light,time)
  if(t>=22||t>=19&&d>v*Math.min(.85,22-t))distance=d
 }
 return distance
}
export function district(s){
 if(s.offRoute)return 'Side street'
 if(s.z>1510&&s.x< -235)return 'Fort Station'
 if(s.z>1370)return s.x<65?'York Street':'Chatham Street'
 if(s.z>1100)return s.x>160?'Old Parliament':'Lotus Road'
 if(s.z>680)return 'One Galle Face'
 if(s.z>100)return 'Galle Face Green'
 return 'Kollupitiya'
}

// A local road search lets manual drivers turn off the guided route and rejoin it.
const grid=new Map()
const key=(x,z)=>Math.floor(x/36)*10000+Math.floor(z/36)
export const streetsMap=city?data.streets:[]
for(const [width,path] of streetsMap)for(let j=1;j<path.length;j++){
 const [x,z]=path[j-1],[u,v]=path[j],dx=u-x,dz=v-z,len=dx*dx+dz*dz
 if(!len||len>350**2||Math.abs(x)>850||z>1900||z< -1150)continue
 const road={x,z,dx,dz,len,r:width/2}
 for(let a=Math.min(x,u)-12;a<=Math.max(x,u)+48;a+=36)for(let b=Math.min(z,v)-12;b<=Math.max(z,v)+48;b+=36){
  const k=key(a,b)
  if(!grid.has(k))grid.set(k,[])
  grid.get(k).push(road)
 }
}
export function roadside(x,z,branch=false){
 let d=Infinity,nx=0,nz=0
 for(const road of grid.get(key(x,z))||[]){
  const a=x-road.x,b=z-road.z,t=Math.min(1,Math.max(0,(a*road.dx+b*road.dz)/road.len))
  const u=a-road.dx*t,v=b-road.dz*t,r=Math.hypot(u,v)
  if(r-road.r<d){d=r-road.r;nx=u/(r||1);nz=v/(r||1)}
 }
 return branch?d<0:{d,nx,nz}
}
