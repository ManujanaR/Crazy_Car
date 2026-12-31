// The start of the story, "Get your ride": three films and what the player does between them.
import {driveway,porch} from './stops.mjs'
// Things to touch at home, in the space of the apartment: x, height to look for a surface from, z
export const spots={phone:[9.72,1.5,-2.3],coffee:[-8.98,1.05,-2.3],key:[-3.9,1.6,.2],door:[8.9,1.35,2.82]}
// Where the player stands up, and which way they look then
export const bedside={x:8.8,z:.4,yaw:Math.atan2(-2.2,.95),pitch:-.083}
// A film: shots {time, space, eye, aim, fov} that run from the first to the second value, `in`/`out` seconds of fading, `veil` its colour;
// lines {at, who, text}, titles {at, time, big, small} and cues {at, do}.
// Spaces: home = the lay-by of the house (x across, away from the road is negative; z along the road), car = the player's car, room = the apartment.
const c=driveway
export const films={
 morning:{music:'morning',shots:[
  {time:3.4,space:'home',eye:[[40,7.5,337],[40,7.5,337]],aim:[[0,1.2,333],[0,1.2,333]],fov:[40,40],dark:true},
  {time:9.6,space:'home',in:2.6,eye:[[40,4.4,337],[21,2.6,336]],aim:[[0,.6,333],[0,1,332]],fov:[44,48]},
  {time:9,space:'home',in:.7,eye:[[-1.6,2.2,250],[-1.6,2.6,70]],aim:[[-1.6,2.4,200],[-9,2.6,0]],fov:[52,48]},
  {time:7,space:'home',in:.5,eye:[[15,13,16],[4,3.4,-6]],aim:[[-24,2,-12],[-22,2.4,-12.5]],fov:[46,46]},
  {time:3.6,space:'car',in:.35,eye:[[1.5,.78,4.1],[1.15,.74,3.7]],aim:[[.72,.68,2.1],[.72,.68,2.1]],fov:[34,34]},
  {time:3.2,space:'car',eye:[[2.7,.5,2.5],[2.6,.46,1.75]],aim:[[.98,.38,1.5],[.98,.38,1.42]],fov:[34,34]},
  {time:5.4,space:'home',out:.8,eye:[[-3,1.15,-9.6],[-4.6,1.3,-11]],aim:[[c.x-3,1.7,c.z+3.2],[c.x-3,1.7,c.z+3]],fov:[50,50]}],
  lines:[{at:14.4,text:'Some mornings are like all the others.'},{at:19,text:'This one is not.'}],
  titles:[{at:36.4,time:4.2,big:'BMW M5',small:'Get your ride'}]},
 // `lids`: [second, how far the eyes are open]. `path`: [share, eyes, point looked at], a way of the body without stops.
 wake:{music:'home',shots:[
  {time:8.2,space:'room',lids:[[0,0],[1.5,0],[2.7,.22],[3.6,0],[4.3,0],[5.5,.5],[6,.42],[6.5,0],[6.8,0],[7.9,1],[8.2,1]],path:[[0,[9.3,1.02,-1.2],[8.5,2.8,-1.15]],[.45,[9.3,1.02,-1.2],[8.3,2.8,-1.2]],[1,[9.3,1.03,-1.2],[7.5,2.3,-1.1]]],fov:[62,62]},
  {time:4.6,space:'room',lids:[[0,1],[1.1,1],[1.28,0],[1.5,1],[3.3,1],[3.46,0],[3.66,1],[4.6,1]],path:[[0,[9.3,1.03,-1.2],[7.5,2.3,-1.1]],[.25,[9.29,1.03,-1.22],[7.6,1.9,-1.7]],[.8,[9.12,1.14,-1.42],[9.6,1,-2.3]],[1,[9.08,1.2,-1.45],[9.72,.95,-2.32]]],fov:[62,52]}],
  cues:[...[.4,1.9,3.4,4.9,6.4].map(at=>({at,do:'alarm'})),{at:9.4,do:'ring'}]},
 // Listen lying down, sit up, swing the legs out of bed, feet on the floor, lean forward, stand up.
 call:{shots:[
  {time:11.5,space:'room',lids:[[0,1],[2.4,1],[2.56,0],[2.8,1],[7.1,1],[7.25,0],[7.45,1],[11.5,1]],path:[[0,[9.08,1.2,-1.45],[9.72,.95,-2.32]],[.16,[9.08,1.19,-1.45],[9.6,1,-2.3]],[.36,[8.92,1.36,-1.02],[6.2,1.35,-1.1]],[.45,[8.9,1.35,-.9],[6.4,1.1,-.5]],[.57,[8.84,1.31,-.4],[8.4,.45,.55]],[.67,[8.8,1.29,-.12],[8.72,.25,.5]],[.76,[8.8,1.2,.16],[8.4,.5,1]],[.9,[8.8,1.79,.36],[7.6,1.35,1]],[1,[bedside.x,1.8,bedside.z],[bedside.x-2.2,1.6,bedside.z+.95]]],fov:[52,66]}],
  lines:[{at:.7,who:'Alex',text:'Still sleeping?'},{at:3,who:'Alex',text:'Your M5 is outside. The road is empty.'},{at:7.6,who:'Alex',text:'Go!'}],
  cues:[{at:0,do:'answer'},{at:7.3,do:'step'},{at:7.8,do:'step'}]},
 ride:{music:'ride',shots:[
  {time:5.5,space:'home',in:1.7,veil:'#fff',eye:[[porch.x,1.72,porch.z-.4],[porch.x+.5,1.72,porch.z-1.6]],aim:[[c.x,.9,c.z+1],[c.x,.8,c.z+.4]],fov:[62,50]},
  {time:3.6,space:'car',eye:[[1.2,.8,4.7],[.35,.72,4.1]],aim:[[0,.62,2.3],[0,.6,2.3]],fov:[36,34]},
  {time:3.6,space:'car',eye:[[2.4,.55,2.9],[2.35,.42,1.9]],aim:[[.95,.4,1.5],[.95,.38,1.42]],fov:[36,34]},
  {time:3.6,space:'car',eye:[[-1.7,1,-5],[-.7,.95,-4.7]],aim:[[-.5,.82,-2.4],[-.2,.82,-2.4]],fov:[36,36]},
  {time:3.7,space:'car',out:.4,eye:[[3.6,.55,5.6],[3,.95,5]],aim:[[0,.75,.4],[0,.75,.4]],fov:[44,44]}],
  lines:[{at:9.4,text:'717 horsepower.'},{at:12.9,text:'No plan.'},{at:15.6,text:'No clock.'}],
  cues:[{at:3,do:'unlock'},{at:12.6,do:'glow'}]},
 world:{music:'world',shots:[
  {time:4.4,space:'car',in:.5,eye:[[3.6,1.1,-6],[5,2.4,-10]],aim:[[0,.9,1],[0,1,3]],fov:[48,50]},
  {time:7,space:'car',eye:[[5,2.4,-10],[3,34,-38]],aim:[[0,1,3],[0,0,46]],fov:[50,56]},
  {time:4.2,space:'car',eye:[[3,34,-38],[.4,1.9,-3.4]],aim:[[0,0,46],[.1,1.1,16]],fov:[56,54]}],
  lines:[{at:2.2,text:'Where to?'},{at:5,text:'That is up to you.'}],
  titles:[{at:7.6,time:4.2,big:'Free world',small:'No missions. No clock. Your road.'}]}
}
export const length=film=>film.shots.reduce((n,q)=>n+q.time,0)
// The shot at second t and how far it is (0–1)
export function shotAt(film,t){
 let from=0
 for(const q of film.shots){if(t<from+q.time||q===film.shots.at(-1))return {shot:q,since:t-from,left:from+q.time-t,share:Math.min(1,Math.max(0,(t-from)/q.time))};from+=q.time}
}
// What happens in turn. `film` runs by itself, `touch` waits until the player uses that thing, `drive` until the car is on the road.
export const parts=[{film:'morning'},{film:'wake'},{touch:'phone',goal:'Answer the phone',press:'Answer',lying:true},{film:'call'},
 {touch:'coffee',goal:'Make a coffee in the kitchen',press:'Make a coffee',time:4.4},{touch:'key',goal:'Take your car key from the table',press:'Take the key',time:.7},
 {touch:'door',goal:'Go to the front door',press:'Open the door',time:.8},{film:'ride'},{drive:true},{film:'world'}]
export const again=[{film:'morning'},{film:'ride'},{film:'world'}]
export const near=2.2
// The one line at the top while the player goes to the car
export function errand(s,far,shut){
 if(!s.seated)return far>2.5?'Go to your M5   ·   '+Math.round(far)+' m':'Get into your M5'
 if(!shut)return 'Close the door'
 if(!s.belt)return 'Fasten your belt'
 if(!s.ready)return 'Start your M5'
 return 'Drive out to the road'
}
export const onRoad=s=>s.seated&&s.ready&&Math.abs(s.cross)<6.4&&Math.abs(s.v)>.5
