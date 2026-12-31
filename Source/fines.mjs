// The rules for the driver: what is noticed, what it costs, and where the speed cameras stand. Fines are values of the game.
import {at,crossings,layby,spacing} from './course.mjs'
import {limit,solid} from './rules.mjs'
import {colour,lights,LINE} from './junction.mjs'
export const book=()=>({on:true,total:0,list:[],news:[],flash:-9,fast:0,left:0,solid:0,belt:0,dark:0,seen:null,last:0})
const steps=[[10,30],[15,50],[20,70],[25,115],[30,180],[40,260],[50,400],[60,560],[70,700]]
export const price=over=>steps.find(q=>over<=q[0])?.[1]??800
// About every 1.2 km, beside a straight piece of road
export const camera=i=>i>300&&i%560===137&&at(i+60)&&at(i).k<.004&&!at(i).bridge&&!layby(i)&&!crossings.some(c=>Math.abs(c.i-i)<60)
function fine(s,text,euros){
 const L=s.law;L.total+=euros;L.list.unshift({text,euros});L.list.length=Math.min(6,L.list.length);L.news.push(text+' · '+euros+' €')
}
const speeding=(s,kmh)=>fine(s,`Too fast · ${kmh} in ${s.limit}`,price(kmh-s.limit))
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function law(s,d){
 const L=s.law,v=Math.hypot(s.v,s.lateral),kmh=Math.round(v*3.6),p=at(s.index)
 const passed=L.last;L.last=s.index
 if(!L.on||!s.seated||s.task||s.parked){L.fast=L.left=L.solid=L.belt=L.dark=0;L.seen=null;return}
 // Something that lasts longer than `secs` costs once, until it has stopped.
 const lasts=(key,is,secs,done)=>{if(!is)L[key]=0;else if(L[key]<secs&&(L[key]+=d)>=secs)done()}
 lasts('belt',!s.belt&&v>3,6,()=>fine(s,'No seat belt',30))
 lasts('dark',s.night&&s.lights===0&&v>3,6,()=>fine(s,'No lights at night',20))
 if(s.offRoute){L.fast=L.left=L.solid=0;L.seen=null;return}
 // A little tolerance, and time to brake where the limit drops
 lasts('fast',kmh>s.limit+5,4,()=>speeding(s,kmh))
 if(passed!==s.index&&Math.abs(passed-s.index)<4)for(let i=Math.min(passed,s.index)+1;i<=Math.max(passed,s.index);i++)if(camera(i)&&kmh>s.limit+3){
  const a=at(i);L.flash=s.time;L.eye={x:a.x-9.3*a.nx,y:a.y+2.2,z:a.z-9.3*a.nz}
  // The one who has just paid for this speed does not pay twice.
  if(L.fast<4){speeding(s,kmh);L.fast=4}
 }
 const head=p.nx*Math.cos(s.yaw)-p.nz*Math.sin(s.yaw)<0?-1:1,wrong=s.cross*head>1.2&&s.v>3&&!crossings.some(c=>Math.abs(c.i-s.index)*spacing<45)
 const beside=wrong&&s.traffic.some(c=>!c.road&&(c.dir||1)===head&&(c.m-s.roadM)*head>-12&&(c.m-s.roadM)*head<60&&Math.abs(c.lane+2.65*head)<1)
 const blocked=beside&&s.traffic.some(c=>c.v<1&&Math.abs(c.m-s.roadM)<60)
 lasts('solid',beside&&!blocked&&solid(s.index),1.5,()=>fine(s,'Passing on a solid line',70))
 lasts('left',wrong&&!beside,5,()=>fine(s,'Wrong side of the road',80))
 // Crossings: from which road the driver comes, whether the car stood at the line, and where it goes
 const c=crossings.find(c=>Math.hypot(c.x-s.x,c.z-s.z)<LINE+32)
 if(!c){L.seen=null;return}
 const x=s.x-c.x,z=s.z-c.z,far=Math.hypot(x,z),place=Math.atan2(x,z),q=L.seen??={c,far,slow:99,left:false,right:false}
 if(q.c!==c){L.seen=null;return}
 if(q.from===undefined){
  q.slow=Math.min(q.slow,far<LINE+16?v:99);if(s.signal===1)q.left=true;if(s.signal===2)q.right=true
  if(far-2.5<LINE-1&&q.far-2.5>=LINE-1&&v>.3){
   q.from=place;const side=Math.abs(Math.sin(place))>.5
   if(lights(c)){if(colour(c,s.time,side)==='red')fine(s,'Red light',200)}
   else if(side&&q.slow>.7)fine(s,'Stop sign missed',70)
  }
 }else{
  if(s.signal===1)q.left=true;if(s.signal===2)q.right=true
  if(far>LINE+4){
   const turn=angle(place-q.from-Math.PI);L.seen={c,far,slow:99,left:false,right:false,from:place}
   if(Math.abs(turn)>.6&&Math.abs(turn)<2.6&&!(turn>0?q.left:q.right))fine(s,'Turning without a signal',10)
   return
  }
 }
 q.far=far
}
