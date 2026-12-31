import {at} from './course.mjs'

// Time of day and weather. Everything here is plain numbers, the drawing and the physics only read them.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const lat=30*Math.PI/180,tilt=day=>-.4091*Math.cos((day+10)*2*Math.PI/365),dayOf=now=>(now-new Date(now.getFullYear(),0,1))/864e5
export const kinds={
 Clear:{clouds:.15,rain:0,snow:0,wind:.12},Cloudy:{clouds:.72,rain:0,snow:0,wind:.3},Windy:{clouds:.42,rain:0,snow:0,wind:.9},
 Rain:{clouds:.95,rain:.6,snow:0,wind:.35},Storm:{clouds:1,rain:1,snow:0,wind:1},Snow:{clouds:.9,rain:0,snow:.85,wind:.3}
}
export const weatherNow=()=>({hour:12,day:dayOf(new Date()),realTime:true,sunAt:{x:.36,y:.75,z:.55},daylight:1,
 weather:'Clear',autoWeather:true,nextWeather:0,hurry:false,sky:{...kinds.Clear},
 rainfall:0,snowfall:0,sand:0,wet:0,pool:0,snow:0,lastRain:-99,gust:0,flash:0,nextFlash:0,thunder:0})
// Direction to the sun: +x is east, +z south. The game does not know where it is played.
// shortcut: 30° north and noon at 12:12 for everybody, ask for a place if sunrise must match the real one.
export function sunAt(hour,day){
 const t=tilt(day),h=(hour-12.2)*Math.PI/12
 return {x:-Math.cos(t)*Math.sin(h),y:Math.sin(lat)*Math.sin(t)+Math.cos(lat)*Math.cos(t)*Math.cos(h),z:Math.sin(lat)*Math.cos(t)*Math.cos(h)-Math.cos(lat)*Math.sin(t)}
}
// The buttons follow the season: morning is after sunrise, evening just before sunset.
export function hours(day){
 const half=Math.acos(-Math.tan(lat)*Math.tan(tilt(day)))*12/Math.PI
 return {Morning:12.2-half+1.4,Afternoon:14,Evening:12.2+half-.4,Night:22.5}
}
export function climate(s,d,now=new Date(),random=Math.random){
 const real=now.getHours()+now.getMinutes()/60+now.getSeconds()/3600
 s.hour=s.realTime?real:(s.hour+d/3600)%24
 // The low sun moves in small steps, so shadows do not crawl.
 s.day=dayOf(now);s.sunAt=sunAt(Math.round(s.hour*60)/60,s.day)
 s.daylight=smooth(-.14,.12,s.sunAt.y);s.night=s.sunAt.y<-.05;s.dusk=!s.night&&s.sunAt.y<.16
 if(s.autoWeather&&s.time>=s.nextWeather){
  // The first weather stays a little shorter, so a drive soon shows a change.
  const others=Object.keys(kinds).filter(k=>k!==s.weather)
  if(s.nextWeather)s.weather=others[Math.floor(random()*others.length)]
  s.nextWeather=s.time+(s.nextWeather?150+random()*240:90)
 }
 // By itself a change takes about a minute, after a button a few seconds.
 const want=kinds[s.weather],rate=d*(s.hurry?.14:.02),near=(a,b,r)=>a+clamp(b-a,-r,r)
 s.sky.clouds=near(s.sky.clouds,want.clouds,rate);s.sky.wind=near(s.sky.wind,want.wind,rate*1.3)
 // Rain and snow need clouds first.
 const ready=smooth(.5,.85,s.sky.clouds)
 s.sky.rain=near(s.sky.rain,want.rain*ready,rate);s.sky.snow=near(s.sky.snow,want.snow*ready,rate)
 if(Object.keys(want).every(k=>Math.abs(s.sky[k]-want[k])<.02))s.hurry=false
 // Snow turns to rain by the sea, and in the desert only the wind arrives, with sand.
 const {desert,coast}=at(s.index),cold=1-clamp(desert+coast)
 s.rainfall=s.sky.rain*(1-desert)+s.sky.snow*coast*.7;s.snowfall=s.sky.snow*cold
 s.sand=desert*clamp(Math.max(s.sky.rain,s.sky.snow,(s.sky.wind-.45)*1.8))
 s.wet=clamp(s.wet+d*(s.rainfall>.03?s.rainfall/14*(s.hurry?3:1):-(.6+s.daylight*.5+s.sky.wind)/110))
 s.snow=clamp(s.snow+d*(s.snowfall>.03?s.snowfall/28*(s.hurry?3:1):-(s.rainfall>.1||cold<.5?1/14:1/60)))
 // Puddles need a longer shower and stay for minutes.
 s.pool=clamp(s.pool+d*(s.rainfall>.03?s.rainfall/45*(s.hurry?3:1):-(.4+s.daylight+s.sky.wind*.5)/260))
 s.rain=s.rainfall>.08;if(Math.max(s.rainfall,s.snowfall*.6)>.05)s.lastRain=s.time
 s.gust=s.sky.wind*(Math.sin(s.time*.71)*.5+Math.sin(s.time*1.93+1)*.3+Math.sin(s.time*4.1)*.2)
 // Lightning, and its thunder a moment later
 const storm=smooth(.7,.95,s.sky.rain)*(1-desert)
 s.flash=Math.max(0,s.flash-d*3.2);s.clap=false
 if(storm>.3&&s.time>=s.nextFlash){
  if(s.nextFlash){s.flash=.6+random()*.4;s.thunder=s.time+.5+random()*2.8}
  s.nextFlash=s.time+5+random()*14
 }
 if(s.thunder&&s.time>=s.thunder){s.thunder=0;s.clap=true}
}
// Water, snow and dust lying on a car that drives at `v`, each 0 to 1. Wind blows snow off, rain and the car wash rinse the dust away.
// Estimates by feel: a shower wets a car in seconds, snow needs about a minute to cover it.
export function coat(o,s,v,d,loose=0){
 const f=o.film??={wet:clamp(s.rainfall*3+s.wet*.6),snow:s.snow*clamp(1-v/28),dust:s.sand*.5+.45*at(s.index).desert},u=Math.abs(v),fast=Math.max(0,u-7)
 f.wet=clamp(f.wet+d*(s.rainfall>.03?s.rainfall/5:-(.008+s.daylight*.008+u*.0012)))
 f.snow=clamp(f.snow+d*((s.snowfall>.03?s.snowfall/55*clamp(1-u/16):-1/140)-fast*.006*Math.min(1,f.snow*3)-(s.rainfall>.1?.1:0)))
 f.dust=clamp(f.dust+d*(s.sand*.02+loose*u*.0009*(1-f.wet)-s.rainfall*.07))
 return f
}
// How far the windows of the running car are heated, 0 to 1. Until then the wipers have to clear the snow.
export const thaw=(warm,s,d)=>clamp(warm+(s.ready?d/(s.defrost?25:70):-d/120))
export const clock=s=>{const m=Math.floor(s.hour*60+.001);return String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
export function weatherCommand(s,k){
 const times=hours(s.day)
 if(k in times){s.hour=times[k];s.realTime=false}
 else if(k==='RealTime')s.realTime=true
 else if(k==='AutoWeather'){s.autoWeather=!s.autoWeather;s.nextWeather=s.time+120}
 else if(k in kinds){s.weather=k;s.autoWeather=false;s.hurry=true}
 else return false
 return true
}
// Grip of asphalt in the wet and on snow. Estimates by feel, not measured values.
export const hold=s=>(1-.28*Math.max(s.wet,+s.rain))*(1-.52*s.snow)
// Rain sensor: 0 off, 1 intermittent, 2 low, 3 high. After the rain it wipes a few seconds more, until the glass is clear.
export const wiping=s=>s.wiper<4?s.wiper:Math.max(s.rainfall,s.snowfall*.6)<.05?s.time-s.lastRain<4?2:0:Math.max(s.rainfall,s.snowfall*.6)<.3?1:s.rainfall<.8?2:3

// --- Colours and light through the day. Each row belongs to one height of the sun ---
const heights=[-.3,-.1,0,.12,.35,.8]
const linear=h=>[16,8,0].map(b=>{const v=(h>>b&255)/255;return v<.04045?v/12.92:((v+.055)/1.055)**2.4})
const colours=Object.fromEntries(Object.entries({
 zenith:[0x050a16,0x0b1733,0x24406f,0x3c6ba4,0x2f6cb0,0x2a64a8],horizon:[0x16223a,0x3b4560,0xc08a6a,0xd6b796,0xbccfd9,0xb4c9d6],
 hemi:[0x4a6aa0,0x5a6e98,0xc9a088,0xe0c6a8,0xd3dfe8,0xd3dfe8],sun:[0xff8a3c,0xff8a3c,0xff8a3c,0xffb56e,0xffe0b8,0xfff0d8]
}).map(([k,l])=>[k,l.map(linear)]))
const levels={hemiLevel:[.72,.66,.85,1.15,1.15,1.2],amb:[.28,.22,.18,.2,.25,.25],sunLevel:[0,0,.25,1.7,2.9,3.6],moon:[.85,.45,0,0,0,0],exposure:[.98,.95,.93,1,1.15,1.22],fog:[.003,.0028,.0024,.002,.0017,.0016]}
export function look(s){
 const y=clamp(s.sunAt.y,heights[0],.8);let i=0;while(i<4&&y>heights[i+1])i++
 const t=(y-heights[i])/(heights[i+1]-heights[i]),mix=(a,b,k)=>a+(b-a)*k,o={}
 for(const k in colours)o[k]=colours[k][i].map((v,j)=>mix(v,colours[k][i+1][j],t))
 for(const k in levels)o[k]=mix(levels[k][i],levels[k][i+1],t)
 // Clouds take the colour out of the sky and the shadows off the ground.
 const over=smooth(.45,1,s.sky.clouds),dark=1-.42*s.sky.rain-.1*s.sky.snow
 for(const [k,share] of [['horizon',.9],['zenith',.96],['hemi',.7]]){
  const l=o[k][0]*.3+o.horizon[1]*.5+o[k][2]*.2
  o[k]=o[k].map((v,j)=>mix(v,l*[.9,.98,1.06][j]*(k==='zenith'?.75:1)*dark,over*share)+s.flash*[.5,.55,.7][j]*(k==='hemi'?1:.8))
 }
 o.over=over;o.sunLevel*=1-.97*over;o.moon*=1-.6*over;o.hemiLevel=o.hemiLevel*(1-.12*over)+s.flash*2;o.exposure*=(1-.2*over*s.daylight)*(1-.14*s.snow*s.daylight)
 o.fog+=s.rainfall*.0028+s.snowfall*.0042+s.sand*.008
 if(s.sand)for(const k of ['horizon','zenith'])o[k]=o[k].map((v,j)=>mix(v,[.55,.36,.18][j]*(.05+.95*s.daylight),s.sand*.75))
 return o
}
