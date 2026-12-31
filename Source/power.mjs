// How much the game spends: pictures per second, what is saved first on a slow computer, and what fits this one.
export const tiers={high:0,medium:2,light:4}
// Milliseconds one picture takes, waiting for the graphics chip, and the computer's memory in GB where the browser tells it
export const judge=(ms,memory=8)=>memory<=4||ms>36?'light':ms>22?'medium':'high'
// Whole pictures of the screen are left out, which keeps the motion even: 60 becomes 72 on a screen with 144.
export const due=(passed,limit)=>!limit||passed>=780/limit
const slow=limit=>Math.max(25,.63*Math.min(limit||60,60)),fast=limit=>Math.max(27,.85*Math.min(limit||60,60))
export const smart=(scale,fps,limit,inspect)=>Math.min(1,Math.max(.5,scale+(fps<(inspect?Math.min(30,slow(limit)):slow(limit))?-.1:fps>fast(limit)?.05:0)))
// Saving in steps from 0 (nothing) to 4: shadows, mirrors, far trees and grass, rain and reflections. Called every two seconds.
// A step that was given back too early stays longer the next time, so the picture does not keep changing.
export function saver(least=0,most=4){
 let level=least,calm=0,need=4,since=99
 return {get level(){return level},set(a,b,start=a){least=a;most=b;level=start;calm=0},
  look(fps,limit){
   since++
   if(fps<slow(limit)){calm=0;if(level<most){level++;if(since<6)need=Math.min(60,need*2)}}
   else if(fps>fast(limit)&&++calm>=need&&level>least){level--;calm=since=0}
   return level
  }}
}
const key='crazy-car.computer.v1'
export const recall=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
export const remember=o=>{try{localStorage.setItem(key,JSON.stringify({...recall(),...o}))}catch{}}
