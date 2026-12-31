// The vehicles in traffic. `w` and `l`: half the width and length of the body in metres, `mass` in tonnes,
// `share`: how often one is met, `paints`: [colour, metalness] where the paint can change, `flash`: the two sides of the emergency lights.
const quiet=[[0xe6e8e8,.05],[0x07090d,.6],[0x7b8086,.6],[0x9aa0a6,.65],[0x4d4e50,.55]]
export const vehicles={
 m5:{w:.95,l:2.5,mass:2.4,share:2},
 x5m:{w:.99,l:2.48,mass:2.5,share:4,paints:[...quiet,[0x123e9b,.68],[0x5c1016,.5]]},
 jeep:{w:.94,l:2.44,mass:2.4,share:4,paints:[[0x0070d6,.6],[0x1c2420,.3],[0xa80f12,.4],[0xe6e8e8,.05],[0x3f4a35,.3],[0xc9a23a,.2]]},
 civic:{w:.94,l:2.3,mass:1.5,share:4,paints:[...quiet,[0xb01217,.4],[0x2f62b5,.5]]},
 raptor:{w:1.05,l:2.95,mass:2.8,share:3},
 elantra:{w:.91,l:2.35,mass:1.6,share:4,paints:[...quiet,[0x6fa9d6,.2],[0xb01217,.4]]},
 urus:{w:1,l:2.56,mass:2.5,share:2,paints:[[0xff6600,.1],[0xf0b000,.05],[0x07090d,.6],[0x4d4e50,.55],[0x2c6b3a,.5]]},
 accent:{w:.85,l:2.18,mass:1.2,share:5,paints:[...quiet,[0x8c1a1e,.5],[0x31507c,.6]]},
 sclass:{w:.96,l:2.65,mass:2.3,share:3,paints:[[0x07090d,.6],[0x9aa0a6,.65],[0xe6e8e8,.05],[0x15233f,.6]]},
 ambulance:{w:.95,l:2.5,mass:2.8,share:2,flash:[0x1238ff,0x1238ff]},
 police:{w:1,l:2.57,mass:2.4,share:2,flash:[0xff1408,0x1238ff]},
 firetruck:{w:1.25,l:3.6,mass:14,share:1,flash:[0x1238ff,0x1238ff]}
}
export const size=car=>vehicles[car.model]||vehicles.m5
// Filled as the models arrive. Without the launcher it stays empty and everybody drives an M5.
export const ready=[]
// Another vehicle for a car that nobody sees: rather one that is not on the road already, and never two of the same emergency service.
export function recast(car,traffic=[],roll=Math.random){
 if(!ready.length)return
 const on=traffic.filter(c=>c!==car).map(c=>c.model||'m5'),chance=n=>vehicles[n].share*(on.includes(n)?vehicles[n].flash?0:.15:1)
 const names=['m5',...ready];let at=roll()*names.reduce((n,k)=>n+chance(k),0)
 car.model=names.find(n=>(at-=chance(n))<0)||'m5'
 car.look=Math.floor(roll()*840);car.call=!!vehicles[car.model].flash&&roll()<.7
}
// Parked cars: the same everyday vehicles, always the same one in the same place
const everyday=Object.keys(vehicles).filter(n=>!vehicles[n].flash&&n!=='m5')
export const parkedAs=q=>{const n=everyday[q.look%everyday.length];return ready.includes(n)?n:undefined}
// Emergency lights flash twice left, twice right.
export function flashing(car,time){
 const colors=size(car).flash,t=time*1.7%1;if(!colors||!car.call||car.off||car.free)return
 const side=t<.5?0:1,on=t*2%1;return on<.22||on>.36&&on<.58?{side,color:colors[side]}:{side,color:0}
}
