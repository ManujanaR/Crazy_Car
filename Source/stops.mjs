// What stands at the rest areas and in the towns. Drawing, ground and physics share this table.
// `at` is the middle of the model in the frame of the rest area: z along the road, x to its left, so the stop lies at negative x.
// `turn` points the front (+z of the model) to the road. `deep`: how far level ground reaches from the road. `yard`: how far one can drive on it.
// `boxes` are the walls in the model's own frame: middle x, z, half width, half length.
const front=Math.PI/2
export const stops={
 redstation:{title:'Fuel',deep:48,yard:46,at:[-26.6,0,-14],turn:0,boxes:[[-12.9,1,4.9,10.4],[1.3,-1,.8,6.5],[11.9,-1,.8,6.5]],serves:'Refuel'},
 cornercafe:{title:'Café',deep:40,yard:34,at:[-27,.02,-14],turn:front,boxes:[[0,-1.2,4,1.7]]},
 garage:{title:'Garage',deep:42,yard:34,at:[-20,0,-17],turn:0,boxes:[[0,-5.2,8.4,4.9],[-4.7,5.2,3.6,5.6]],serves:'Repair'},
 supermarket:{title:'Supermarket',deep:46,yard:44,at:[-32,.02,-14],turn:-front,boxes:[[0,0,14.4,8.6]]},
 villa:{title:'Viewpoint',deep:122,yard:22,at:[-69,-1.25,-10],turn:front,boxes:[[0,-11,39.5,34],[33,20,7,25]]},
 carwash:{title:'Car wash',deep:42,yard:38,at:[-30,0,-12],turn:0,boxes:[[-.2,0,1.6,24.2]],serves:'Wash'},
 misti:{title:'Caffè Misti',deep:46,yard:44,at:[-31.5,-1.64,-14],turn:0,boxes:[[-1,-.5,9.4,5.2]]},
 racetrac:{title:'Fuel',deep:104,yard:97,at:[-51.6,.05,-23],turn:0,boxes:[[-32,-3,10.2,18],[12.5,-.6,1.6,4],[23,-.6,.8,4],[29,-.6,.8,4],[35.5,-.6,.8,4]],serves:'Refuel'},
 parking:{title:'Parking garage',deep:46,yard:44,at:[-34,0,-14],turn:front,boxes:[[0,0,14,9]]},
 cabin:{title:'Picnic area',deep:44,yard:38,at:[-31,-.38,-14],turn:front,boxes:[[-.2,-.2,9.7,5.8]]},
 // Where the story starts. Sunk to its floor, so the porch and the garage are level with the driveway.
 home:{title:'Home',deep:44,yard:22,at:[-27,-.62,-12],turn:front,boxes:[[0,-1,9.7,6.7],[6.1,6.2,3.5,1.2]]}
}
// The player's own car in front of the garage, nose to the road, and the front door
export const driveway={x:-13.2,z:-18.1},porch={x:-18.6,z:-7.6}
// What comes in turns along the road. Home stands only at its start.
// LEFT_OUT comes from build.mjs: places whose model may not be passed on.
export const order=Object.keys(stops).filter(k=>k!=='home'&&!(typeof LEFT_OUT!=='undefined'&&LEFT_OUT.includes(k)))
// The tunnel of the car wash stands on the parking lane. Middle, half width and half length of its opening.
export const tunnel={x:-14.4,z:-14,w:1.95,l:7}
// Buildings of a town street: width and length of the plot, how deep they stand in the ground, walls, and the drawn house that stands in until the model has loaded.
export const town={
 citystreet:{plot:[24.6,9.6],sink:.12,boxes:[[0,-.4,12.2,4.4]],until:'block'},
 storefronts:{plot:[16.5,10.8],sink:0,boxes:[[.3,-1.8,7.9,3.8]],until:'terrace'},
 atelier:{plot:[13.6,11.7],sink:.9,boxes:[[0,0,6.8,5.8]],until:'shop'},
 cornercafe:{plot:[11.2,5.8],sink:0,boxes:[[0,-1.2,4,1.7]],until:'house'},
 house:{plot:[19.5,15.5],sink:.1,boxes:[[0,0,9.6,7.4]],until:'terrace'}
}
// Which rooms one can look into, and where one starts: x, z, height of the floor and viewing direction. `slim`: half the width of a person where the furniture stands close. `back`: colour behind openings, daylight if not given.
export const rooms={
 supermarket:{of:'supermarket',title:'supermarket',at:[-9.5,-1.8],floor:0,yaw:front},
 cornercafe:{of:'cozy',title:'café',at:[1,1.2],floor:0,yaw:-front},
 misti:{of:'misti',title:'Caffè Misti',at:[0,0],floor:3.2,yaw:-front},
 garage:{of:'garage',title:'garage',at:[-5,-4],floor:0,yaw:front},
 parking:{of:'parking',title:'parking garage',at:[-4.4,-.4],floor:0,yaw:front-.5,back:0x1d2124},
 atelier:{of:'apartment',title:'apartment',at:[-6,-.9],floor:0,yaw:front,slim:.15},
 house:{of:'apartment',title:'apartment',at:[-6,-.9],floor:0,yaw:front,slim:.15}
}
// Boxes of a building as solids in the world
export function solids(boxes,x,z,yaw,kind='house'){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return boxes.map(([u,v,w,l])=>({x:x+u*c+v*s,z:z-u*s+v*c,r:0,w,l,yaw,kind}))
}
