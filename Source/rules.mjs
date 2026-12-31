import {at,crossing} from './course.mjs'
// Posted limits: slower for tight bends, held for at least 60 m either way.
// `road` gives the points of another road than the route.
export function limit(i,road=at){
 const p=road(i)
 if(p.limit)return p.limit
 let tight=.001
 for(let j=-28;j<=28;j++)tight=Math.max(tight,road(i+j).bend)
 const v=Math.sqrt(5/tight)*3.6
 const kmh=v<55?40:p.town>.5?50:v<72?60:v<100||p.dirt>.5?80:v<130?100:120
 if(road===at)p.limit=kmh
 return kmh
}
// The middle line is solid where nobody can see far enough to pass: in bends, before hilltops and at crossings.
export function solid(i,road=at){
 const p=road(i)
 if(p.solid!==undefined)return p.solid
 road(i+45)
 let is=!!crossing(i,45)||road(i-20).grade-road(i+20).grade>.03
 for(let j=-24;j<=24&&!is;j+=3)is=road(i+j).k>.0045
 if(road===at)p.solid=is
 return is
}
